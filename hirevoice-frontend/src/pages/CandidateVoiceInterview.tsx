import { useState, useCallback, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Mic, CheckSquare, Square, Loader2, ArrowRight, Check, AlertTriangle } from 'lucide-react'
import { useConversation } from '@elevenlabs/react'
import { useCandidateAuth } from '../contexts/CandidateAuth'
import { getVoiceSession, completeVoiceInterview } from '../lib/api'

type Screen = 'prep' | 'interview' | 'done' | 'error'

// ── Prep screen ───────────────────────────────────────────────────────────────

function PrepScreen({ onReady }: { onReady: () => void }) {
  const [micChecked, setMicChecked] = useState<boolean | null>(null)
  const [checkingMic, setCheckingMic] = useState(false)

  const checks = [
    'Vous êtes dans un endroit calme',
    'Votre micro fonctionne',
    'Vous avez 5 minutes devant vous',
  ]

  async function testMic() {
    setCheckingMic(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach(t => t.stop())
      setMicChecked(true)
    } catch {
      setMicChecked(false)
    } finally {
      setCheckingMic(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ backgroundColor: '#F5F7F6' }}>
      <div className="w-full max-w-sm">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ backgroundColor: '#E8F5EC' }}
        >
          <Mic size={28} color="#1B5E4B" />
        </div>

        <h1
          className="text-2xl text-center mb-2"
          style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          Préparez-vous pour votre entretien vocal
        </h1>
        <p className="text-sm text-center mb-8" style={{ color: '#6B7280' }}>
          Quelques étapes avant de commencer
        </p>

        <div
          className="bg-white rounded-2xl p-6 mb-5 shadow-sm"
          style={{ border: '0.5px solid #E5E7EB' }}
        >
          <ul className="space-y-3">
            {checks.map((label, i) => (
              <li key={i} className="flex items-center gap-3">
                {i === 1 && micChecked === true ? (
                  <CheckSquare size={20} color="#1B5E4B" />
                ) : i === 1 && micChecked === false ? (
                  <AlertTriangle size={20} color="#D97706" />
                ) : (
                  <Square size={20} style={{ color: '#D1D5DB' }} />
                )}
                <span className="text-sm" style={{ color: '#2B3A4E' }}>{label}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Mic test */}
        <button
          onClick={testMic}
          disabled={checkingMic}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-[10px] text-sm font-medium mb-3 transition-opacity hover:opacity-80"
          style={{
            backgroundColor: micChecked === true ? '#D1FAE5' : '#E8F5EC',
            color: micChecked === true ? '#065F46' : '#1B5E4B',
            border: '0.5px solid #D1FAE5',
          }}
        >
          {checkingMic ? <Loader2 size={16} className="animate-spin" /> : null}
          {micChecked === true ? <><Check size={16} /> Micro vérifié ✓</> :
           micChecked === false ? 'Accès refusé — réessayer' :
           'Vérifier mon micro'}
        </button>

        {micChecked === false && (
          <p className="text-xs text-center mb-3" style={{ color: '#D97706' }}>
            Accès au microphone refusé. Autorisez l'accès dans les paramètres de votre navigateur.
          </p>
        )}

        <button
          onClick={onReady}
          disabled={micChecked !== true}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-[10px] text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          style={{ backgroundColor: '#D97706' }}
        >
          Je suis prêt, commencer <ArrowRight size={16} />
        </button>
      </div>
    </div>
  )
}

// ── Interview screen ──────────────────────────────────────────────────────────

function InterviewScreen({
  isSpeaking,
  elapsedSeconds,
  onEnd,
}: {
  isSpeaking: boolean
  elapsedSeconds: number
  onEnd: () => void
}) {
  const minutes = Math.floor(elapsedSeconds / 60)
  const seconds = elapsedSeconds % 60
  const timeStr = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ backgroundColor: '#F5F7F6' }}>
      <div className="text-center">
        {/* Pulse orb */}
        <div className="relative mx-auto mb-8" style={{ width: 100, height: 100 }}>
          {isSpeaking && (
            <div
              className="absolute inset-0 rounded-full animate-ping opacity-30"
              style={{ backgroundColor: '#1B5E4B' }}
            />
          )}
          <div
            className="absolute inset-0 rounded-full flex items-center justify-center"
            style={{ backgroundColor: isSpeaking ? '#1B5E4B' : '#E8F5EC' }}
          >
            <Mic size={36} color={isSpeaking ? '#fff' : '#1B5E4B'} />
          </div>
        </div>

        <p className="text-lg font-medium mb-2" style={{ color: '#2B3A4E' }}>
          {isSpeaking ? 'Le recruteur parle…' : 'À vous de parler'}
        </p>
        <p className="text-3xl font-mono mb-10" style={{ color: '#6B7280' }}>{timeStr}</p>

        <button
          onClick={onEnd}
          className="text-sm hover:opacity-70 transition-opacity px-4 py-2 rounded-[8px]"
          style={{ color: '#9CA3AF', border: '0.5px solid #E5E7EB' }}
        >
          Terminer
        </button>
      </div>
    </div>
  )
}

