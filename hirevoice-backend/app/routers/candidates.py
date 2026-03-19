import logging
from datetime import datetime, timezone, timedelta

import httpx
import jwt
from fastapi import APIRouter, Depends, HTTPException
from anthropic import AsyncAnthropic

from app.config import get_settings
from app.database import get_supabase
from app.middleware.auth import get_current_candidate
from app.models.schemas import (
    CandidateAuthRequest,
    CandidateAuthResponse,
    CandidateBrief,
    CandidateMe,
    CandidateInterviewItem,
    CandidateInterviewsResponse,
    CandidateInterviewDetail,
    InterviewConfigBrief,
    InterviewStatus,
    VoiceSessionResponse,
    VoiceCompleteByConversationRequest,
    VoiceCompleteByConversationResponse,
)
from app.services import scoring_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/candidates", tags=["candidates"])

ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1"


def _jwt_secret() -> str:
    s = get_settings()
    return s.jwt_secret or s.supabase_service_key


def _compute_step(status: str, screening_score, voice_score) -> str:
    if status == "rejected":
        return "rejected"
    if status == "completed":
        return "completed"
    if status == "voice":
        if voice_score is not None:
            return "voice_done"
        return "voice_ready"
    # status == "screening"
    if screening_score is not None:
        return "screening_review"
    return "screening"


def _build_interview_item(iv: dict, config: dict) -> CandidateInterviewItem:
    status_str = iv["status"]
    screening_score = iv.get("screening_score")
    voice_score = iv.get("voice_score")
    current_step = _compute_step(status_str, screening_score, voice_score)
    can_start_voice = status_str == "voice" and voice_score is None

    return CandidateInterviewItem(
        id=iv["id"],
        status=InterviewStatus(status_str),
        config=InterviewConfigBrief(
            job_title=config.get("job_title", ""),
            company_name=config.get("company_name", ""),
        ),
        screening_score=screening_score,
        voice_score=voice_score,
        total_score=iv.get("total_score"),
        created_at=iv["created_at"],
        completed_at=iv.get("completed_at"),
        current_step=current_step,
        can_start_voice=can_start_voice,
    )


# ── POST /auth ─────────────────────────────────────────────────────────────────

@router.post("/auth", response_model=CandidateAuthResponse)
async def candidate_auth(body: CandidateAuthRequest):
    db = get_supabase()

    row = (
        db.table("candidates")
        .select("id, full_name, email")
        .eq("email", str(body.email))
        .maybe_single()
        .execute()
    )
    if not row or not row.data:
        raise HTTPException(
            status_code=404,
            detail="Aucune candidature trouvée avec cet email",
        )

    candidate = row.data
    secret = _jwt_secret()
    token = jwt.encode(
        {
            "candidate_id": candidate["id"],
            "exp": datetime.now(tz=timezone.utc) + timedelta(hours=24),
        },
        secret,
        algorithm="HS256",
    )

    return CandidateAuthResponse(
        token=token,
        candidate=CandidateBrief(
            id=candidate["id"],
            full_name=candidate["full_name"],
            email=candidate["email"],
        ),
    )


# ── GET /me ────────────────────────────────────────────────────────────────────

@router.get("/me", response_model=CandidateMe)
async def get_me(candidate_id: str = Depends(get_current_candidate)):
    db = get_supabase()

    row = (
        db.table("candidates")
        .select("id, full_name, email, created_at")
        .eq("id", candidate_id)
        .single()
        .execute()
    )
    if not row.data:
        raise HTTPException(status_code=404, detail="Candidat introuvable")

    c = row.data
    return CandidateMe(
        id=c["id"],
        full_name=c["full_name"],
        email=c["email"],
        created_at=c["created_at"],
    )


# ── GET /me/interviews ─────────────────────────────────────────────────────────

