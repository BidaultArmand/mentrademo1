import logging
import httpx
from app.config import get_settings
from app.database import get_supabase

logger = logging.getLogger(__name__)

ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1"


async def get_signed_url(interview_id: str) -> str:
    """
    Generate a signed URL for an ElevenLabs Conversational AI session.
    Enriches the agent with candidate context from the screening chat.
    """
    db = get_supabase()
    settings = get_settings()

    # ── Load interview + candidate + config ───────────────────────────────
    interview_row = (
        db.table("interviews")
        .select("*, interview_configs(*), candidates(*)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise ValueError(f"Interview {interview_id} not found")

    interview = interview_row.data
    candidate = interview["candidates"]
    config = interview["interview_configs"]

    # ── Build screening summary from chat messages ────────────────────────
    messages_row = (
        db.table("chat_messages")
        .select("role, content")
        .eq("interview_id", interview_id)
        .order("created_at")
        .execute()
    )
    messages = messages_row.data or []

    candidate_answers = [
        msg["content"] for msg in messages if msg["role"] == "user"
    ]
    screening_summary = (
        "\n".join(f"- {ans}" for ans in candidate_answers)
        if candidate_answers
        else "Aucune réponse de présélection disponible."
    )

    # ── Build agent prompt override ───────────────────────────────────────
    prompt_override = (
        f"Tu conduis un entretien vocal pour le poste de {config['job_title']} "
        f"chez {config.get('company_name', 'notre entreprise')}.\n\n"
        f"Le candidat s'appelle {candidate['full_name']}.\n\n"
        f"Résumé de ses réponses lors de la présélection écrite :\n{screening_summary}\n\n"
        f"Commence par te présenter et accueillir {candidate['full_name']} chaleureusement. "
        f"Approfondis ses motivations et compétences en t'appuyant sur ses réponses précédentes. "
        f"Sois naturel, professionnel et bienveillant."
    )

    first_message = (
        f"Bonjour {candidate['full_name']} ! Je suis ravi(e) de vous retrouver pour cette "
        f"deuxième étape de votre candidature pour le poste de {config['job_title']}. "
        f"Comment allez-vous aujourd'hui ?"
    )

    # ── Call ElevenLabs API ───────────────────────────────────────────────
    headers = {
        "xi-api-key": settings.elevenlabs_api_key,
        "Content-Type": "application/json",
    }

    payload = {
        "agent_id": settings.elevenlabs_agent_id,
        "conversation_config_override": {
            "agent": {
                "prompt": {
                    "prompt": prompt_override,
                },
                "first_message": first_message,
            }
        },
    }

    logger.info("Requesting ElevenLabs signed URL for interview=%s", interview_id)
    async with httpx.AsyncClient(timeout=15.0) as client_http:
        response = await client_http.post(
            f"{ELEVENLABS_BASE_URL}/convai/conversation/get_signed_url",
            headers=headers,
            json=payload,
        )
        response.raise_for_status()
        data = response.json()

    signed_url = data.get("signed_url")
    if not signed_url:
        raise ValueError("ElevenLabs did not return a signed_url")

    logger.info("Got signed URL for interview=%s", interview_id)
    return signed_url


async def process_voice_webhook(payload: dict) -> dict:
    """
    Process the post-conversation webhook from ElevenLabs.
    Extracts the transcript and triggers voice scoring.
    """
    from app.services import scoring_service  # avoid circular import

    conversation_id = payload.get("conversation_id")
    transcript = payload.get("transcript") or payload.get("full_transcript", "")
    metadata = payload.get("metadata") or {}

    interview_id = metadata.get("interview_id")
    if not interview_id:
        logger.warning(
            "ElevenLabs webhook missing interview_id in metadata. conversation_id=%s",
            conversation_id,
        )
        return {"status": "ignored", "reason": "missing interview_id"}

    logger.info(
        "Processing ElevenLabs webhook for interview=%s conversation=%s",
        interview_id,
        conversation_id,
    )

    if not transcript:
        logger.warning("Empty transcript for interview=%s", interview_id)
        return {"status": "ignored", "reason": "empty transcript"}

    db = get_supabase()

    # Score voice
    voice_score = await scoring_service.score_voice(interview_id, transcript)

    # Load current screening score
    interview_row = (
        db.table("interviews")
        .select("screening_score")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    screening_score = interview_row.data.get("screening_score", 0) if interview_row.data else 0

    total_score = scoring_service.calculate_total(
        float(screening_score or 0), voice_score
    )

    # Update interview
    db.table("interviews").update({
        "voice_score": voice_score,
        "total_score": total_score,
        "status": "completed",
        "voice_transcript": transcript,
    }).eq("id", interview_id).execute()

    logger.info(
        "Voice scoring complete for interview=%s voice=%.2f total=%.2f",
        interview_id, voice_score, total_score,
    )

    return {
        "status": "processed",
        "interview_id": interview_id,
        "voice_score": voice_score,
        "total_score": total_score,
    }
