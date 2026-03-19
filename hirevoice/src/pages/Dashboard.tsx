import { useState, useEffect } from 'react'
import { Search, RefreshCw, Users, Clock, CheckCircle, XCircle } from 'lucide-react'
import { ScoreBoard } from '../components/ScoreBoard'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { getDashboard, type DashboardData } from '../lib/api'

const STATUS_TABS = [
  { key: 'all', label: 'Tous' },
  { key: 'pending', label: 'En attente' },
  { key: 'screening', label: 'Screening' },
  { key: 'voice', label: 'Vocal' },
  { key: 'completed', label: 'Complétés' },
  { key: 'rejected', label: 'Refusés' },
]

function StatCard({
  icon,
  value,
  label,
  accent,
}: {
  icon: React.ReactNode
  value: number
  label: string
  accent?: string
}) {
  return (
    <div
      className="rounded-[12px] p-4 flex items-center gap-3"
      style={{ backgroundColor: '#fff', border: '0.5px solid #D1FAE5' }}
    >
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: accent ?? '#E8F5EC', color: '#1B5E4B' }}
      >
        {icon}
      </div>
      <div>
        <div className="text-2xl font-bold" style={{ color: '#2B3A4E', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
          {value}
        </div>
        <div className="text-xs" style={{ color: '#6B7280' }}>{label}</div>
      </div>
    </div>
  )
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  async function fetchData() {
    setLoading(true)
    setError(null)
    try {
      const result = await getDashboard()
      setData(result)
    } catch {
      setError('Impossible de charger les données. Vérifiez votre connexion.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F5F7F6' }}>
      {/* Header */}
      <header style={{ backgroundColor: '#1B5E4B' }}>
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white text-sm font-bold"
              style={{ backgroundColor: '#D97706' }}
            >
              D
            </div>
            <div>
              <div className="text-white font-semibold text-sm" style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
                Darty — Espace Recrutement
              </div>
              {data && (
                <div className="text-xs" style={{ color: '#D1FAE5' }}>
                  {data.config.job_title}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={fetchData}
            className="p-2 rounded-full hover:bg-white/10 transition-colors"
            title="Actualiser"
          >
            <RefreshCw size={18} color="#D1FAE5" />
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Stats */}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard icon={<Users size={18} />} value={data.stats.total} label="Total candidats" />
            <StatCard
              icon={<Clock size={18} />}
              value={data.stats.screening + data.stats.voice + data.stats.pending}
              label="En cours"
              accent="#DBEAFE"
            />
            <StatCard
              icon={<CheckCircle size={18} />}
              value={data.stats.completed}
              label="Complétés"
              accent="#D1FAE5"
            />
            <StatCard
              icon={<XCircle size={18} />}
              value={data.stats.rejected}
              label="Refusés"
              accent="#FEE2E2"
            />
          </div>
        )}

        {/* Filters */}
        <div
          className="rounded-[12px] p-4 space-y-3"
          style={{ backgroundColor: '#fff', border: '0.5px solid #D1FAE5' }}
        >
          {/* Status tabs */}
          <div className="flex gap-2 flex-wrap">
            {STATUS_TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className="px-3 py-1 rounded-full text-xs font-medium transition-colors"
                style={{
                  backgroundColor: statusFilter === tab.key ? '#1B5E4B' : '#F3F4F6',
                  color: statusFilter === tab.key ? '#fff' : '#6B7280',
                }}
              >
                {tab.label}
                {data && tab.key !== 'all' && (
                  <span className="ml-1.5 opacity-70">
                    {data.stats[tab.key as keyof typeof data.stats] ?? 0}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Search */}
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-[10px]"
            style={{ border: '1px solid #D1FAE5', backgroundColor: '#F5F7F6' }}
          >
            <Search size={16} style={{ color: '#9CA3AF', flexShrink: 0 }} />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Rechercher par nom ou email…"
              className="flex-1 text-sm outline-none bg-transparent"
              style={{ color: '#2B3A4E' }}
            />
          </div>
        </div>

        {/* Content */}
        {loading && (
          <div className="flex justify-center py-16">
            <LoadingSpinner size="lg" />
          </div>
        )}

        {error && (
          <div
            className="rounded-[12px] p-4 text-sm text-center"
            style={{ backgroundColor: '#FEE2E2', color: '#991B1B' }}
          >
            {error}
            <button onClick={fetchData} className="ml-3 underline">Réessayer</button>
          </div>
        )}

        {data && !loading && (
          <ScoreBoard
            interviews={data.interviews}
            searchQuery={searchQuery}
            statusFilter={statusFilter}
          />
        )}
      </main>
    </div>
  )
}
