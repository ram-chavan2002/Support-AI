import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { StatusBadge, PriorityBadge } from '../components/Badges'
import { formatDate } from '../utils'

export default function Tickets() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    const params = {}
    if (q) params.q = q
    if (status) params.status = status
    api.get('/tickets', { params })
      .then((r) => { setItems(r.data.items); setTotal(r.data.total) })
      .finally(() => setLoading(false))
  }, [q, status])

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
        <h1 className="text-lg font-semibold">
          {user.role === 'customer' ? 'My Tickets' : 'All Tickets'}
          <span className="ml-2 text-sm font-normal text-slate-400">({total})</span>
        </h1>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search..."
               className="ml-auto rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500" />
        <select value={status} onChange={(e) => setStatus(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
          <option value="">All Status</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        {user.role === 'customer' && (
          <Link to="/tickets/new"
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            + New Ticket
          </Link>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Issue</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">Loading...</td></tr>}
            {!loading && items.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No tickets found</td></tr>
            )}
            {items.map((t) => (
              <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-500">#{t.id}</td>
                <td className="px-4 py-3 font-medium">
                  <Link to={`/tickets/${t.id}`} className="hover:text-brand-600 hover:underline">{t.title}</Link>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs">{t.category}</span>
                </td>
                <td className="px-4 py-3"><PriorityBadge value={t.priority} /></td>
                <td className="px-4 py-3"><StatusBadge value={t.status} /></td>
                <td className="px-4 py-3 text-slate-500">{formatDate(t.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}