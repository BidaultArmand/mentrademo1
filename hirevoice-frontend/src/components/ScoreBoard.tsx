import { useState } from 'react'
import { ChevronUp, ChevronDown, X, Trophy, MessageSquare, Mic, Loader2, CheckCircle, AlertCircle } from 'lucide-react'
import { StatusBadge } from './StatusBadge'
import { getInterviewReport, type InterviewReport } from '../lib/api'

interface Candidate {
  id: string
  status: string
  screening_score: number | null
  voice_score: number | null
  total_score: number | null
  created_at: string
  candidate: {
    first_name: string
    last_name: string
    email: string
  }
}

interface ScoreBoardProps {
  interviews: Candidate[]
  searchQuery: string
  statusFilter: string
}

type SortKey = 'total_score' | 'screening_score' | 'voice_score' | 'created_at'

export function ScoreBoard({ interviews, searchQuery, statusFilter }: ScoreBoardProps) {
  const [sortKey, setSortKey] = useState<SortKey>('total_score')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [selected, setSelected] = useState<Candidate | null>(null)
  const [report, setReport] = useState<InterviewReport | null>(null)
  const [reportLoading, setReportLoading] = useState(false)
  const [reportError, setReportError] = useState('')

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  function handleSelect(interview: Candidate) {
    setSelected(interview)
    setReport(null)
    setReportError('')
    setReportLoading(true)
    getInterviewReport(interview.id)
      .then(setReport)
      .catch(() => setReportError('Impossible de générer le rapport.'))
      .finally(() => setReportLoading(false))
  }

  const filtered = interviews
    .filter(i => {
      if (statusFilter && statusFilter !== 'all' && i.status !== statusFilter) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const fullName = `${i.candidate.first_name} ${i.candidate.last_name}`.toLowerCase()
        return fullName.includes(q) || i.candidate.email.toLowerCase().includes(q)
      }
      return true
    })
    .sort((a, b) => {
      const av = a[sortKey] ?? -1
      const bv = b[sortKey] ?? -1
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av)
      }
      return sortDir === 'asc' ? (av as number) - (bv as number) : (bv as number) - (av as number)
    })

  function SortIcon({ col }: { col: SortKey }) {
    if (sortKey !== col) return <ChevronUp size={14} className="opacity-20" />
    return sortDir === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
  }

  function ScoreCell({ value }: { value: number | null }) {
    if (value === null) return <span style={{ color: '#9CA3AF' }}>—</span>
    const color = value >= 70 ? '#065F46' : value >= 50 ? '#D97706' : '#991B1B'
    return <span style={{ color, fontWeight: 600 }}>{value}</span>
  }

  function ScoreBadge({ value }: { value: number }) {
    const color = value >= 70 ? '#065F46' : value >= 50 ? '#D97706' : '#991B1B'
    const bg = value >= 70 ? '#D1FAE5' : value >= 50 ? '#FEF3C7' : '#FEE2E2'
    return (
      <span
        className="inline-block text-sm font-bold px-2 py-0.5 rounded-full"
        style={{ color, backgroundColor: bg }}
      >
        {value}/100
      </span>
    )
  }

  return (
    <div className="relative">
      {/* Table */}
      <div className="overflow-x-auto rounded-[12px]" style={{ border: '0.5px solid #D1FAE5' }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ backgroundColor: '#E8F5EC', borderBottom: '0.5px solid #D1FAE5' }}>
              <th className="px-4 py-3 text-left font-semibold" style={{ color: '#065F46', width: 48 }}>#</th>
              <th className="px-4 py-3 text-left font-semibold" style={{ color: '#065F46' }}>Candidat</th>
              <th className="px-4 py-3 text-left hidden md:table-cell font-semibold" style={{ color: '#065F46' }}>Email</th>
              <th
                className="px-4 py-3 text-center font-semibold cursor-pointer select-none hidden md:table-cell"
                style={{ color: '#065F46' }}
                onClick={() => handleSort('screening_score')}
              >
                <span className="flex items-center gap-1 justify-center">
                  Chat <SortIcon col="screening_score" />
                </span>
              </th>
              <th
                className="px-4 py-3 text-center font-semibold cursor-pointer select-none hidden md:table-cell"
                style={{ color: '#065F46' }}
                onClick={() => handleSort('voice_score')}
              >
                <span className="flex items-center gap-1 justify-center">
                  Vocal <SortIcon col="voice_score" />
                </span>
              </th>
              <th
                className="px-4 py-3 text-center font-semibold cursor-pointer select-none"
                style={{ color: '#065F46' }}
                onClick={() => handleSort('total_score')}
              >
                <span className="flex items-center gap-1 justify-center">
                  Total <SortIcon col="total_score" />
                </span>
              </th>
              <th className="px-4 py-3 text-left font-semibold" style={{ color: '#065F46' }}>Statut</th>
              <th
                className="px-4 py-3 text-left font-semibold cursor-pointer select-none hidden lg:table-cell"
                style={{ color: '#065F46' }}
                onClick={() => handleSort('created_at')}
              >
                <span className="flex items-center gap-1">Date <SortIcon col="created_at" /></span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center py-12" style={{ color: '#9CA3AF' }}>
                  Aucun candidat trouvé
                </td>
              </tr>
            )}
            {filtered.map((interview, idx) => {
              const isTop = idx === 0 && interview.total_score !== null
              return (
                <tr
                  key={interview.id}
                  className="cursor-pointer transition-colors hover:bg-[#F5F7F6]"
                  style={{ borderBottom: '0.5px solid #D1FAE5' }}
                  onClick={() => handleSelect(interview)}
                >
                  <td className="px-4 py-3">
                    {isTop ? (
                      <Trophy size={16} style={{ color: '#D97706' }} />
                    ) : (
                      <span style={{ color: '#9CA3AF' }}>{idx + 1}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium" style={{ color: '#2B3A4E' }}>
                    {interview.candidate.first_name} {interview.candidate.last_name}
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell" style={{ color: '#6B7280' }}>
                    {interview.candidate.email}
                  </td>
                  <td className="px-4 py-3 text-center hidden md:table-cell">
                    <ScoreCell value={interview.screening_score} />
                  </td>
                  <td className="px-4 py-3 text-center hidden md:table-cell">
                    <ScoreCell value={interview.voice_score} />
                  </td>
                  <td className="px-4 py-3 text-center font-bold">
                    <ScoreCell value={interview.total_score} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={interview.status} />
                  </td>
                  <td className="px-4 py-3 text-xs hidden lg:table-cell" style={{ color: '#9CA3AF' }}>
                    {new Date(interview.created_at).toLocaleDateString('fr-FR')}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Detail panel */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex"
          style={{ backgroundColor: 'rgba(43,58,78,0.4)' }}
          onClick={() => setSelected(null)}
        >
          <div
            className="ml-auto h-full w-full max-w-lg overflow-y-auto"
            style={{ backgroundColor: '#fff' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Panel header */}
            <div
              className="sticky top-0 flex items-center justify-between px-6 py-4 z-10"
              style={{ backgroundColor: '#fff', borderBottom: '0.5px solid #D1FAE5' }}
            >
              <div>
                <h3 className="text-base font-semibold" style={{ color: '#2B3A4E' }}>
                  {selected.candidate.first_name} {selected.candidate.last_name}
                </h3>
                <p className="text-xs mt-0.5" style={{ color: '#9CA3AF' }}>{selected.candidate.email}</p>
              </div>
              <button onClick={() => setSelected(null)} className="p-1 rounded-full hover:bg-gray-100">
                <X size={20} style={{ color: '#6B7280' }} />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5">
              {/* Status + date */}
              <div className="flex items-center gap-2">
                <StatusBadge status={selected.status} />
                <span className="text-xs" style={{ color: '#9CA3AF' }}>
                  {new Date(selected.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                </span>
              </div>

              {/* Score grid */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Screening', value: selected.screening_score, icon: <MessageSquare size={16} /> },
                  { label: 'Vocal', value: selected.voice_score, icon: <Mic size={16} /> },
                  { label: 'Total', value: selected.total_score, icon: <Trophy size={16} /> },
                ].map(({ label, value, icon }) => (
                  <div key={label} className="rounded-[12px] p-3 text-center" style={{ backgroundColor: '#E8F5EC' }}>
                    <div className="flex justify-center mb-1" style={{ color: '#1B5E4B' }}>{icon}</div>
                    <div className="text-xl font-bold" style={{ color: '#065F46' }}>
                      {value !== null ? value : '—'}
                    </div>
                    <div className="text-xs" style={{ color: '#065F46' }}>{label}</div>
                  </div>
                ))}
              </div>

              {/* AI Report */}
              <div>
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-1.5" style={{ color: '#2B3A4E' }}>
                  Rapport IA
                </h4>

                {reportLoading && (
                  <div className="flex items-center gap-2 py-4" style={{ color: '#9CA3AF' }}>
                    <Loader2 size={16} className="animate-spin" />
                    <span className="text-sm">Génération du rapport…</span>
                  </div>
                )}

                {reportError && (
                  <p className="text-sm" style={{ color: '#EF4444' }}>{reportError}</p>
                )}

                {report && (
                  <div className="space-y-4">
                    {/* Decision summary */}
                    <div
                      className="rounded-[12px] p-4"
                      style={{
                        backgroundColor: report.status === 'rejected' ? '#FEF2F2' : report.status === 'completed' ? '#F0FDF4' : '#FFFBEB',
                        border: `0.5px solid ${report.status === 'rejected' ? '#FECACA' : report.status === 'completed' ? '#BBF7D0' : '#FDE68A'}`,
                      }}
                    >
                      <div className="flex items-start gap-2 mb-2">
                        {report.status === 'rejected'
                          ? <AlertCircle size={16} style={{ color: '#DC2626', flexShrink: 0, marginTop: 2 }} />
                          : <CheckCircle size={16} style={{ color: '#16A34A', flexShrink: 0, marginTop: 2 }} />
                        }
                        <p className="text-sm leading-relaxed" style={{ color: '#2B3A4E' }}>
                          {report.summary}
                        </p>
                      </div>
                      <p className="text-xs font-semibold mt-3" style={{ color: report.status === 'rejected' ? '#DC2626' : '#1B5E4B' }}>
                        → {report.recommendation}
                      </p>
                    </div>

                    {/* Screening breakdown */}
                    {report.screening_highlights.length > 0 && (
                      <div>
                        <h5 className="text-xs font-semibold uppercase tracking-wide mb-2 flex items-center gap-1.5" style={{ color: '#6B7280' }}>
                          <MessageSquare size={12} /> Screening écrit
                        </h5>
                        <div className="space-y-2">
                          {report.screening_highlights.map((h, i) => (
                            <div key={i} className="flex items-start justify-between gap-3 py-2" style={{ borderBottom: '0.5px solid #F3F4F6' }}>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium mb-0.5" style={{ color: '#2B3A4E' }}>{h.question}</p>
                                <p className="text-xs" style={{ color: '#6B7280' }}>{h.verdict}</p>
                              </div>
                              <ScoreBadge value={h.score} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Voice analysis */}
                    {report.voice_analysis && (
                      <div>
                        <h5 className="text-xs font-semibold uppercase tracking-wide mb-2 flex items-center gap-1.5" style={{ color: '#6B7280' }}>
                          <Mic size={12} /> Entretien vocal
                        </h5>
                        <div className="rounded-[12px] p-3 space-y-2" style={{ backgroundColor: '#F5F7F6' }}>
                          {report.voice_analysis.comment && (
                            <p className="text-sm" style={{ color: '#2B3A4E' }}>{report.voice_analysis.comment}</p>
                          )}
                          {report.voice_analysis.strengths.length > 0 && (
                            <div>
                              <p className="text-xs font-medium mb-1" style={{ color: '#065F46' }}>Points forts</p>
                              <ul className="space-y-0.5">
                                {report.voice_analysis.strengths.map((s, i) => (
                                  <li key={i} className="text-xs flex items-center gap-1.5" style={{ color: '#6B7280' }}>
                                    <span style={{ color: '#10B981' }}>✓</span> {s}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {report.voice_analysis.improvements.length > 0 && (
                            <div>
                              <p className="text-xs font-medium mb-1" style={{ color: '#D97706' }}>Axes d'amélioration</p>
                              <ul className="space-y-0.5">
                                {report.voice_analysis.improvements.map((s, i) => (
                                  <li key={i} className="text-xs flex items-center gap-1.5" style={{ color: '#6B7280' }}>
                                    <span style={{ color: '#F59E0B' }}>○</span> {s}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
