import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { formatDateTime } from '../utils'

export default function Notifications() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  const load = () =>
    api.get('/notifications').then((r) => setItems(r.data)).finally(() => setLoading(false))

  useEffect(() => { load() }, [])

  async function markAll() {
    await api.post('/notifications/read')
    load()
  }

  const unread = items.filter((n) => n.unread).length

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 p-4">
        <h1 className="text-lg font-semibold">
          Notifications <span className="text-sm font-normal text-slate-400">({unread} unread)</span>
        </h1>
        <button onClick={markAll} disabled={unread === 0}
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50">
          Mark all as read
        </button>
      </div>

      {loading && <p className="p-8 text-center text-sm text-slate-400">Loading...</p>}
      {!loading && items.length === 0 && (
        <p className="p-8 text-center text-sm text-slate-400">No notifications yet</p>
      )}

      <ul>
        {items.map((n) => (
          <li key={n.id} className="border-t border-slate-100 first:border-t-0">
            <Link to={`/tickets/${n.ticket_id}`}
              className={`flex items-start gap-3 px-4 py-3 hover:bg-slate-50 ${n.unread ? 'bg-brand-50/50' : ''}`}>
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.unread ? 'bg-brand-600' : 'bg-transparent'}`} />
              <span>
                <span className="block text-sm">{n.text}</span>
                <span className="text-xs text-slate-400">{formatDateTime(n.created_at)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}