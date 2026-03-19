import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { User, ArrowRight, Loader2 } from 'lucide-react'
import { useCandidateAuth } from '../contexts/CandidateAuth'

const DEMO_CONFIG_ID = import.meta.env.VITE_DEMO_CONFIG_ID || 'demo'

export function CandidateLogin() {
  const { login } = useCandidateAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setLoading(true)
    setError('')
    try {
      await login(email.trim())
      navigate('/espace-candidat/dashboard')
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status
      if (status === 404) {
        setError("Aucune candidature trouvée avec cet email. Avez-vous postulé avec une autre adresse ?")
      } else {
        setError("Une erreur est survenue. Veuillez réessayer.")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4"
      style={{ backgroundColor: '#F5F7F6' }}
    >
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-10">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
            style={{ backgroundColor: '#1B5E4B' }}
          >
            HV
          </div>
          <span className="text-xl font-semibold" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
            HireVoice
          </span>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl p-8 shadow-sm" style={{ border: '0.5px solid #D1FAE5' }}>
          {/* Icon */}
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-5"
            style={{ backgroundColor: '#E8F5EC' }}
          >
            <User size={26} color="#1B5E4B" />
          </div>

          <h1
            className="text-2xl text-center mb-1"
            style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          >
            Suivez votre candidature
          </h1>
          <p className="text-sm text-center mb-6" style={{ color: '#6B7280' }}>
            Entrez l'email utilisé lors de votre candidature
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: '#2B3A4E' }}>
                Adresse email
              </label>
              <input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError('') }}
                placeholder="jean.dupont@email.com"
                className="w-full px-3 py-2.5 text-sm outline-none transition-colors"
                style={{
                  borderRadius: 10,
                  border: '1px solid #D1FAE5',
                  backgroundColor: '#fff',
                  color: '#2B3A4E',
                }}
                onFocus={e => { e.target.style.borderColor = '#1B5E4B' }}
                onBlur={e => { e.target.style.borderColor = '#D1FAE5' }}
                required
              />
            </div>

            {error && (
              <p className="text-xs leading-relaxed" style={{ color: '#D97706' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !email.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-[10px] text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: '#1B5E4B' }}
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              Accéder à mon espace
              {!loading && <ArrowRight size={16} />}
            </button>
          </form>
        </div>

        <p className="text-center text-sm mt-6" style={{ color: '#9CA3AF' }}>
          Pas encore postulé ?{' '}
          <a
            href={`/interview/${DEMO_CONFIG_ID}`}
            className="font-medium hover:underline"
            style={{ color: '#1B5E4B' }}
          >
            Postuler maintenant →
          </a>
        </p>
      </div>
    </div>
  )
}
