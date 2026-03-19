import { useNavigate } from 'react-router-dom'
import { ArrowRight, BarChart2, ClipboardList } from 'lucide-react'

export function Landing() {
  const navigate = useNavigate()

  // Demo config ID — à remplacer par la valeur réelle
  const DEMO_CONFIG_ID = import.meta.env.VITE_DEMO_CONFIG_ID || 'demo'

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ backgroundColor: '#F5F7F6' }}>
      <div className="w-full max-w-sm text-center space-y-8">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
            style={{ backgroundColor: '#1B5E4B' }}
          >
            HV
          </div>
          <span
            className="text-xl font-semibold"
            style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          >
            HireVoice
          </span>
        </div>

        <div>
          <h1
            className="text-3xl mb-2"
            style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          >
            Recrutement intelligent
          </h1>
          <p className="text-sm" style={{ color: '#6B7280' }}>
            Screening automatisé — rapide, juste, humain.
          </p>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => navigate(`/interview/${DEMO_CONFIG_ID}`)}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-[10px] text-sm font-medium text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: '#1B5E4B' }}
          >
            Je suis candidat
            <ArrowRight size={16} />
          </button>
          <button
            onClick={() => navigate('/dashboard')}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-[10px] text-sm font-medium transition-opacity hover:opacity-90"
            style={{ backgroundColor: '#E8F5EC', color: '#1B5E4B', border: '0.5px solid #D1FAE5' }}
          >
            <BarChart2 size={16} />
            Espace recruteur
          </button>
          <button
            onClick={() => navigate('/espace-candidat')}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-[10px] text-sm font-medium transition-opacity hover:opacity-90"
            style={{ backgroundColor: '#fff', color: '#2B3A4E', border: '0.5px solid #E5E7EB' }}
          >
            <ClipboardList size={16} />
            Suivre ma candidature
          </button>
        </div>
      </div>
    </div>
  )
}
