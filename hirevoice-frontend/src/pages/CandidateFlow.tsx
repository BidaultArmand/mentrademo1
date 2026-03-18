import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle, Mic, MessageSquare, ChevronRight, Loader2 } from 'lucide-react'
import { ChatInterview } from '../components/ChatInterview'
import { VoiceInterview } from '../components/VoiceInterview'
import { startInterview, getVoiceSignedUrl } from '../lib/api'

type Step = 'welcome' | 'chat' | 'transition' | 'voice' | 'done' | 'rejected'

interface CandidateInfo {
  firstName: string
  lastName: string
  email: string
}

// ---- Logo placeholder ----
function DartyLogo() {
  return (
    <div className="flex items-center gap-2">
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold"
        style={{ backgroundColor: '#D97706' }}
      >
        D
      </div>
      <span className="font-semibold text-base" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
        Darty
      </span>
    </div>
  )
}

// ---- Step: Welcome ----
function WelcomeStep({ onStart }: { onStart: (info: CandidateInfo) => void }) {
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
    setError('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.firstName || !form.lastName || !form.email) {
      setError('Veuillez remplir tous les champs.')
      return
    }
    setLoading(true)
    onStart(form)
  }

  return (
    <div className="flex flex-col items-center px-4 py-10 min-h-screen" style={{ backgroundColor: '#F5F7F6' }}>
      <DartyLogo />

      <div className="mt-10 w-full max-w-sm text-center">
        {/* Icon */}
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ backgroundColor: '#E8F5EC' }}
        >
          <span className="text-3xl">👋</span>
        </div>

        <h1 className="text-2xl mb-2" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
          Candidature
        </h1>
        <h2 className="text-lg font-normal mb-2" style={{ color: '#1B5E4B', fontFamily: '"DM Sans", sans-serif' }}>
          Conseiller de Vente
        </h2>
        <p className="text-sm leading-relaxed mb-8" style={{ color: '#6B7280' }}>
          Ce processus prend environ 10 minutes. Vous commencerez par quelques questions écrites, puis un court entretien vocal.
        </p>

        {/* Steps preview */}
        <div className="flex justify-center gap-6 mb-8">
          {[
            { icon: <MessageSquare size={18} />, label: 'Questions écrites' },
            { icon: <Mic size={18} />, label: 'Entretien vocal' },
          ].map((s, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ backgroundColor: '#E8F5EC', color: '#1B5E4B' }}
              >
                {s.icon}
              </div>
              <span className="text-xs" style={{ color: '#6B7280' }}>{s.label}</span>
            </div>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3 text-left">
          {[
            { name: 'firstName', label: 'Prénom', type: 'text', placeholder: 'Jean' },
            { name: 'lastName', label: 'Nom', type: 'text', placeholder: 'Dupont' },
            { name: 'email', label: 'Email', type: 'email', placeholder: 'jean.dupont@email.com' },
          ].map(field => (
            <div key={field.name}>
              <label className="block text-xs font-medium mb-1" style={{ color: '#2B3A4E' }}>
                {field.label}
              </label>
              <input
                name={field.name}
                type={field.type}
                value={form[field.name as keyof typeof form]}
                onChange={handleChange}
                placeholder={field.placeholder}
                className="w-full px-3 py-2.5 text-sm outline-none transition-colors"
                style={{
                  borderRadius: 10,
                  border: '1px solid #D1FAE5',
                  backgroundColor: '#fff',
                  color: '#2B3A4E',
                }}
                onFocus={e => { e.target.style.borderColor = '#1B5E4B' }}
                onBlur={e => { e.target.style.borderColor = '#D1FAE5' }}
              />
            </div>
          ))}

          {error && (
            <p className="text-xs" style={{ color: '#EF4444' }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-[10px] text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60 mt-2"
            style={{ backgroundColor: '#1B5E4B' }}
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
            Commencer ma candidature
            {!loading && <ChevronRight size={16} />}
          </button>
        </form>

        <p className="text-xs mt-6" style={{ color: '#9CA3AF' }}>
          Vos données sont traitées de manière confidentielle.
        </p>
      </div>
    </div>
  )
}

// ---- Step: Transition ----
function TransitionStep({ passed, name, onContinue }: { passed: boolean; name: string; onContinue: () => void }) {
  if (!passed) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-16 min-h-screen text-center">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ backgroundColor: '#FEE2E2' }}>
          <span className="text-3xl">🙏</span>
        </div>
        <h2 className="text-xl mb-3" style={{ color: '#2B3A4E' }}>Merci {name} !</h2>
        <p className="text-sm leading-relaxed" style={{ color: '#6B7280', maxWidth: 320 }}>
          Nous avons bien reçu votre candidature. Nous la conserverons dans nos dossiers et reviendrons vers vous si un poste correspondant se libère.
        </p>
        <p className="text-xs mt-6" style={{ color: '#9CA3AF' }}>Vous pouvez fermer cette page.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 min-h-screen text-center">
      <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ backgroundColor: '#E8F5EC' }}>
        <CheckCircle size={32} color="#1B5E4B" />
      </div>
      <h2 className="text-xl mb-2" style={{ color: '#2B3A4E' }}>Très bien, {name} !</h2>
      <p className="text-sm mb-2 font-medium" style={{ color: '#1B5E4B' }}>Screening réussi ✓</p>
      <p className="text-sm leading-relaxed mb-8" style={{ color: '#6B7280', maxWidth: 320 }}>
        Vous allez maintenant passer un court entretien vocal avec notre assistant. Trouvez un endroit calme et assurez-vous d'avoir votre micro activé.
      </p>
      <div
        className="rounded-[12px] p-4 mb-8 text-left max-w-xs w-full"
        style={{ backgroundColor: '#E8F5EC', border: '0.5px solid #D1FAE5' }}
      >
        <p className="text-xs font-semibold mb-2 flex items-center gap-1.5" style={{ color: '#065F46' }}>
          <Mic size={13} /> Conseils pour l'entretien vocal
        </p>
        <ul className="text-xs space-y-1" style={{ color: '#065F46' }}>
          <li>• Parlez clairement et à un rythme normal</li>
          <li>• Attendez que l'assistant ait fini de parler</li>
          <li>• Prenez le temps de réfléchir avant de répondre</li>
        </ul>
      </div>
      <button
        onClick={onContinue}
        className="flex items-center gap-2 px-6 py-3 rounded-[10px] text-sm font-medium text-white transition-opacity hover:opacity-90"
        style={{ backgroundColor: '#1B5E4B' }}
      >
        <Mic size={16} />
        Passer à l'entretien vocal
      </button>
    </div>
  )
}

