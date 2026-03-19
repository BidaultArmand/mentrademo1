const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new ApiError(res.status, body.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

// ── Interview lifecycle ────────────────────────────────────────────────────────

export interface StartInterviewPayload {
  config_id: string
  full_name: string
  email: string
  phone?: string
}

export interface ScreeningQuestion {
  id: string
  question_text: string
  order_index: number
  weight: number
}

export interface InterviewConfig {
  id: string
  job_title: string
  company_name: string
  company_id: string
  welcome_message?: string
  screening_questions: ScreeningQuestion[]
}

export interface StartInterviewResponse {
  interview_id: string
  candidate_id: string
  status: string
  config: InterviewConfig
  first_message: string | null
}

export function startInterview(payload: StartInterviewPayload): Promise<StartInterviewResponse> {
  return request('/api/v1/interviews/start', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

// ── Chat ───────────────────────────────────────────────────────────────────────

export interface ChatResponse {
  role: string
  content: string
  is_screening_complete: boolean
  current_question_index: number | null
}

export function sendChatMessage(interviewId: string, content: string): Promise<ChatResponse> {
  return request(`/api/v1/interviews/${interviewId}/chat`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}

// ── Screening ─────────────────────────────────────────────────────────────────

export interface CompleteScreeningResponse {
  interview_id: string
  screening_score: number
  status: string
  passed: boolean
  message: string
}

export function completeScreening(interviewId: string): Promise<CompleteScreeningResponse> {
  return request(`/api/v1/interviews/${interviewId}/complete-screening`, {
    method: 'POST',
  })
}

// ── Voice ─────────────────────────────────────────────────────────────────────

export interface VoiceSignedUrlResponse {
  signed_url: string
  interview_id: string
}

export function getVoiceSignedUrl(interviewId: string): Promise<VoiceSignedUrlResponse> {
  return request(`/api/v1/interviews/${interviewId}/voice-url`)
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export interface DashboardCandidate {
  interview_id: string
  candidate_id: string
  full_name: string
  email: string
  phone?: string
  status: string
  screening_score: number | null
  voice_score: number | null
  total_score: number | null
  job_title: string
  created_at: string
  updated_at?: string
}

export interface DashboardData {
  company_id: string
  total_candidates: number
  candidates: DashboardCandidate[]
}

export function getDashboard(companyId: string): Promise<DashboardData> {
  return request(`/api/v1/companies/${companyId}/dashboard`)
}

export interface InterviewReport {
  decision: string
  summary: string
  screening_highlights: Array<{ question: string; score: number; verdict: string }>
  voice_analysis: {
    comment: string | null
    strengths: string[]
    improvements: string[]
  } | null
  recommendation: string
  candidate_name: string
  screening_score: number | null
  voice_score: number | null
  status: string
}

export function getInterviewReport(interviewId: string): Promise<InterviewReport> {
  return request(`/api/v1/interviews/${interviewId}/report`)
}

// ── Candidate Auth ─────────────────────────────────────────────────────────────

export interface Candidate {
  id: string
  full_name: string
  email: string
}

export interface CandidateAuthResponse {
  token: string
  candidate: Candidate
}

export function candidateLogin(email: string): Promise<CandidateAuthResponse> {
  return request('/api/v1/candidates/auth', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

// ── Candidate Interviews ───────────────────────────────────────────────────────

export interface CandidateInterview {
  id: string
  status: 'screening' | 'voice' | 'completed' | 'rejected'
  config: { job_title: string; company_name: string }
  current_step: 'screening' | 'screening_review' | 'voice_ready' | 'voice_done' | 'completed' | 'rejected'
  screening_score: number | null
  voice_score: number | null
  total_score: number | null
  can_start_voice: boolean
  created_at: string
  completed_at: string | null
}

export interface CandidateInterviewDetail extends CandidateInterview {
  chat_summary: string | null
  screening_feedback: string | null
  voice_available: boolean
  voice_signed_url: string | null
}

export async function getCandidateInterviews(token: string): Promise<CandidateInterview[]> {
  const data = await request<{ interviews: CandidateInterview[] }>('/api/v1/candidates/me/interviews', {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data.interviews
}

export function getCandidateInterviewDetail(token: string, id: string): Promise<CandidateInterviewDetail> {
  return request(`/api/v1/candidates/me/interviews/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

// ── Candidate Voice ────────────────────────────────────────────────────────────

export interface VoiceSessionResponse {
  signed_url: string
}

export interface VoiceCompleteResponse {
  status: string
  voice_score: number
  total_score: number
}

export function getVoiceSession(token: string, interviewId: string): Promise<VoiceSessionResponse> {
  return request(`/api/v1/candidates/me/interviews/${interviewId}/voice-session`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function completeVoiceInterview(
  token: string,
  interviewId: string,
  conversationId: string
): Promise<VoiceCompleteResponse> {
  return request(`/api/v1/candidates/me/interviews/${interviewId}/voice-complete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ conversation_id: conversationId }),
  })
}
