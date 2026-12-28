import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Paperclip, Send, Sparkles } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { StatusBadge, PriorityBadge } from '../components/Badges'
import { formatDateTime } from '../utils'

const STAFF_NEXT = {
  open: [['in_progress', 'Start progress']],
  in_progress: [['resolved', 'Resolve ticket']],
  resolved: [['closed', 'Close ticket'], ['in_progress', 'Reopen progress']],
  closed: [['in_progress', 'Reopen']],
}
const CUSTOMER_NEXT = {
  resolved: [['closed', 'Problem solved (Close)'], ['open', 'Still have a problem (Reopen)']],
}

export default function TicketDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const isStaff = user.role !== 'customer'

  const [ticket, setTicket] = useState(null)
  const [message, setMessage] = useState('')
  const [internal, setInternal] = useState(false)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [suggestion, setSuggestion] = useState(null)
  const [suggesting, setSuggesting] = useState(false)
  const [agents, setAgents] = useState([])

  const load = useCallback(
    () =>
      api.get(`/tickets/${id}`)
        .then((r) => setTicket(r.data))
        .catch(() => setError('Ticket not found')),
    [id]
  )

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (user.role === 'admin') api.get('/admin/agents').then((r) => setAgents(r.data))
  }, [user.role])

  // AI analysis runs in the background; re-check until the summary arrives
  useEffect(() => {
    if (ticket && !ticket.ai_summary) {
      const t = setTimeout(load, 3000)
      return () => clearTimeout(t)
    }
  }, [ticket, load])

  async function act(fn) {
    setError('')
    try {
      await fn()
      await load()
    } catch (err) {
      const d = err.response?.data?.detail
      setError(typeof d === 'string' ? d : 'Something went wrong')
    }
  }

  const accept = () => act(() => api.post(`/tickets/${id}/accept`))
  const assign = (agentId) =>
    agentId && act(() => api.patch(`/tickets/${id}/assign`, { assignee_id: Number(agentId) }))
  const setStatus = (s) => act(() => api.patch(`/tickets/${id}/status`, { status: s }))

  async function getSuggestion() {
    setSuggesting(true)
    setError('')
    try {
      const r = await api.post(`/tickets/${id}/suggest-reply`)
      setSuggestion(r.data)
    } catch {
      setError('Could not get an AI suggestion')
    }
    setSuggesting(false)
  }

  function useReply() {
    setMessage(suggestion.reply)
    setInternal(false)
    document.querySelector('textarea')?.focus()
  }

  async function send(e) {
    e.preventDefault()
    if (!message.trim()) return
    setSending(true)
    await act(async () => {
      await api.post(`/tickets/${id}/comments`, { message, is_internal_note: internal })
      setMessage('')
      setInternal(false)
    })
    setSending(false)
  }

  async function download(a) {
    const r = await api.get(`/tickets/attachments/${a.id}`, { responseType: 'blob' })
    const url = URL.createObjectURL(r.data)
    const link = document.createElement('a')
    link.href = url
    link.download = a.file_name
    link.click()
    URL.revokeObjectURL(url)
  }

  if (!ticket) {
    return <p className="text-slate-500">{error || 'Loading...'}</p>
  }

  const nextButtons = (isStaff ? STAFF_NEXT : CUSTOMER_NEXT)[ticket.status] || []
  const confidence = ticket.ai_confidence != null ? Math.round(ticket.ai_confidence * 100) : null
  const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'

  return (
    <div>
      <Link to="/tickets" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
        <ArrowLeft size={16} /> Back to tickets
      </Link>

      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className={card}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-400">#{ticket.id}</span>
              <StatusBadge value={ticket.status} />
              <PriorityBadge value={ticket.priority} />
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs">{ticket.category}</span>
            </div>
            <h1 className="mt-3 text-xl font-semibold">{ticket.title}</h1>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{ticket.description}</p>

            {ticket.attachments.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {ticket.attachments.map((a) => (
                  <button key={a.id} onClick={() => download(a)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs hover:bg-slate-50">
                    <Paperclip size={14} /> {a.file_name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={card}>
            <h2 className="mb-4 font-semibold">Conversation</h2>

            <div className="space-y-3">
              {ticket.comments.length === 0 && (
                <p className="text-sm text-slate-400">No messages yet</p>
              )}
              {ticket.comments.map((c) => {
                const mine = c.author.id === user.id
                return (
                  <div key={c.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                      c.is_internal_note
                        ? 'border border-amber-200 bg-amber-50 text-amber-900'
                        : mine ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-800'
                    }`}>
                      <p className="mb-0.5 text-xs opacity-70">
                        {c.author.full_name}{c.is_internal_note && ' · Internal note (hidden from customer)'}
                      </p>
                      <p className="whitespace-pre-wrap">{c.message}</p>
                      <p className="mt-1 text-[10px] opacity-60">{formatDateTime(c.created_at)}</p>
                    </div>
                  </div>
                )
              })}
            </div>

            {ticket.status !== 'closed' ? (
              <form onSubmit={send} className="mt-5 border-t border-slate-100 pt-4">
                <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3}
                  placeholder="Write a message..."
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500" />
                <div className="mt-2 flex items-center justify-between">
                  {isStaff ? (
                    <label className="flex items-center gap-2 text-sm text-slate-600">
                      <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                      Internal note (staff only)
                    </label>
                  ) : <span />}
                  <button disabled={sending}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
                    <Send size={14} /> Send
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-4 text-sm text-slate-400">This ticket is closed.</p>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className={card}>
            <h2 className="flex items-center gap-2 font-semibold">
              <Sparkles size={16} className="text-brand-600" /> AI Summary
            </h2>
            {ticket.ai_summary ? (
              <>
                <p className="mt-3 text-sm text-slate-600">{ticket.ai_summary}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>Confidence score</span>
                  <span className="font-medium">{confidence}%</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-brand-600" style={{ width: `${confidence}%` }} />
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  AI Category: <b>{ticket.ai_category}</b> · Priority: <b className="capitalize">{ticket.priority}</b>
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-400">AI analysis in progress...</p>
            )}
          </div>

          {isStaff && (
            <div className={card}>
              <h2 className="flex items-center gap-2 font-semibold">
                <Sparkles size={16} className="text-brand-600" /> Suggested Resolution
              </h2>

              {!suggestion ? (
                <button onClick={getSuggestion} disabled={suggesting}
                  className="mt-3 w-full rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
                  {suggesting ? 'AI is thinking...' : 'Suggest with AI'}
                </button>
              ) : (
                <>
                  <p className="mt-1 text-xs text-slate-400">
                    {suggestion.source === 'ai' ? 'Generated by Claude' : 'Basic template (no API key)'}
                  </p>
                  <ul className="mt-3 space-y-2">
                    {suggestion.steps.map((s, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <input type="checkbox" className="mt-1" /> <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 text-xs font-medium text-slate-500">Reply draft</p>
                  <p className="mt-1 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                    {suggestion.reply}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button onClick={useReply}
                      className="flex-1 rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                      Use as reply
                    </button>
                    <button onClick={getSuggestion} disabled={suggesting}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                      Regenerate
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <div className={card}>
            <h2 className="mb-3 font-semibold">Details</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Requester</dt><dd>{ticket.requester.full_name}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Assigned to</dt><dd>{ticket.assignee ? ticket.assignee.full_name : 'Unassigned'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Created</dt><dd>{formatDateTime(ticket.created_at)}</dd></div>
              {ticket.resolved_at && (
                <div className="flex justify-between"><dt className="text-slate-500">Resolved</dt><dd>{formatDateTime(ticket.resolved_at)}</dd></div>
              )}
            </dl>

            {user.role === 'admin' && ticket.status !== 'closed' && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <label className="mb-1 block text-sm font-medium">Assign to</label>
                <select value={ticket.assignee ? ticket.assignee.id : ''}
                  onChange={(e) => assign(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500">
                  <option value="">Select an agent...</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>{a.full_name} ({a.role})</option>
                  ))}
                </select>
              </div>
            )}

            {(isStaff && !ticket.assignee) || nextButtons.length > 0 ? (
              <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
                {isStaff && !ticket.assignee && (
                  <button onClick={accept}
                    className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
                    Accept ticket
                  </button>
                )}
                {nextButtons.map(([s, label]) => (
                  <button key={s} onClick={() => setStatus(s)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50">
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className={card}>
            <h2 className="mb-3 font-semibold">Activity</h2>
            <ul className="space-y-3">
              {ticket.activities.map((a) => (
                <li key={a.id} className="border-l-2 border-brand-100 pl-3 text-sm">
                  <p>{a.action}</p>
                  <p className="text-xs text-slate-400">
                    {a.user ? a.user.full_name : 'System / AI'} · {formatDateTime(a.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}