// ---- Step: Done ----
function DoneStep({ name }: { name: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 min-h-screen text-center">
      <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ backgroundColor: '#E8F5EC' }}>
        <span className="text-3xl">🎉</span>
      </div>
      <h2 className="text-xl mb-2" style={{ color: '#2B3A4E' }}>Merci {name} !</h2>
      <p className="text-sm mb-6 font-medium" style={{ color: '#1B5E4B' }}>Votre candidature est complète</p>
      <p className="text-sm leading-relaxed mb-8" style={{ color: '#6B7280', maxWidth: 320 }}>
        Nous reviendrons vers vous rapidement. Vous recevrez une réponse par email dans les prochains jours.
      </p>
      <div className="flex flex-col gap-2 items-start max-w-xs w-full">
        {[
          { label: 'Questions écrites', done: true },
          { label: 'Entretien vocal', done: true },
        ].map(step => (
          <div key={step.label} className="flex items-center gap-2">
            <CheckCircle size={18} color="#10B981" />
            <span className="text-sm" style={{ color: '#2B3A4E' }}>{step.label}</span>
          </div>
        ))}
      </div>
      <p className="text-xs mt-8" style={{ color: '#9CA3AF' }}>Vous pouvez fermer cette page.</p>
    </div>
  )
}

// ---- Main Component ----
export function CandidateFlow() {
  const { configId } = useParams<{ configId: string }>()
  const [step, setStep] = useState<Step>('welcome')
  const [interviewId, setInterviewId] = useState<string>('')
  const [firstMessage, setFirstMessage] = useState<string>('')
  const [signedUrl, setSignedUrl] = useState<string>('')
  const [candidateInfo, setCandidateInfo] = useState<CandidateInfo | null>(null)
  const [startError, setStartError] = useState<string>('')

  async function handleStart(info: CandidateInfo) {
    setCandidateInfo(info)
    setStartError('')
    try {
      const res = await startInterview({
        config_id: configId!,
        full_name: `${info.firstName} ${info.lastName}`,
        email: info.email,
      })
      setInterviewId(res.interview_id)
      setFirstMessage(res.first_message ?? res.config.welcome_message ?? 'Bonjour ! Commençons votre entretien.')
      setStep('chat')
    } catch {
      setStartError('Impossible de démarrer la session. Vérifiez votre connexion et réessayez.')
    }
  }

  async function handleTransitionToVoice() {
    try {
      const urlRes = await getVoiceSignedUrl(interviewId)
      setSignedUrl(urlRes.signed_url)
    } catch {
      // Non-fatal: VoiceInterview will fall back to agentId from env
    }
    setStep('voice')
  }

  function handleScreeningComplete(passed: boolean) {
    if (passed) {
      setStep('transition')
    } else {
      setStep('rejected')
    }
  }

  const name = candidateInfo?.firstName ?? ''

  if (step === 'welcome') {
    return (
      <>
        <WelcomeStep onStart={handleStart} />
        {startError && (
          <div className="fixed bottom-4 left-0 right-0 flex justify-center px-4">
            <div
              className="px-4 py-2 rounded-[10px] text-sm"
              style={{ backgroundColor: '#FEE2E2', color: '#991B1B' }}
            >
              {startError}
            </div>
          </div>
        )}
      </>
    )
  }

  if (step === 'chat') {
    return (
      <div className="flex flex-col h-screen" style={{ backgroundColor: '#fff' }}>
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ backgroundColor: '#fff', borderBottom: '0.5px solid #D1FAE5' }}
        >
          <DartyLogo />
          <span className="text-xs font-medium" style={{ color: '#1B5E4B' }}>
            Questions écrites
          </span>
        </div>
        <div className="flex-1 overflow-hidden">
          <ChatInterview
            interviewId={interviewId}
            firstMessage={firstMessage}
            totalQuestions={5}
            onComplete={handleScreeningComplete}
          />
        </div>
      </div>
    )
  }

  if (step === 'rejected') {
    return <TransitionStep passed={false} name={name} onContinue={() => {}} />
  }

  if (step === 'transition') {
    return <TransitionStep passed={true} name={name} onContinue={handleTransitionToVoice} />
  }

  if (step === 'voice') {
    return (
      <div className="flex flex-col min-h-screen" style={{ backgroundColor: '#F5F7F6' }}>
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ backgroundColor: '#fff', borderBottom: '0.5px solid #D1FAE5' }}
        >
          <DartyLogo />
          <span className="text-xs font-medium" style={{ color: '#1B5E4B' }}>
            Entretien vocal
          </span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-sm">
            <VoiceInterview
              interviewId={interviewId}
              candidateName={name}
              signedUrl={signedUrl || undefined}
              agentId={!signedUrl ? import.meta.env.VITE_ELEVENLABS_AGENT_ID : undefined}
              onComplete={() => setStep('done')}
            />
          </div>
        </div>
      </div>
    )
  }

  return <DoneStep name={name} />
}
