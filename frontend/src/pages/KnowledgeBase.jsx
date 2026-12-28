import { useEffect, useState } from 'react'
import { ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { formatDate } from '../utils'

const card = 'rounded-2xl border border-slate-200 bg-white shadow-sm'
const input = 'w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500'

export default function KnowledgeBase() {
  const { user } = useAuth()
  const isAdmin = user.role === 'admin'
  const [articles, setArticles] = useState([])
  const [categories, setCategories] = useState([])
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [openId, setOpenId] = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ title: '', category: 'Other', content: '' })
  const [error, setError] = useState('')

  const load = () =>
    api.get('/articles', { params: { q: q || undefined, category: cat || undefined } })
      .then((r) => setArticles(r.data))

  useEffect(() => { load() }, [q, cat])
  useEffect(() => { api.get('/tickets/categories').then((r) => setCategories(r.data)) }, [])

  const title = user.role === 'customer' ? 'Help Center' : 'Knowledge Base'

  function startNew() {
    setForm({ title: '', category: 'Other', content: '' })
    setEditing({})
    setError('')
  }

  function startEdit(a) {
    setForm({ title: a.title, category: a.category, content: a.content })
    setEditing(a)
    setError('')
  }

  async function save(e) {
    e.preventDefault()
    setError('')
    try {
      if (editing.id) await api.put(`/articles/${editing.id}`, form)
      else await api.post('/articles', form)
      setEditing(null)
      load()
    } catch (err) {
      const d = err.response?.data?.detail
      setError(typeof d === 'string' ? d : 'Could not save. Title needs 3+ characters and content 10+.')
    }
  }

  async function remove(a) {
    if (!window.confirm(`Delete "${a.title}"?`)) return
    await api.delete(`/articles/${a.id}`)
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{title}</h1>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search articles..."
          className="ml-auto rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500" />
        <select value={cat} onChange={(e) => setCat(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        {isAdmin && (
          <button onClick={startNew}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            <Plus size={16} /> New article
          </button>
        )}
      </div>

      {editing && (
        <form onSubmit={save} className={`${card} space-y-4 p-6`}>
          <h2 className="font-semibold">{editing.id ? 'Edit article' : 'New article'}</h2>
          <input className={input} placeholder="Title (e.g. Payment failed)" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} />
          <select className={input} value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <textarea className={input} rows={6} placeholder="Verified solution steps..." value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })} required minLength={10} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">Save</button>
            <button type="button" onClick={() => setEditing(null)}
              className="rounded-xl border border-slate-200 px-5 py-2 text-sm hover:bg-slate-50">Cancel</button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {articles.length === 0 && (
          <div className={`${card} p-8 text-center text-sm text-slate-400`}>
            {isAdmin ? 'No articles yet. Click "New article" to add one.' : 'No articles found.'}
          </div>
        )}
        {articles.map((a) => (
          <div key={a.id} className={card}>
            <button onClick={() => setOpenId(openId === a.id ? null : a.id)}
              className="flex w-full items-center gap-3 p-4 text-left">
              <span className="flex-1">
                <span className="block font-medium">{a.title}</span>
                <span className="text-xs text-slate-400">
                  {a.category} · Updated {formatDate(a.updated_at)} · {a.author}
                </span>
              </span>
              <ChevronDown size={18} className={`text-slate-400 transition ${openId === a.id ? 'rotate-180' : ''}`} />
            </button>
            {openId === a.id && (
              <div className="border-t border-slate-100 p-4">
                <p className="whitespace-pre-wrap text-sm text-slate-700">{a.content}</p>
                {isAdmin && (
                  <div className="mt-4 flex gap-2">
                    <button onClick={() => startEdit(a)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs hover:bg-slate-50">
                      <Pencil size={13} /> Edit
                    </button>
                    <button onClick={() => remove(a)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50">
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}