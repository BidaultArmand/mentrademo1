import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Loader2, Clock, CheckCircle, Mic, ChevronRight, ArrowRight } from 'lucide-react'
import { useCandidateAuth } from '../contexts/CandidateAuth'
import { getCandidateInterviews } from '../lib/api'
import type { CandidateInterview } from '../lib/api'

const DEMO_CONFIG_ID = import.meta.env.VITE_DEMO_CONFIG_ID || 'demo'

function getFirstName(fullName: string) {
  return fullName.split(' ')[0]
}

// ── Status badge ──────────────────────────────────────────────────────────────

function Badge({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span
      className="inline-block text-xs font-medium px-2.5 py-0.5 rounded-full"
      style={{ color, backgroundColor: bg }}
    >
      {label}
    </span>
  )
}

// ── Interview card ────────────────────────────────────────────────────────────

function InterviewCard({ interview }: { interview: CandidateInterview }) {
  const navigate = useNavigate()
  const { current_step, id } = interview
  const job_title = interview.config.job_title
  const company_name = interview.config.company_name

  const goToDetail = () => navigate(`/espace-candidat/interview/${id}`)

  if (current_step === 'screening' || current_step === 'screening_review') {
    return (
      <div
        className="bg-white rounded-2xl p-5 shadow-sm"
        style={{ border: '0.5px solid #E5E7EB' }}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <Badge label="Screening en cours" color="#1D4ED8" bg="#DBEAFE" />
        </div>
        <p className="font-semibold text-base mb-0.5" style={{ color: '#2B3A4E' }}>{job_title}</p>
        <p className="text-sm mb-3" style={{ color: '#6B7280' }}>{company_name}</p>
        <p className="text-sm mb-4" style={{ color: '#6B7280' }}>
          Vous êtes en train de passer l'entretien écrit.
        </p>
        <button
          onClick={() => navigate(`/interview/${DEMO_CONFIG_ID}`)}
          className="flex items-center gap-1.5 text-sm font-medium hover:opacity-80"
          style={{ color: '#1B5E4B' }}
        >
          Reprendre <ChevronRight size={15} />
        </button>
      </div>
    )
  }

  if (current_step === 'voice_ready') {
    return (
      <div
        className="bg-white rounded-2xl p-5 shadow-sm"
        style={{ border: '1.5px solid #D97706' }}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <Badge label="Entretien vocal disponible" color="#92400E" bg="#FEF3C7" />
        </div>
        <p className="font-semibold text-base mb-0.5" style={{ color: '#2B3A4E' }}>{job_title}</p>
        <p className="text-sm mb-3" style={{ color: '#6B7280' }}>{company_name}</p>
        <p className="text-sm mb-1 font-medium" style={{ color: '#10B981' }}>
          Pré-sélection : ✓ Réussie
        </p>
        <p className="text-sm mb-5" style={{ color: '#6B7280' }}>
          Félicitations ! Vous pouvez maintenant passer votre entretien vocal.
        </p>
        <button
          onClick={() => navigate(`/espace-candidat/interview/${id}/vocal`)}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-[10px] text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: '#D97706' }}
        >
          <Mic size={17} />
          Passer l'entretien vocal →
        </button>
        <button
          onClick={goToDetail}
          className="w-full text-center text-xs mt-2 py-1 hover:underline"
          style={{ color: '#9CA3AF' }}
        >
          Voir le détail de ma candidature
        </button>
      </div>
    )
  }

  if (current_step === 'voice_done') {
    return (
      <div
        className="bg-white rounded-2xl p-5 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
        style={{ border: '0.5px solid #E5E7EB' }}
        onClick={goToDetail}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <Badge label="En cours d'analyse" color="#6B7280" bg="#F3F4F6" />
        </div>
        <p className="font-semibold text-base mb-0.5" style={{ color: '#2B3A4E' }}>{job_title}</p>
        <p className="text-sm mb-3" style={{ color: '#6B7280' }}>{company_name}</p>
        <div className="flex items-center gap-2" style={{ color: '#6B7280' }}>
          <Clock size={15} />
          <p className="text-sm">Votre entretien vocal est terminé. Nous analysons vos réponses.</p>
        </div>
      </div>
    )
  }

  if (current_step === 'completed') {
    return (
      <div
        className="bg-white rounded-2xl p-5 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
        style={{ border: '0.5px solid #D1FAE5' }}
        onClick={goToDetail}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <Badge label="Candidature complète" color="#065F46" bg="#D1FAE5" />
        </div>
        <p className="font-semibold text-base mb-0.5" style={{ color: '#2B3A4E' }}>{job_title}</p>
        <p className="text-sm mb-4" style={{ color: '#6B7280' }}>{company_name}</p>
        <div className="space-y-1">
          {['Screening', 'Entretien vocal'].map(label => (
            <div key={label} className="flex items-center gap-2">
              <CheckCircle size={15} color="#10B981" />
              <span className="text-sm" style={{ color: '#2B3A4E' }}>{label}</span>
            </div>
          ))}
        </div>
        <p className="text-sm mt-4" style={{ color: '#6B7280' }}>
          Merci ! L'équipe recrutement reviendra vers vous.
        </p>
      </div>
    )
  }

  if (current_step === 'rejected') {
    return (
      <div
        className="bg-white rounded-2xl p-5 shadow-sm"
        style={{ border: '0.5px solid #E5E7EB' }}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <Badge label="Candidature clôturée" color="#6B7280" bg="#F3F4F6" />
        </div>
        <p className="font-semibold text-base mb-0.5" style={{ color: '#2B3A4E' }}>{job_title}</p>
        <p className="text-sm mb-3" style={{ color: '#6B7280' }}>{company_name}</p>
        <p className="text-sm" style={{ color: '#6B7280' }}>
          Merci pour votre intérêt. Votre profil ne correspond pas aux critères pour ce poste.
        </p>
      </div>
    )
  }

  return null
}

