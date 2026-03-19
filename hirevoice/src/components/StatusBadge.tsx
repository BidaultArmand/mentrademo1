interface StatusBadgeProps {
  status: string
  className?: string
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string }> = {
  pending:   { label: 'En attente',  bg: '#F3F4F6', text: '#6B7280' },
  screening: { label: 'Screening',   bg: '#DBEAFE', text: '#1E40AF' },
  voice:     { label: 'Vocal',       bg: '#FEF3C7', text: '#92400E' },
  completed: { label: 'Complété',    bg: '#D1FAE5', text: '#065F46' },
  rejected:  { label: 'Refusé',      bg: '#FEE2E2', text: '#991B1B' },
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${className}`}
      style={{ backgroundColor: cfg.bg, color: cfg.text }}
    >
      {cfg.label}
    </span>
  )
}