@router.get("/me/interviews", response_model=CandidateInterviewsResponse)
async def get_my_interviews(candidate_id: str = Depends(get_current_candidate)):
    db = get_supabase()

    rows = (
        db.table("interviews")
        .select("id, status, screening_score, voice_score, total_score, created_at, interview_configs(id, job_title, company_name)")
        .eq("candidate_id", candidate_id)
        .order("created_at", desc=True)
        .execute()
    )

    items = []
    for iv in rows.data or []:
        config = iv.get("interview_configs") or {}
        items.append(_build_interview_item(iv, config))

    return CandidateInterviewsResponse(interviews=items)


# ── GET /me/interviews/{id} ────────────────────────────────────────────────────

@router.get("/me/interviews/{interview_id}", response_model=CandidateInterviewDetail)
async def get_my_interview(
    interview_id: str,
    candidate_id: str = Depends(get_current_candidate),
):
    db = get_supabase()
    settings = get_settings()

    row = (
        db.table("interviews")
        .select(
            "id, status, screening_score, voice_score, total_score, created_at, "
            "voice_transcript, "
            "interview_configs(id, job_title, company_name), candidates(id)"
        )
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not row.data:
        raise HTTPException(status_code=404, detail="Entretien introuvable")

    iv = row.data
    # Security: ensure interview belongs to this candidate
    if iv.get("candidates", {}).get("id") != candidate_id:
        raise HTTPException(status_code=403, detail="Accès refusé")

    config = iv.get("interview_configs") or {}
    base = _build_interview_item(iv, config)

    chat_summary = iv.get("chat_summary")
    screening_feedback = iv.get("screening_feedback")

    # Generate chat_summary and screening_feedback via Claude if not already stored
    if not chat_summary and iv.get("screening_score") is not None:
        try:
            messages_row = (
                db.table("chat_messages")
                .select("role, content")
                .eq("interview_id", interview_id)
                .order("created_at")
                .execute()
            )
            messages = messages_row.data or []
            transcript_text = "\n".join(
                f"[{m['role'].upper()}]: {m['content']}" for m in messages
            )

            client = AsyncAnthropic(api_key=settings.anthropic_api_key)
            resp = await client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=400,
                messages=[{
                    "role": "user",
                    "content": (
                        "Voici la transcription d'un entretien de présélection écrite.\n\n"
                        f"{transcript_text}\n\n"
                        "En JSON strict (sans markdown), retourne :\n"
                        '{"summary": "Résumé en 2-3 phrases du candidat.", '
                        '"feedback": "Feedback court et encourageant en 1-2 phrases sur les points forts."}'
                    ),
                }],
            )
            raw = resp.content[0].text.strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            import json
            parsed = json.loads(raw)
            chat_summary = parsed.get("summary", "")
            screening_feedback = parsed.get("feedback", "")

            # Persist so we don't regenerate next time
            db.table("interviews").update({
                "chat_summary": chat_summary,
                "screening_feedback": screening_feedback,
            }).eq("id", interview_id).execute()
        except Exception:
            logger.exception("Failed to generate chat summary for interview=%s", interview_id)

    voice_available = iv["status"] == "voice" and iv.get("voice_score") is None
    voice_signed_url: str | None = None

    if voice_available:
        try:
            from app.services.elevenlabs_service import get_signed_url
            voice_signed_url = await get_signed_url(interview_id)
        except Exception:
            logger.exception("Failed to get signed URL for interview=%s", interview_id)

    return CandidateInterviewDetail(
        **base.model_dump(),
        chat_summary=chat_summary,
        screening_feedback=screening_feedback,
        voice_available=voice_available,
        voice_signed_url=voice_signed_url,
    )


# ── POST /me/interviews/{id}/voice-session ─────────────────────────────────────

