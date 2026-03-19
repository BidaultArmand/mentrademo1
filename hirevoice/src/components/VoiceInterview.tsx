import { useState, useEffect, useRef } from 'react'
import { PhoneOff, Wifi, WifiOff } from 'lucide-react'
import { useConversation } from '@elevenlabs/react'
import { voiceComplete } from '../lib/api'
import { AudioPermission } from './AudioPermission'

const AGENT_ID = import.meta.env.VITE_ELEVENLABS_AGENT_ID as string
const MAX_DURATION_S = 5 * 60 // 5 minutes

interface VoiceInterviewProps {
  interviewId: string
  candidateName: string
  onComplete: () => void
}

type Screen = 'permission' | 'ready' | 'connecting' | 'active' | 'error' | 'ending'

export function VoiceInterview({ interviewId, candidateName, onComplete }: VoiceInterviewProps) {
  const [screen, setScreen] = useState<Screen>('permission')
  const [errorMsg, setErrorMsg] = useState('')
  const [duration, setDuration] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const completeCalled = useRef(false)

  // ---- helpers ----

  function startTimer() {
    timerRef.current = setInterval(() => {
      setDuration(d => {
        if (d + 1 >= MAX_DURATION_S) {
          handleEnd()
          return d
        }
        return d + 1
      })
    }, 1000)
  }

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  async function notifyBackend() {
    try {
      await voiceComplete(interviewId)
    } catch {
      // best-effort — ne pas bloquer le flow candidat
    }
  }

  function triggerComplete() {
    if (completeCalled.current) return
    completeCalled.current = true
    stopTimer()
    setScreen('ending')
    notifyBackend().finally(onComplete)
  }

  // ---- ElevenLabs hook ----

  const conversation = useConversation({
    onConnect: () => {
      setScreen('active')
      startTimer()
    },
    onDisconnect: () => {
      triggerComplete()
    },
    onError: (err) => {
      stopTimer()
      const msg = typeof err === 'string' ? err : (err as Error)?.message ?? 'Erreur de connexion.'
      setErrorMsg(msg)
      setScreen('error')
    },
  })

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopTimer()
      if (conversation.status === 'connected') {
        conversation.endSession().catch(() => null)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- actions ----

  async function handleStart() {
    setScreen('connecting')
    setErrorMsg('')
    try {
      await conversation.startSession({
        agentId: AGENT_ID,
        connectionType: 'webrtc',
        overrides: {
          agent: {
            prompt: {
              prompt: `Le candidat s'appelle ${candidateName}. Interview ID: ${interviewId}. Adapte l'entretien en utilisant son prénom.`,
            },
          },
        },
      })
    } catch {
      setErrorMsg('Impossible de démarrer l\'entretien vocal. Vérifiez votre connexion et réessayez.')
      setScreen('error')
    }
  }

  async function handleEnd() {
    stopTimer()
    try {
      await conversation.endSession()
    } catch {
      triggerComplete()
    }
  }

  // ---- timer display ----
  const mm = String(Math.floor(duration / 60)).padStart(2, '0')
  const ss = String(duration % 60).padStart(2, '0')

  const isAgentSpeaking = conversation.status === 'connected' && conversation.isSpeaking

  // ---- screens ----

  if (screen === 'permission') {
    return <AudioPermission onGranted={() => setScreen('ready')} />
  }

  if (screen === 'ready') {
    return (
      <div className="flex flex-col items-center gap-6 px-6 py-10 text-center">
        {/* Illustration */}
        <div
          className="w-24 h-24 rounded-full flex items-center justify-center"
          style={{ backgroundColor: '#E8F5EC', border: '2px solid #D1FAE5' }}
        >
          <span className="text-4xl">🎙️</span>
        </div>

        <div>
          <p
            className="text-lg font-semibold mb-2"
            style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          >
            Prêt pour l'entretien ?
          </p>
          <p className="text-sm leading-relaxed" style={{ color: '#6B7280', maxWidth: 300 }}>
            Vous allez parler avec un recruteur. L'entretien dure environ 3 à 5 minutes. Parlez clairement et attendez que le recruteur ait fini avant de répondre.
          </p>
        </div>

        <div
          className="rounded-[12px] p-4 text-left w-full max-w-xs"
          style={{ backgroundColor: '#E8F5EC', border: '0.5px solid #D1FAE5' }}
        >
          <ul className="text-xs space-y-1.5" style={{ color: '#065F46' }}>
            <li>✓ Trouvez un endroit calme</li>
            <li>✓ Portez des écouteurs si possible</li>
            <li>✓ Parlez naturellement, prenez votre temps</li>
          </ul>
        </div>

        <button
          onClick={handleStart}
          className="flex items-center gap-2 px-8 py-3.5 rounded-[12px] text-sm font-medium text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: '#1B5E4B' }}
        >
          Démarrer l'entretien vocal
        </button>
      </div>
    )
  }

  if (screen === 'connecting') {
    return (
      <div className="flex flex-col items-center gap-6 px-6 py-16 text-center">
        <div className="relative w-24 h-24 flex items-center justify-center">
          <div
            className="absolute w-24 h-24 rounded-full animate-pulse-ring"
            style={{ border: '2px solid #6EE7B7' }}
          />
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center"
            style={{ backgroundColor: '#E8F5EC' }}
          >
            <Wifi size={24} style={{ color: '#1B5E4B' }} />
          </div>
        </div>
        <p className="text-sm font-medium" style={{ color: '#065F46' }}>
          Connexion en cours…
        </p>
      </div>
    )
  }

  if (screen === 'error') {
    return (
      <div className="flex flex-col items-center gap-5 px-6 py-10 text-center">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center"
          style={{ backgroundColor: '#FEE2E2' }}
        >
          <WifiOff size={26} style={{ color: '#991B1B' }} />
        </div>
        <div>
          <p className="font-semibold mb-1" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
            Connexion interrompue
          </p>
          <p className="text-sm" style={{ color: '#6B7280', maxWidth: 280 }}>
            {errorMsg || 'Une erreur est survenue. Veuillez réessayer.'}
          </p>
        </div>
        <button
          onClick={() => setScreen('ready')}
          className="px-6 py-3 rounded-[12px] text-sm font-medium text-white"
          style={{ backgroundColor: '#1B5E4B' }}
        >
          Réessayer
        </button>
      </div>
    )
  }

  if (screen === 'ending') {
    return (
      <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center"
          style={{ backgroundColor: '#D1FAE5' }}
        >
          <span className="text-2xl">✓</span>
        </div>
        <p className="font-semibold" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
          Entretien terminé
        </p>
        <p className="text-sm" style={{ color: '#6B7280' }}>Enregistrement en cours…</p>
      </div>
    )
  }

  // ---- Active conversation screen ----
  return (
    <div
      className="flex flex-col items-center justify-between px-6 py-8 min-h-[420px]"
      style={{ backgroundColor: '#F5F7F6' }}
    >
      {/* Timer */}
      <p
        className="text-2xl tabular-nums"
        style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 500 }}
      >
        {mm}:{ss}
      </p>

      {/* Central pulse visualizer */}
      <div className="flex-1 flex items-center justify-center py-8">
        <div className="relative flex items-center justify-center">
          {/* Outer ring — visible when agent speaks */}
          <div
            className={`absolute rounded-full transition-all duration-300 ${isAgentSpeaking ? 'animate-pulse-ring' : 'opacity-0'}`}
            style={{
              width: 160,
              height: 160,
              border: '2px solid #6EE7B7',
            }}
          />
          {/* Middle ring */}
          <div
            className={`absolute rounded-full transition-all duration-500 ${isAgentSpeaking ? 'animate-pulse-ring' : 'opacity-0'}`}
            style={{
              width: 128,
              height: 128,
              border: '1.5px solid #6EE7B7',
              animationDelay: '0.25s',
            }}
          />
          {/* Core circle */}
          <div
            className="relative flex items-center justify-center rounded-full transition-all duration-300"
            style={{
              width: 96,
              height: 96,
              backgroundColor: isAgentSpeaking ? '#1B5E4B' : '#E8F5EC',
              border: `2px solid ${isAgentSpeaking ? '#1B5E4B' : '#D1FAE5'}`,
            }}
          >
            {isAgentSpeaking ? (
              /* Waveform bars when agent speaks */
              <div className="flex items-center gap-1">
                {[0, 1, 2, 3, 4].map(i => (
                  <div
                    key={i}
                    className="w-1 rounded-full"
                    style={{
                      backgroundColor: '#fff',
                      height: [14, 22, 18, 24, 12][i],
                      animation: `typing-dot 0.8s ${i * 0.1}s infinite ease-in-out`,
                    }}
                  />
                ))}
              </div>
            ) : (
              /* Mic icon when candidate should speak */
              <div className="flex flex-col items-center gap-1">
                <span className="text-2xl">🎙</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Status label */}
      <p
        className="text-base font-medium mb-6"
        style={{ color: '#065F46', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
      >
        {isAgentSpeaking ? 'Le recruteur parle…' : 'À vous…'}
      </p>

      {/* End button — discrete, bottom */}
      <button
        onClick={handleEnd}
        className="flex items-center gap-2 px-5 py-2.5 rounded-[12px] text-sm font-medium transition-opacity hover:opacity-80"
        style={{
          border: '1px solid #D1FAE5',
          color: '#1B5E4B',
          backgroundColor: 'transparent',
        }}
      >
        <PhoneOff size={14} />
        Terminer l'entretien
      </button>
    </div>
  )
}
