import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Types matching DB schema
export interface Candidate {
  id: string
  first_name: string
  last_name: string
  email: string
  phone?: string
  created_at: string
}

export interface Interview {
  id: string
  candidate_id: string
  config_id: string
  status: 'pending' | 'screening' | 'voice' | 'completed' | 'rejected'
  screening_score?: number
  voice_score?: number
  total_score?: number
  screening_transcript?: Record<string, unknown>
  voice_transcript?: string
  notes?: string
  created_at: string
  updated_at: string
  candidates?: Candidate
}

export interface ChatMessage {
  id: string
  interview_id: string
  role: 'ai' | 'candidate'
  content: string
  question_index?: number
  created_at: string
}

export interface InterviewConfig {
  id: string
  company_id: string
  job_title: string
  job_description?: string
  screening_questions: string[]
  is_active: boolean
}

// ---- helper functions ----

export async function getInterviewConfig(configId: string) {
  const { data, error } = await supabase
    .from('interview_configs')
    .select('*')
    .eq('id', configId)
    .single()
  if (error) throw error
  return data as InterviewConfig
}

export async function getChatMessages(interviewId: string) {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('interview_id', interviewId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data as ChatMessage[]
}

export async function getInterview(interviewId: string) {
  const { data, error } = await supabase
    .from('interviews')
    .select('*, candidates(*)')
    .eq('id', interviewId)
    .single()
  if (error) throw error
  return data as Interview & { candidates: Candidate }
}

export async function getAllInterviews(configId?: string) {
  let query = supabase
    .from('interviews')
    .select('*, candidates(*)')
    .order('total_score', { ascending: false, nullsFirst: false })

  if (configId) {
    query = query.eq('config_id', configId)
  }

  const { data, error } = await query
  if (error) throw error
  return data as (Interview & { candidates: Candidate })[]
}