@router.post("/me/interviews/{interview_id}/voice-session", response_model=VoiceSessionResponse)
async def create_voice_session(
    interview_id: str,
    candidate_id: str = Depends(get_current_candidate),
):
    db = get_supabase()
    settings = get_settings()

    row = (
        db.table("interviews")
        .select("status, voice_score, candidates(id)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not row.data:
        raise HTTPException(status_code=404, detail="Entretien introuvable")

    iv = row.data
    if iv.get("candidates", {}).get("id") != candidate_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    if iv["status"] != "voice":
        raise HTTPException(status_code=400, detail="L'entretien n'est pas en phase vocale")
    if iv.get("voice_score") is not None:
        raise HTTPException(status_code=400, detail="L'entretien vocal est déjà complété")

    try:
        from app.services.elevenlabs_service import get_signed_url
        signed_url = await get_signed_url(interview_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception:
        logger.exception("ElevenLabs error for interview=%s", interview_id)
        raise HTTPException(status_code=502, detail="Service vocal temporairement indisponible")

    return VoiceSessionResponse(signed_url=signed_url, interview_id=interview_id)


# ── POST /me/interviews/{id}/voice-complete ────────────────────────────────────

@router.post(
    "/me/interviews/{interview_id}/voice-complete",
    response_model=VoiceCompleteByConversationResponse,
)
async def voice_complete_by_conversation(
    interview_id: str,
    body: VoiceCompleteByConversationRequest,
    candidate_id: str = Depends(get_current_candidate),
):
    db = get_supabase()
    settings = get_settings()

    row = (
        db.table("interviews")
        .select("status, screening_score, candidates(id)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not row.data:
        raise HTTPException(status_code=404, detail="Entretien introuvable")

    iv = row.data
    if iv.get("candidates", {}).get("id") != candidate_id:
        raise HTTPException(status_code=403, detail="Accès refusé")
    if iv["status"] not in ("voice", "completed"):
        raise HTTPException(status_code=400, detail="L'entretien n'est pas en phase vocale")

    # Fetch transcript from ElevenLabs
    headers = {"xi-api-key": settings.elevenlabs_api_key}
    try:
        async with httpx.AsyncClient(timeout=20.0) as http:
            resp = await http.get(
                f"{ELEVENLABS_BASE_URL}/convai/conversations/{body.conversation_id}",
                headers=headers,
            )
            resp.raise_for_status()
            conv_data = resp.json()
    except httpx.HTTPStatusError as exc:
        logger.error("ElevenLabs transcript fetch failed: %s", exc)
        raise HTTPException(status_code=502, detail="Impossible de récupérer le transcript ElevenLabs")
    except Exception:
        logger.exception("ElevenLabs fetch error for conversation=%s", body.conversation_id)
        raise HTTPException(status_code=502, detail="Service vocal temporairement indisponible")

    # Extract transcript text
    transcript = ""
    transcript_parts = conv_data.get("transcript") or []
    if isinstance(transcript_parts, list):
        transcript = "\n".join(
            f"[{t.get('role', 'unknown').upper()}]: {t.get('message', '')}"
            for t in transcript_parts
        )
    elif isinstance(transcript_parts, str):
        transcript = transcript_parts

    if not transcript:
        raise HTTPException(status_code=422, detail="Transcript vide ou indisponible")

    try:
        voice_score = await scoring_service.score_voice(interview_id, transcript)
    except Exception:
        logger.exception("Voice scoring error for interview=%s", interview_id)
        raise HTTPException(status_code=500, detail="Erreur du service de scoring")

    screening_score = float(iv.get("screening_score") or 0)
    total_score = scoring_service.calculate_total(screening_score, voice_score)

    db.table("interviews").update({
        "voice_score": voice_score,
        "total_score": total_score,
        "status": "completed",
        "voice_transcript": transcript,
    }).eq("id", interview_id).execute()

    logger.info(
        "Voice complete (by conversation) interview=%s voice=%.2f total=%.2f",
        interview_id, voice_score, total_score,
    )

    return VoiceCompleteByConversationResponse(
        status="completed",
        voice_score=voice_score,
        total_score=total_score,
    )
