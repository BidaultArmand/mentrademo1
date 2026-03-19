import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Loader2, ArrowLeft, CheckCircle, Circle, Mic, Clock } from 'lucide-react'
import { useCandidateAuth } from '../contexts/CandidateAuth'
import { getCandidateInterviewDetail } from '../lib/api'
import type { CandidateInterviewDetail } from '../lib/api'

// ── Timeline ──────────────────────────────────────────────────────────────────

type StepStatus = 'done' | 'current' | 'pending'

interface TimelineStep {
  label: string
  date?: string
  status: StepStatus
  detail?: string
}

function TimelineItem({
  step,
  isLast,
}: {
  step: TimelineStep
  isLast: boolean
}) {
  const isDone = step.status === 'done'
  const isCurrent = step.status === 'current'

  return (
    <div className="flex gap-4">
      {/* Line + dot */}
      <div className="flex flex-col items-center">
        <div
          className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
          style={{
            backgroundColor: isDone ? '#1B5E4B' : isCurrent ? '#FEF3C7' : '#F3F4F6',
            border: isDone ? 'none' : isCurrent ? '1.5px solid #D97706' : '1.5px solid #D1D5DB',
          }}
        >
          {isDone ? (
            <CheckCircle size={13} color="#fff" strokeWidth={2.5} />
          ) : isCurrent ? (
            <Circle size={8} color="#D97706" fill="#D97706" />
          ) : (
            <Circle size={8} color="#D1D5DB" />
          )}
        </div>
        {!isLast && (
          <div
            className="w-0.5 flex-1 mt-1 mb-1"
            style={{ backgroundColor: isDone ? '#1B5E4B' : '#E5E7EB', minHeight: 28 }}
          />
        )}
      </div>

      {/* Content */}
      <div className="pb-5 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p
            className="text-sm font-medium"
            style={{ color: isDone ? '#2B3A4E' : isCurrent ? '#D97706' : '#9CA3AF' }}
          >
            {step.label}
          </p>
          {step.date && (
            <p className="text-xs flex-shrink-0" style={{ color: '#9CA3AF' }}>
              {step.date}
            </p>
          )}
        </div>
        {step.detail && (
          <p className="text-xs mt-1 leading-relaxed" style={{ color: '#6B7280' }}>
            {step.detail}
          </p>
        )}
      </div>
    </div>
  )
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

function buildTimeline(interview: CandidateInterviewDetail): TimelineStep[] {
  const step = interview.current_step

  const screeningStatus: StepStatus =
    step === 'screening' ? 'current' :
    ['voice_ready', 'voice_done', 'completed', 'rejected'].includes(step) ? 'done' : 'pending'

  const screeningPassed = interview.status === 'voice' || interview.status === 'completed'
  const screeningDetail =
    screeningStatus === 'done'
      ? screeningPassed
        ? `✓ Réussi${interview.screening_feedback ? ` — ${interview.screening_feedback}` : ''}`
        : '✗ Non retenu'
      : screeningStatus === 'current'
      ? 'En cours…'
      : undefined

  const voiceStatus: StepStatus =
    step === 'voice_ready' ? 'current' :
    ['voice_done', 'completed'].includes(step) ? 'done' : 'pending'

  const voiceDetail =
    voiceStatus === 'done' ? '✓ Terminé' :
    voiceStatus === 'current' ? 'Disponible — cliquez ci-dessous pour commencer' : '─'

  const analysisStatus: StepStatus =
    step === 'completed' ? 'done' :
    step === 'voice_done' ? 'current' : 'pending'

  return [
    {
      label: 'Candidature déposée',
      date: formatDate(interview.created_at),
      status: 'done',
    },
    {
      label: 'Screening écrit',
      status: screeningStatus,
      detail: screeningDetail,
    },
    {
      label: 'Entretien vocal',
      status: voiceStatus,
      detail: voiceDetail,
    },
    {
      label: 'Analyse finale',
      status: analysisStatus,
      detail: analysisStatus === 'done' ? '✓ Complété' : analysisStatus === 'current' ? 'En attente…' : undefined,
    },
  ]
}

// ── Main component ─────────────────────────────────────────────────────────────

export function CandidateInterviewDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { token } = useCandidateAuth()
  const navigate = useNavigate()
  const [interview, setInterview] = useState<CandidateInterviewDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token || !id) return
    getCandidateInterviewDetail(token, id)
      .then(setInterview)
      .catch(() => setError('Impossible de charger cette candidature.'))
      .finally(() => setLoading(false))
  }, [token, id])

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F5F7F6' }}>
      {/* Header */}
      <div className="bg-white px-4 py-3" style={{ borderBottom: '0.5px solid #D1FAE5' }}>
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <button
            onClick={() => navigate('/espace-candidat/dashboard')}
            className="p-1 -ml-1 hover:opacity-70 transition-opacity"
            style={{ color: '#6B7280' }}
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold"
              style={{ backgroundColor: '#1B5E4B' }}
            >
              HV
            </div>
            <span className="text-sm font-semibold" style={{ color: '#2B3A4E' }}>Ma candidature</span>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-8">
        {loading && (
          <div className="flex justify-center py-16">
            <Loader2 size={28} className="animate-spin" style={{ color: '#1B5E4B' }} />
          </div>
        )}

        {error && (
          <p className="text-sm text-center py-8" style={{ color: '#EF4444' }}>{error}</p>
        )}

        {interview && (
          <>
            {/* Job info */}
            <div className="mb-6">
              <h1
                className="text-xl mb-0.5"
                style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                {interview.config.job_title}
              </h1>
              <p className="text-sm" style={{ color: '#6B7280' }}>{interview.config.company_name}</p>
            </div>

            {/* Timeline */}
            <div
              className="bg-white rounded-2xl p-6 mb-5 shadow-sm"
              style={{ border: '0.5px solid #E5E7EB' }}
            >
              <h2 className="text-sm font-semibold mb-5" style={{ color: '#2B3A4E' }}>
                Suivi de ma candidature
              </h2>
              {buildTimeline(interview).map((step, i, arr) => (
                <TimelineItem key={i} step={step} isLast={i === arr.length - 1} />
              ))}
            </div>

            {/* Feedback summary */}
            {interview.chat_summary && (
              <div
                className="bg-white rounded-2xl p-6 mb-5 shadow-sm"
                style={{ border: '0.5px solid #E5E7EB' }}
              >
                <h2 className="text-sm font-semibold mb-3" style={{ color: '#2B3A4E' }}>
                  Résumé du screening écrit
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: '#6B7280' }}>
                  {interview.chat_summary}
                </p>
              </div>
            )}

            {/* Voice CTA */}
            {interview.can_start_voice && (
              <div
                className="bg-white rounded-2xl p-6 shadow-sm"
                style={{ border: '1.5px solid #D97706' }}
              >
                <button
                  onClick={() => navigate(`/espace-candidat/interview/${id}/vocal`)}
                  className="w-full flex items-center justify-center gap-2 py-4 rounded-[10px] text-base font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: '#D97706' }}
                >
                  <Mic size={20} />
                  Démarrer l'entretien vocal
                </button>
                <div className="flex items-center justify-center gap-3 mt-3">
                  <div className="flex items-center gap-1">
                    <Clock size={13} style={{ color: '#9CA3AF' }} />
                    <p className="text-xs" style={{ color: '#9CA3AF' }}>
                      Durée estimée : 3 minutes
                    </p>
                  </div>
                  <span style={{ color: '#D1D5DB' }}>•</span>
                  <p className="text-xs" style={{ color: '#9CA3AF' }}>
                    Assurez-vous d'être dans un endroit calme
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
