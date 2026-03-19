import { useState } from 'react'
import { Mic, AlertCircle, CheckCircle2 } from 'lucide-react'

type PermissionState = 'idle' | 'requesting' | 'granted' | 'denied'

interface AudioPermissionProps {
  onGranted: () => void
}

export function AudioPermission({ onGranted }: AudioPermissionProps) {
  const [state, setState] = useState<PermissionState>('idle')

  async function requestPermission() {
    setState('requesting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Libère immédiatement le micro — on le réouvre dans la session ElevenLabs
      stream.getTracks().forEach(t => t.stop())
      setState('granted')
      // Court délai pour que l'utilisateur voie la confirmation
      setTimeout(onGranted, 600)
    } catch {
      setState('denied')
    }
  }

  if (state === 'denied') {
    return (
      <div className="flex flex-col items-center gap-5 px-6 py-10 text-center">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center"
          style={{ backgroundColor: '#FEE2E2' }}
        >
          <AlertCircle size={28} style={{ color: '#991B1B' }} />
        </div>
        <div>
          <p className="font-semibold mb-1" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
            Accès au micro refusé
          </p>
          <p className="text-sm leading-relaxed" style={{ color: '#6B7280' }}>
            Pour passer l'entretien vocal, vous devez autoriser l'accès à votre microphone.
          </p>
        </div>
        <div
          className="rounded-[12px] p-4 text-left w-full max-w-xs"
          style={{ backgroundColor: '#FEF3C7', border: '0.5px solid #FDE68A' }}
        >
          <p className="text-xs font-semibold mb-2" style={{ color: '#92400E' }}>
            Comment activer le micro :
          </p>
          <ol className="text-xs space-y-1 list-decimal list-inside" style={{ color: '#92400E' }}>
            <li>Cliquez sur l'icône de verrou dans la barre d'adresse</li>
            <li>Trouvez "Microphone" et sélectionnez "Autoriser"</li>
            <li>Rechargez la page</li>
          </ol>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-3 rounded-[12px] text-sm font-medium text-white"
          style={{ backgroundColor: '#1B5E4B' }}
        >
          Recharger la page
        </button>
      </div>
    )
  }

  if (state === 'granted') {
    return (
      <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center"
          style={{ backgroundColor: '#D1FAE5' }}
        >
          <CheckCircle2 size={28} style={{ color: '#1B5E4B' }} />
        </div>
        <p className="font-semibold" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
          Micro autorisé !
        </p>
        <p className="text-sm" style={{ color: '#6B7280' }}>Démarrage de l'entretien…</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-6 px-6 py-10 text-center">
      {/* Mic icon */}
      <div
        className="w-20 h-20 rounded-full flex items-center justify-center"
        style={{ backgroundColor: '#E8F5EC', border: '2px solid #D1FAE5' }}
      >
        <Mic size={36} style={{ color: '#1B5E4B' }} />
      </div>

      <div>
        <p
          className="text-lg font-semibold mb-2"
          style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          Autoriser le microphone
        </p>
        <p className="text-sm leading-relaxed" style={{ color: '#6B7280', maxWidth: 280 }}>
          Pour l'entretien vocal, nous avons besoin d'accéder à votre microphone. Votre voix ne sera pas enregistrée sans votre accord.
        </p>
      </div>

      <button
        onClick={requestPermission}
        disabled={state === 'requesting'}
        className="flex items-center gap-2 px-8 py-3.5 rounded-[12px] text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        style={{ backgroundColor: '#1B5E4B' }}
      >
        {state === 'requesting' ? (
          <>
            <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Vérification…
          </>
        ) : (
          <>
            <Mic size={16} />
            Autoriser le micro
          </>
        )}
      </button>

      <p className="text-xs" style={{ color: '#9CA3AF' }}>
        Une fenêtre de permission s'affichera dans votre navigateur.
      </p>
    </div>
  )
}