// ── Main component ─────────────────────────────────────────────────────────────

export function CandidateDashboard() {
  const { candidate, token, logout } = useCandidateAuth()
  const navigate = useNavigate()
  const [interviews, setInterviews] = useState<CandidateInterview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) return
    getCandidateInterviews(token)
      .then(setInterviews)
      .catch(() => setError('Impossible de charger vos candidatures.'))
      .finally(() => setLoading(false))
  }, [token])

  const firstName = candidate ? getFirstName(candidate.full_name) : ''

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F5F7F6' }}>
      {/* Header */}
      <div className="bg-white px-4 py-3" style={{ borderBottom: '0.5px solid #D1FAE5' }}>
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold"
              style={{ backgroundColor: '#1B5E4B' }}
            >
              HV
            </div>
            <span className="text-base font-semibold" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
              HireVoice
            </span>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 text-xs hover:opacity-70 transition-opacity"
            style={{ color: '#6B7280' }}
          >
            <LogOut size={14} />
            Se déconnecter
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-lg mx-auto px-4 py-8">
        <h1
          className="text-2xl mb-1"
          style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          Bonjour, {firstName} 👋
        </h1>
        <p className="text-sm mb-8" style={{ color: '#6B7280' }}>
          Voici l'état de vos candidatures.
        </p>

        {loading && (
          <div className="flex justify-center py-12">
            <Loader2 size={28} className="animate-spin" style={{ color: '#1B5E4B' }} />
          </div>
        )}

        {error && (
          <p className="text-sm text-center py-8" style={{ color: '#EF4444' }}>{error}</p>
        )}

        {!loading && !error && interviews.length === 0 && (
          <div className="text-center py-12">
            <p className="text-sm mb-4" style={{ color: '#6B7280' }}>
              Vous n'avez pas encore de candidature.
            </p>
            <button
              onClick={() => navigate(`/interview/${DEMO_CONFIG_ID}`)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] text-sm font-medium text-white hover:opacity-90 transition-opacity"
              style={{ backgroundColor: '#1B5E4B' }}
            >
              Postuler maintenant <ArrowRight size={15} />
            </button>
          </div>
        )}

        {!loading && !error && interviews.length > 0 && (
          <div className="space-y-4">
            {interviews.map(interview => (
              <InterviewCard key={interview.id} interview={interview} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
