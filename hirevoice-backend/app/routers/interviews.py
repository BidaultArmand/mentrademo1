import logging
from fastapi import APIRouter, HTTPException
from app.database import get_supabase
from app.config import get_settings
from app.models.schemas import (
    InterviewStartRequest,
    InterviewStartResponse,
    ChatMessageRequest,
    ChatMessageResponse,
    CompleteScreeningResponse,
    InterviewResponse,
    CandidateResponse,
    InterviewConfigResponse,
    ScreeningQuestionPublic,
    VoiceCompleteRequest,
    SignedUrlResponse,
    ElevenLabsWebhookPayload,
    InterviewStatus,
)
from app.services import chat_service, scoring_service, elevenlabs_service

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/interviews", tags=["interviews"])


def _build_config_response(config: dict, questions: list[dict]) -> InterviewConfigResponse:
    return InterviewConfigResponse(
        id=config["id"],
        job_title=config["job_title"],
        company_name=config.get("company_name", ""),
        company_id=config.get("company_id", ""),
        welcome_message=config.get("welcome_message"),
        screening_questions=[
            ScreeningQuestionPublic(
                id=q["id"],
                question_text=q["question_text"],
                order_index=q["order_index"],
                weight=float(q.get("weight", 1.0)),
            )
            for q in questions
        ],
    )


# ── POST /start ────────────────────────────────────────────────────────────────

@router.post("/start", response_model=InterviewStartResponse)
async def start_interview(body: InterviewStartRequest):
    db = get_supabase()

    # 1. Upsert candidate
    candidate_row = (
        db.table("candidates")
        .select("*")
        .eq("email", body.email)
        .maybe_single()
        .execute()
    )

    if candidate_row and candidate_row.data:
        candidate = candidate_row.data
    else:
        insert_result = (
            db.table("candidates")
            .insert({
                "email": body.email,
                "full_name": body.full_name,
                "phone": body.phone,
            })
            .execute()
        )
        if not insert_result.data:
            raise HTTPException(status_code=500, detail="Failed to create candidate")
        candidate = insert_result.data[0]

    # 2. Load interview config
    config_row = (
        db.table("interview_configs")
        .select("*")
        .eq("id", body.config_id)
        .single()
        .execute()
    )
    if not config_row.data:
        raise HTTPException(status_code=404, detail="Interview config not found")
    config = config_row.data

    # 3. Load screening questions (public view — no expected_keywords)
    questions_row = (
        db.table("screening_questions")
        .select("id, question_text, order_index, weight")
        .eq("config_id", body.config_id)
        .order("order_index")
        .execute()
    )
    questions = questions_row.data or []

    # 4. Create interview
    interview_result = (
        db.table("interviews")
        .insert({
            "candidate_id": candidate["id"],
            "config_id": body.config_id,
            "status": "screening",
        })
        .execute()
    )
    if not interview_result.data:
        raise HTTPException(status_code=500, detail="Failed to create interview")
    interview = interview_result.data[0]

    # 5. Generate initial greeting from AI
    first_message: str | None = None
    try:
        greeting = await chat_service.get_initial_greeting(interview["id"])
        first_message = greeting["content"]
    except Exception:
        logger.exception("Failed to generate initial greeting for interview=%s", interview["id"])
        first_message = config.get("welcome_message") or "Bonjour ! Je suis prêt(e) à démarrer votre entretien de présélection."

    logger.info(
        "Interview started: interview=%s candidate=%s config=%s",
        interview["id"], candidate["id"], body.config_id,
    )

    return InterviewStartResponse(
        interview_id=interview["id"],
        candidate_id=candidate["id"],
        status=InterviewStatus.screening,
        config=_build_config_response(config, questions),
        first_message=first_message,
    )


# ── POST /{id}/chat ────────────────────────────────────────────────────────────

