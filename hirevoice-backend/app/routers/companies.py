import logging
from fastapi import APIRouter, HTTPException
from app.database import get_supabase
from app.models.schemas import (
    DashboardResponse,
    DashboardCandidate,
    InterviewConfigResponse,
    ScreeningQuestionPublic,
    InterviewStatus,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1", tags=["companies"])


# ── GET /companies/{id}/dashboard ─────────────────────────────────────────────

@router.get("/companies/{company_id}/dashboard", response_model=DashboardResponse)
async def get_dashboard(company_id: str):
    db = get_supabase()

    # Fetch all interviews for this company via interview_configs
    rows = (
        db.table("interviews")
        .select(
            "id, status, screening_score, voice_score, total_score, created_at, updated_at, "
            "candidates(id, email, full_name, phone), "
            "interview_configs(id, job_title, company_id)"
        )
        .order("total_score", desc=True, nulls_first=False)
        .execute()
    )

    # Filter by company_id (Supabase doesn't support nested eq in select easily)
    all_interviews = rows.data or []
    company_interviews = [
        iv for iv in all_interviews
        if iv.get("interview_configs", {}).get("company_id") == company_id
    ]

    candidates = []
    for iv in company_interviews:
        cand = iv.get("candidates") or {}
        config = iv.get("interview_configs") or {}
        candidates.append(
            DashboardCandidate(
                interview_id=iv["id"],
                candidate_id=cand.get("id", ""),
                full_name=cand.get("full_name", ""),
                email=cand.get("email", ""),
                phone=cand.get("phone"),
                status=InterviewStatus(iv["status"]),
                screening_score=iv.get("screening_score"),
                voice_score=iv.get("voice_score"),
                total_score=iv.get("total_score"),
                job_title=config.get("job_title", ""),
                created_at=iv["created_at"],
                updated_at=iv.get("updated_at"),
            )
        )

    return DashboardResponse(
        company_id=company_id,
        total_candidates=len(candidates),
        candidates=candidates,
    )


# ── GET /companies/{id}/config ────────────────────────────────────────────────

@router.get("/companies/{company_id}/config", response_model=InterviewConfigResponse)
async def get_active_config(company_id: str):
    db = get_supabase()

    config_row = (
        db.table("interview_configs")
        .select("*")
        .eq("company_id", company_id)
        .eq("is_active", True)
        .order("created_at", desc=True)
        .limit(1)
        .single()
        .execute()
    )
    if not config_row.data:
        raise HTTPException(status_code=404, detail="No active config found for this company")

    config = config_row.data

    questions_row = (
        db.table("screening_questions")
        .select("id, question_text, order_index, weight")
        .eq("config_id", config["id"])
        .order("order_index")
        .execute()
    )
    questions = questions_row.data or []

    return InterviewConfigResponse(
        id=config["id"],
        job_title=config["job_title"],
        company_name=config.get("company_name", ""),
        company_id=config["company_id"],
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


# ── GET /configs/{id}/public ──────────────────────────────────────────────────

@router.get("/configs/{config_id}/public", response_model=InterviewConfigResponse)
async def get_config_public(config_id: str):
    """
    Public endpoint for the candidate-facing frontend.
    Returns config WITHOUT expected_keywords.
    """
    db = get_supabase()

    config_row = (
        db.table("interview_configs")
        .select("id, job_title, company_name, company_id, welcome_message")
        .eq("id", config_id)
        .single()
        .execute()
    )
    if not config_row.data:
        raise HTTPException(status_code=404, detail="Config not found")

    config = config_row.data

    questions_row = (
        db.table("screening_questions")
        .select("id, question_text, order_index, weight")
        .eq("config_id", config_id)
        .order("order_index")
        .execute()
    )
    questions = questions_row.data or []

    return InterviewConfigResponse(
        id=config["id"],
        job_title=config["job_title"],
        company_name=config.get("company_name", ""),
        company_id=config["company_id"],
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
