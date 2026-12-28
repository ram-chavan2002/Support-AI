import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { StatusBadge, PriorityBadge } from '../components/Badges'

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm'

function Kpi({ label, value }) {
  return (
    <div className={`${card} p-5`}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
    </div>
  )
}

function List({ title, items, empty }) {
  return (
    <div className={card}>
      <h2 className="border-b border-slate-200 p-4 font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-400">{empty}</p>
      ) : (
        <ul>
          {items.map((t) => (
            <li key={t.id} className="flex items-center gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0">
              <span className="text-sm text-slate-400">#{t.id}</span>
              <Link to={`/tickets/${t.id}`} className="flex-1 truncate text-sm font-medium hover:text-brand-600">
                {t.title}
              </Link>
              <PriorityBadge value={t.priority} />
              <StatusBadge value={t.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function AgentDashboard() {
  const { user } = useAuth()
  const [unassigned, setUnassigned] = useState({ items: [], total: 0 })
  const [mine, setMine] = useState({ items: [], total: 0 })
  const [resolved, setResolved] = useState(0)
  const [open, setOpen] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api.get('/tickets', { params: { unassigned: true, status: 'open', size: 5 } }),
      api.get('/tickets', { params: { assigned_to_me: true, status: 'in_progress', size: 5 } }),
      api.get('/tickets', { params: { assigned_to_me: true, status: 'resolved', size: 1 } }),
      api.get('/tickets', { params: { status: 'open', size: 1 } }),
    ])
      .then(([u, m, r, o]) => {
        setUnassigned(u.data)
        setMine(m.data)
        setResolved(r.data.total)
        setOpen(o.data.total)
      })
      .catch(() => setError('Could not load data'))
  }, [])

  if (error) return <p className="text-red-600">{error}</p>

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Welcome, {user.full_name}</h1>
        <p className="text-sm text-slate-500">Overview of your work</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="My In Progress" value={mine.total} />
        <Kpi label="Unassigned Open" value={unassigned.total} />
        <Kpi label="Resolved by me" value={resolved} />
        <Kpi label="Total Open" value={open} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <List title="New tickets (to accept)" items={unassigned.items} empty="All tickets are assigned" />
        <List title="My active tickets" items={mine.items} empty="No active tickets right now" />
      </div>

      <Link to="/tickets" className="inline-block rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">
        View all tickets
      </Link>
    </div>
  )
}