@router.post("/{interview_id}/chat", response_model=ChatMessageResponse)
async def chat(interview_id: str, body: ChatMessageRequest):
    # Validate interview exists and is in screening status
    db = get_supabase()
    interview_row = (
        db.table("interviews")
        .select("status")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise HTTPException(status_code=404, detail="Interview not found")
    if interview_row.data["status"] != "screening":
        raise HTTPException(
            status_code=400,
            detail=f"Interview is not in screening phase (status={interview_row.data['status']})",
        )

    try:
        result = await chat_service.get_ai_response(
            interview_id=interview_id,
            candidate_message=body.content,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        logger.exception("Chat service error for interview=%s", interview_id)
        raise HTTPException(status_code=500, detail="AI service temporarily unavailable")

    return ChatMessageResponse(
        role="assistant",
        content=result["content"],
        is_screening_complete=result["is_screening_complete"],
        current_question_index=result["current_question_index"],
    )


# ── POST /{id}/complete-screening ─────────────────────────────────────────────

@router.post("/{interview_id}/complete-screening", response_model=CompleteScreeningResponse)
async def complete_screening(interview_id: str):
    db = get_supabase()
    settings = get_settings()

    interview_row = (
        db.table("interviews")
        .select("status")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise HTTPException(status_code=404, detail="Interview not found")
    if interview_row.data["status"] != "screening":
        raise HTTPException(status_code=400, detail="Screening already completed")

    try:
        score, breakdown = await scoring_service.score_screening(interview_id)
    except Exception as exc:
        logger.exception("Scoring error for interview=%s", interview_id)
        raise HTTPException(status_code=500, detail="Scoring service error")

    passed = score >= settings.screening_pass_threshold
    new_status = "voice" if passed else "rejected"

    breakdown_json = [b.model_dump() for b in breakdown]

    db.table("interviews").update({
        "screening_score": score,
        "status": new_status,
        "score_breakdown": breakdown_json,
    }).eq("id", interview_id).execute()

    logger.info(
        "Screening complete interview=%s score=%.2f passed=%s status=%s",
        interview_id, score, passed, new_status,
    )

    return CompleteScreeningResponse(
        interview_id=interview_id,
        screening_score=score,
        status=InterviewStatus(new_status),
        passed=passed,
        message=(
            "Félicitations ! Vous avez été sélectionné(e) pour l'entretien vocal."
            if passed
            else "Merci pour votre candidature. Nous reviendrons vers vous prochainement."
        ),
    )


# ── GET /{id}/voice-url ────────────────────────────────────────────────────────

@router.get("/{interview_id}/voice-url", response_model=SignedUrlResponse)
async def get_voice_signed_url(interview_id: str):
    db = get_supabase()
    interview_row = (
        db.table("interviews")
        .select("status")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise HTTPException(status_code=404, detail="Interview not found")
    if interview_row.data["status"] != "voice":
        raise HTTPException(
            status_code=400,
            detail="Interview is not in voice phase",
        )

    try:
        signed_url = await elevenlabs_service.get_signed_url(interview_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        logger.exception("ElevenLabs error for interview=%s", interview_id)
        raise HTTPException(status_code=502, detail="Voice service temporarily unavailable")

    return SignedUrlResponse(signed_url=signed_url, interview_id=interview_id)


# ── POST /{id}/voice-complete ─────────────────────────────────────────────────

@router.post("/{interview_id}/voice-complete")
async def voice_complete(interview_id: str, body: VoiceCompleteRequest):
    db = get_supabase()
    settings = get_settings()

    interview_row = (
        db.table("interviews")
        .select("screening_score, status")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise HTTPException(status_code=404, detail="Interview not found")
    if interview_row.data["status"] not in ("voice", "completed"):
        raise HTTPException(status_code=400, detail="Interview not in voice phase")

    try:
        voice_score = await scoring_service.score_voice(interview_id, body.transcript)
    except Exception as exc:
        logger.exception("Voice scoring error for interview=%s", interview_id)
        raise HTTPException(status_code=500, detail="Scoring service error")

    screening_score = float(interview_row.data.get("screening_score") or 0)
    total_score = scoring_service.calculate_total(screening_score, voice_score)

    db.table("interviews").update({
        "voice_score": voice_score,
        "total_score": total_score,
        "status": "completed",
        "voice_transcript": body.transcript,
    }).eq("id", interview_id).execute()

    logger.info(
        "Voice complete interview=%s voice=%.2f total=%.2f",
        interview_id, voice_score, total_score,
    )

    return {
        "interview_id": interview_id,
        "voice_score": voice_score,
        "total_score": total_score,
        "status": "completed",
    }


# ── POST /webhook/elevenlabs ──────────────────────────────────────────────────

@router.post("/webhook/elevenlabs")
async def elevenlabs_webhook(payload: ElevenLabsWebhookPayload):
    result = await elevenlabs_service.process_voice_webhook(payload.model_dump())
    return result


# ── GET /{id}/report ──────────────────────────────────────────────────────────

@router.get("/{interview_id}/report")
async def get_interview_report(interview_id: str):
    db = get_supabase()
    row = (
        db.table("interviews")
        .select("status")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not row.data:
        raise HTTPException(status_code=404, detail="Interview not found")

    try:
        report = await scoring_service.generate_report(interview_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception:
        logger.exception("Report generation error for interview=%s", interview_id)
        raise HTTPException(status_code=500, detail="Report generation failed")

    return report


# ── GET /{id} ─────────────────────────────────────────────────────────────────

@router.get("/{interview_id}", response_model=InterviewResponse)
async def get_interview(interview_id: str):
    db = get_supabase()

    interview_row = (
        db.table("interviews")
        .select("*, interview_configs(*), candidates(*)")
        .eq("id", interview_id)
        .single()
        .execute()
    )
    if not interview_row.data:
        raise HTTPException(status_code=404, detail="Interview not found")

    interview = interview_row.data
    config = interview["interview_configs"]
    candidate = interview["candidates"]

    questions_row = (
        db.table("screening_questions")
        .select("id, question_text, order_index, weight")
        .eq("config_id", config["id"])
        .order("order_index")
        .execute()
    )
    questions = questions_row.data or []

    breakdown_raw = interview.get("score_breakdown") or []
    from app.models.schemas import ScoreBreakdown
    breakdown = [ScoreBreakdown(**b) for b in breakdown_raw] if breakdown_raw else None

    return InterviewResponse(
        id=interview["id"],
        status=InterviewStatus(interview["status"]),
        screening_score=interview.get("screening_score"),
        voice_score=interview.get("voice_score"),
        total_score=interview.get("total_score"),
        score_breakdown=breakdown,
        candidate=CandidateResponse(**candidate),
        config=_build_config_response(config, questions),
        created_at=interview["created_at"],
        updated_at=interview.get("updated_at"),
    )


# ── GET /{id}/messages ────────────────────────────────────────────────────────

@router.get("/{interview_id}/messages")
async def get_messages(interview_id: str):
    db = get_supabase()
    messages_row = (
        db.table("chat_messages")
        .select("role, content, created_at")
        .eq("interview_id", interview_id)
        .order("created_at")
        .execute()
    )
    return {"interview_id": interview_id, "messages": messages_row.data or []}
