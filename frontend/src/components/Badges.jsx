const STATUS = {
  open: ['Open', 'bg-green-50 text-green-700'],
  in_progress: ['In Progress', 'bg-amber-50 text-amber-700'],
  resolved: ['Resolved', 'bg-blue-50 text-blue-700'],
  closed: ['Closed', 'bg-slate-100 text-slate-600'],
}

const PRIORITY = {
  urgent: ['Urgent', 'bg-red-50 text-red-700'],
  high: ['High', 'bg-orange-50 text-orange-700'],
  medium: ['Medium', 'bg-yellow-50 text-yellow-700'],
  low: ['Low', 'bg-emerald-50 text-emerald-700'],
}

function Badge({ map, value }) {
  const [label, color] = map[value] || [value, 'bg-slate-100 text-slate-600']
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${color}`}>{label}</span>
}

export const StatusBadge = ({ value }) => <Badge map={STATUS} value={value} />
export const PriorityBadge = ({ value }) => <Badge map={PRIORITY} value={value} />