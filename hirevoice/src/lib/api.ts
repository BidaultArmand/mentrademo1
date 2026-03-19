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

// ---- Interview lifecycle ----

export interface StartInterviewPayload {
  config_id: string
  first_name: string
  last_name: string
  email: string
}

export interface StartInterviewResponse {
  interview_id: string
  candidate_id: string
  first_message: string
}

export function startInterview(payload: StartInterviewPayload): Promise<StartInterviewResponse> {
  return request('/api/v1/interviews/start', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

// ---- Chat ----

export interface ChatPayload {
  message: string
}

export interface ChatResponse {
  reply: string
  question_index: number
  is_screening_complete: boolean
  passed: boolean | null
}

export function sendChatMessage(interviewId: string, payload: ChatPayload): Promise<ChatResponse> {
  return request(`/api/v1/interviews/${interviewId}/chat`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

// ---- Screening ----

export function completeScreening(interviewId: string): Promise<{ score: number; passed: boolean }> {
  return request(`/api/v1/interviews/${interviewId}/screening/complete`, {
    method: 'POST',
  })
}

// ---- Voice ----

export interface VoiceSignedUrlResponse {
  signed_url: string
  agent_id: string
}

export function getVoiceSignedUrl(interviewId: string): Promise<VoiceSignedUrlResponse> {
  return request(`/api/v1/interviews/${interviewId}/voice/signed-url`)
}

export function voiceComplete(interviewId: string): Promise<{ ok: boolean }> {
  return request(`/api/v1/interviews/${interviewId}/voice-complete`, {
    method: 'POST',
  })
}

// ---- Dashboard ----

export interface DashboardData {
  config: {
    id: string
    job_title: string
    company_name: string
  }
  stats: {
    total: number
    pending: number
    screening: number
    voice: number
    completed: number
    rejected: number
  }
  interviews: Array<{
    id: string
    status: string
    screening_score: number | null
    voice_score: number | null
    total_score: number | null
    created_at: string
    candidate: {
      first_name: string
      last_name: string
      email: string
    }
  }>
}

export function getDashboard(configId?: string): Promise<DashboardData> {
  const qs = configId ? `?config_id=${configId}` : ''
  return request(`/api/v1/dashboard${qs}`)
}