// ── Done screen ───────────────────────────────────────────────────────────────

function DoneScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center" style={{ backgroundColor: '#F5F7F6' }}>
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
        style={{ backgroundColor: '#E8F5EC' }}
      >
        <span className="text-3xl">🎉</span>
      </div>
      <h1
        className="text-2xl mb-3"
        style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
      >
        Merci ! Votre entretien est terminé.
      </h1>
      <p className="text-sm leading-relaxed mb-2 max-w-xs" style={{ color: '#6B7280' }}>
        Nos recruteurs analysent vos réponses.
      </p>
      <p className="text-sm leading-relaxed mb-8 max-w-xs" style={{ color: '#6B7280' }}>
        Vous serez recontacté sous 48h.
      </p>
      <button
        onClick={onBack}
        className="flex items-center gap-2 px-6 py-3 rounded-[10px] text-sm font-medium text-white hover:opacity-90 transition-opacity"
        style={{ backgroundColor: '#1B5E4B' }}
      >
        Retour à mon espace <ArrowRight size={15} />
      </button>
    </div>
  )
}

// ── Error screen ──────────────────────────────────────────────────────────────

function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center" style={{ backgroundColor: '#F5F7F6' }}>
      <div
        className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-5"
        style={{ backgroundColor: '#FEE2E2' }}
      >
        <AlertTriangle size={24} color="#EF4444" />
      </div>
      <h2 className="text-xl mb-3" style={{ color: '#2B3A4E' }}>Une erreur est survenue</h2>
      <p className="text-sm mb-6 max-w-xs" style={{ color: '#6B7280' }}>{message}</p>
      <button
        onClick={onRetry}
        className="px-6 py-3 rounded-[10px] text-sm font-medium text-white hover:opacity-90"
        style={{ backgroundColor: '#1B5E4B' }}
      >
        Réessayer
      </button>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

export function CandidateVoiceInterview() {
  const { id } = useParams<{ id: string }>()
  const { token } = useCandidateAuth()
  const navigate = useNavigate()

  const [screen, setScreen] = useState<Screen>('prep')
  const [errorMessage, setErrorMessage] = useState('')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const conversationIdRef = useRef('')
  const screenRef = useRef<Screen>('prep')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const updateScreen = useCallback((s: Screen) => {
    screenRef.current = s
    setScreen(s)
  }, [])

  const startTimer = useCallback(() => {
    setElapsedSeconds(0)
    timerRef.current = setInterval(() => setElapsedSeconds(s => s + 1), 1000)
  }, [])

  const stopTimer = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
  }, [])

  useEffect(() => () => stopTimer(), [stopTimer])

  const conversation = useConversation({
    onConnect: () => { updateScreen('interview'); startTimer() },
    onDisconnect: () => {
      stopTimer()
      if (screenRef.current !== 'error') updateScreen('done')
    },
    onError: (err: string | Error) => {
      stopTimer()
      const msg = typeof err === 'string' ? err : err.message
      setErrorMessage(msg.toLowerCase().includes('permission')
        ? 'Accès au microphone refusé. Veuillez réessayer.'
        : 'La connexion a été interrompue. Veuillez réessayer.')
      updateScreen('error')
    },
  })

  // Fetch signed URL + start session when candidate is ready
  async function handleReady() {
    if (!token || !id) return
    try {
      const { signed_url } = await getVoiceSession(token, id)
      const conversationId = await conversation.startSession({
        signedUrl: signed_url,
      } as Parameters<typeof conversation.startSession>[0])
      if (conversationId && typeof conversationId === 'string') {
        conversationIdRef.current = conversationId
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur de connexion'
      setErrorMessage(`Impossible de démarrer la session : ${msg}`)
      setScreen('error')
    }
  }

  async function handleEnd() {
    try { await conversation.endSession() } catch { /* onDisconnect handles cleanup */ }
  }

  // When done, call voice-complete
  useEffect(() => {
    if (screen === 'done' && conversationIdRef.current && token && id) {
      completeVoiceInterview(token, id, conversationIdRef.current).catch(() => {
        // Non-fatal — backend may handle timeout separately
      })
    }
  }, [screen, token, id])

  if (screen === 'prep') return <PrepScreen onReady={handleReady} />

  if (screen === 'interview') {
    return (
      <InterviewScreen
        isSpeaking={conversation.isSpeaking}
        elapsedSeconds={elapsedSeconds}
        onEnd={handleEnd}
      />
    )
  }

  if (screen === 'done') {
    return <DoneScreen onBack={() => navigate('/espace-candidat/dashboard')} />
  }

  if (screen === 'error') {
    return <ErrorScreen message={errorMessage} onRetry={() => setScreen('prep')} />
  }

  return null
}
