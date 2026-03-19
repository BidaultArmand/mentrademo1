"""
ElevenLabs Conversational AI service.

Responsibilities:
- Generate signed URLs for private agent sessions (with candidate context)
- Process post-conversation webhooks
- Trigger voice score computation after conversation ends
"""

import hashlib
import hmac
import json
import logging
from typing import Any

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)

ELEVENLABS_API_BASE = "https://api.elevenlabs.io/v1"


# ── Public helpers ─────────────────────────────────────────────────────────────


async def get_agent_config() -> dict[str, Any]:
    """
    Fetch the current configuration of the HireVoice agent from ElevenLabs.
    Useful for debugging and verifying the deployed system prompt.
    """
    settings = get_settings()
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{ELEVENLABS_API_BASE}/convai/agents/{settings.elevenlabs_agent_id}",
            headers=_auth_headers(),
        )
    response.raise_for_status()
    return response.json()


async def create_signed_url(
    interview_id: str,
    candidate_context: dict[str, str],
) -> str:
    """
    Generate a signed WebSocket URL for a private agent session.

    Injects candidate context into the agent's system prompt via overrides,
    so the agent knows the candidate's name and interview ID.

    Args:
        interview_id: HireVoice interview UUID
        candidate_context: Dict with keys like 'full_name', 'job_title', etc.

    Returns:
        Signed WebSocket URL valid for a short period (typically 15 minutes).
    """
    settings = get_settings()

    candidate_name = candidate_context.get("full_name", "le candidat")
    job_title = candidate_context.get("job_title", "Conseiller de Vente")

    prompt_injection = (
        f"[CONTEXTE CANDIDAT]\n"
        f"Prénom/Nom : {candidate_name}\n"
        f"Poste visé : {job_title}\n"
        f"Interview ID : {interview_id}\n"
        f"Utilise le prénom du candidat naturellement durant la conversation."
    )

    payload = {
        "agent_id": settings.elevenlabs_agent_id,
        "conversation_config_override": {
            "agent": {
                "prompt": {
                    "prompt": prompt_injection,
                },
            },
        },
        # Custom data attached to the conversation — retrievable in the webhook
        "conversation_initiation_client_data": {
            "interview_id": interview_id,
            "candidate_name": candidate_name,
        },
    }

    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{ELEVENLABS_API_BASE}/convai/conversation/get-signed-url",
            headers=_auth_headers(),
            json=payload,
        )

    if response.status_code != 200:
        logger.error(
            "ElevenLabs signed URL request failed: %s — %s",
            response.status_code,
            response.text,
        )
        response.raise_for_status()

    data = response.json()
    signed_url: str = data["signed_url"]
    logger.info("Signed URL generated for interview %s", interview_id)
    return signed_url


async def process_webhook(payload: dict[str, Any]) -> dict[str, Any]:
    """
    Process the post-conversation webhook sent by ElevenLabs.

    Extracts conversation metadata (transcript, duration, interview_id) and
    returns a structured dict ready for the voice scoring pipeline.

    Expected payload shape (ElevenLabs conversation.ended event):
    {
        "type": "conversation.ended",
        "conversation_id": "conv_...",
        "agent_id": "agent_...",
        "status": "completed",
        "transcript": [{"role": "agent"|"user", "message": "..."}],
        "metadata": {
            "start_time_unix_secs": 1710000000,
            "end_time_unix_secs": 1710000180,
            "call_duration_secs": 180
        },
        "conversation_initiation_client_data": {
            "interview_id": "uuid-...",
            "candidate_name": "Marie Dupont"
        }
    }
    """
    conversation_id: str = payload.get("conversation_id", "")
    status: str = payload.get("status", "unknown")
    raw_transcript: list[dict] = payload.get("transcript", [])
    metadata: dict = payload.get("metadata", {})
    client_data: dict = payload.get("conversation_initiation_client_data", {})

    interview_id: str = client_data.get("interview_id", "")

    if not interview_id:
        logger.warning(
            "Webhook received without interview_id (conversation_id=%s)", conversation_id
        )

    # Format transcript as a readable string for the scoring LLM
    transcript_text = _format_transcript(raw_transcript)

    duration_seconds: int = metadata.get("call_duration_secs", 0)

    result = {
        "interview_id": interview_id,
        "conversation_id": conversation_id,
        "status": status,
        "transcript": transcript_text,
        "raw_transcript": raw_transcript,
        "duration_seconds": duration_seconds,
        "metadata": metadata,
    }

    logger.info(
        "Webhook processed — interview=%s conversation=%s duration=%ds",
        interview_id,
        conversation_id,
        duration_seconds,
    )

    return result


def verify_webhook_signature(
    raw_body: bytes,
    signature_header: str,
    secret: str,
) -> bool:
    """
    Verify the HMAC-SHA256 signature on an incoming ElevenLabs webhook.

    ElevenLabs sends: `X-ElevenLabs-Signature: sha256=<hex_digest>`

    Args:
        raw_body: Raw request body bytes (before JSON parsing)
        signature_header: Value of the X-ElevenLabs-Signature header
        secret: Webhook secret configured in ElevenLabs dashboard

    Returns:
        True if signature matches, False otherwise.
    """
    if not signature_header.startswith("sha256="):
        return False

    received_digest = signature_header[len("sha256="):]
    expected_digest = hmac.new(
        secret.encode(), raw_body, hashlib.sha256
    ).hexdigest()

    return hmac.compare_digest(expected_digest, received_digest)


# ── Private helpers ────────────────────────────────────────────────────────────


def _auth_headers() -> dict[str, str]:
    settings = get_settings()
    return {
        "xi-api-key": settings.elevenlabs_api_key,
        "Content-Type": "application/json",
    }


def _format_transcript(raw_transcript: list[dict[str, str]]) -> str:
    """Convert ElevenLabs transcript array to a readable string."""
    lines: list[str] = []
    for turn in raw_transcript:
        role = turn.get("role", "unknown")
        message = turn.get("message", "").strip()
        if not message:
            continue
        label = "Recruteur" if role == "agent" else "Candidat"
        lines.append(f"{label}: {message}")
    return "\n".join(lines)
