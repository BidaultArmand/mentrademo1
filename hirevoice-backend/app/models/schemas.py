from pydantic import BaseModel, EmailStr
from typing import Optional, Any
from datetime import datetime
from enum import Enum


class InterviewStatus(str, Enum):
    screening = "screening"
    voice = "voice"
    completed = "completed"
    rejected = "rejected"


# ── Candidates ────────────────────────────────────────────────────────────────

class CandidateCreate(BaseModel):
    email: EmailStr
    full_name: str
    phone: Optional[str] = None


class CandidateResponse(BaseModel):
    id: str
    email: str
    full_name: str
    phone: Optional[str] = None
    created_at: datetime


# ── Interview Config ──────────────────────────────────────────────────────────

class ScreeningQuestionPublic(BaseModel):
    """Exposed to candidate frontend — no expected_keywords."""
    id: str
    question_text: str
    order_index: int
    weight: float


class InterviewConfigResponse(BaseModel):
    id: str
    job_title: str
    company_name: str
    company_id: str
    welcome_message: Optional[str] = None
    screening_questions: list[ScreeningQuestionPublic]


# ── Interviews ────────────────────────────────────────────────────────────────

class InterviewStartRequest(BaseModel):
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    config_id: str


class InterviewStartResponse(BaseModel):
    interview_id: str
    candidate_id: str
    status: InterviewStatus
    config: InterviewConfigResponse
    first_message: Optional[str] = None


class ChatMessageRequest(BaseModel):
    content: str


class ChatMessageResponse(BaseModel):
    role: str
    content: str
    is_screening_complete: bool
    screening_score: Optional[float] = None
    current_question_index: Optional[int] = None


class ScoreBreakdown(BaseModel):
    question_id: str
    question_text: str
    score: float
    weight: float
    weighted_score: float
    feedback: Optional[str] = None


class InterviewResponse(BaseModel):
    id: str
    status: InterviewStatus
    screening_score: Optional[float] = None
    voice_score: Optional[float] = None
    total_score: Optional[float] = None
    score_breakdown: Optional[list[ScoreBreakdown]] = None
    candidate: CandidateResponse
    config: InterviewConfigResponse
    created_at: datetime
    updated_at: Optional[datetime] = None


class VoiceCompleteRequest(BaseModel):
    transcript: str
    audio_url: Optional[str] = None
    metadata: Optional[dict[str, Any]] = None


class CompleteScreeningResponse(BaseModel):
    interview_id: str
    screening_score: float
    status: InterviewStatus
    passed: bool
    message: str


# ── Dashboard ─────────────────────────────────────────────────────────────────

class DashboardCandidate(BaseModel):
    interview_id: str
    candidate_id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    status: InterviewStatus
    screening_score: Optional[float] = None
    voice_score: Optional[float] = None
    total_score: Optional[float] = None
    job_title: str
    created_at: datetime
    updated_at: Optional[datetime] = None


class DashboardResponse(BaseModel):
    company_id: str
    total_candidates: int
    candidates: list[DashboardCandidate]


# ── Candidate Auth ────────────────────────────────────────────────────────────

class CandidateAuthRequest(BaseModel):
    email: EmailStr


class CandidateAuthResponse(BaseModel):
    token: str
    candidate: "CandidateBrief"


class CandidateBrief(BaseModel):
    id: str
    full_name: str
    email: str


class CandidateMe(BaseModel):
    id: str
    full_name: str
    email: str
    created_at: datetime


# ── Candidate Interview List ───────────────────────────────────────────────────

class InterviewConfigBrief(BaseModel):
    job_title: str
    company_name: str


class CandidateInterviewItem(BaseModel):
    id: str
    status: InterviewStatus
    config: InterviewConfigBrief
    screening_score: Optional[float] = None
    voice_score: Optional[float] = None
    total_score: Optional[float] = None
    created_at: datetime
    completed_at: Optional[datetime] = None
    current_step: str
    can_start_voice: bool


class CandidateInterviewsResponse(BaseModel):
    interviews: list[CandidateInterviewItem]


class CandidateInterviewDetail(CandidateInterviewItem):
    chat_summary: Optional[str] = None
    screening_feedback: Optional[str] = None
    voice_available: bool
    voice_signed_url: Optional[str] = None


# ── Voice Session ──────────────────────────────────────────────────────────────

class VoiceSessionResponse(BaseModel):
    signed_url: str
    interview_id: str


class VoiceCompleteByConversationRequest(BaseModel):
    conversation_id: str


class VoiceCompleteByConversationResponse(BaseModel):
    status: str
    voice_score: float
    total_score: float


# ── ElevenLabs ────────────────────────────────────────────────────────────────

class SignedUrlResponse(BaseModel):
    signed_url: str
    interview_id: str


class ElevenLabsWebhookPayload(BaseModel):
    conversation_id: Optional[str] = None
    transcript: Optional[str] = None
    metadata: Optional[dict[str, Any]] = None
    status: Optional[str] = None
