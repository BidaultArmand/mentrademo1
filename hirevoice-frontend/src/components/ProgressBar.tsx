interface ProgressBarProps {
  current: number
  total: number
  label?: string
}

export function ProgressBar({ current, total, label }: ProgressBarProps) {
  const pct = Math.round((current / total) * 100)
  return (
    <div className="w-full">
      {label && (
        <div className="flex justify-between mb-1">
          <span className="text-xs font-medium" style={{ color: '#065F46' }}>{label}</span>
          <span className="text-xs" style={{ color: '#6B7280' }}>{current}/{total}</span>
        </div>
      )}
      <div className="w-full rounded-full h-1.5" style={{ backgroundColor: '#D1FAE5' }}>
        <div
          className="h-1.5 rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, backgroundColor: '#1B5E4B' }}
        />
      </div>
    </div>
  )
}
