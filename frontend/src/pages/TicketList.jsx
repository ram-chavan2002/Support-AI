import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { StatusBadge, PriorityBadge } from '../components/Badges'
import { formatDate } from '../utils'

// mode: 'mine' = tickets assigned to me, 'queue' = unassigned tickets
export default function TicketList({ mode }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    const params = mode === 'mine' ? { assigned_to_me: true } : { unassigned: true }
    api.get('/tickets', { params: { ...params, size: 50 } })
      .then((r) => setItems(r.data.items))
      .finally(() => setLoading(false))
  }, [mode])

  const title = mode === 'mine' ? 'My Tickets' : 'Ticket Queue'
  const empty = mode === 'mine' ? 'No tickets assigned to you' : 'No unassigned tickets'

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-4">
        <h1 className="text-lg font-semibold">
          {title} <span className="text-sm font-normal text-slate-400">({items.length})</span>
        </h1>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">#</th>
            <th className="px-4 py-3">Issue</th>
            <th className="px-4 py-3">Priority</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Created</th>
          </tr>
        </thead>
        <tbody>
          {loading && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">Loading...</td></tr>}
          {!loading && items.length === 0 && (
            <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400">{empty}</td></tr>
          )}
          {items.map((t) => (
            <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-3 text-slate-500">#{t.id}</td>
              <td className="px-4 py-3 font-medium">
                <Link to={`/tickets/${t.id}`} className="hover:text-brand-600 hover:underline">{t.title}</Link>
              </td>
              <td className="px-4 py-3"><PriorityBadge value={t.priority} /></td>
              <td className="px-4 py-3"><StatusBadge value={t.status} /></td>
              <td className="px-4 py-3 text-slate-500">{formatDate(t.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}