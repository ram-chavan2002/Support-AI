import { useEffect, useState } from 'react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

const card = 'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm'
const input = 'w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500'

export default function Settings() {
  const { user } = useAuth()
  const [info, setInfo] = useState(null)
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = () =>
    api.get('/admin/settings/ai').then((r) => { setInfo(r.data); setModel(r.data.model) })

  useEffect(() => { if (user.role === 'admin') load() }, [user.role])

  if (user.role !== 'admin') return <p className="text-slate-500">This page is only for Admin.</p>
  if (!info) return <p className="text-slate-500">Loading...</p>

  const errText = (e) => {
    const d = e.response?.data?.detail
    return typeof d === 'string' ? d : 'Something went wrong'
  }

  async function run(fn, okText) {
    setBusy(true); setMsg(null)
    try { await fn(); setMsg({ type: 'ok', text: okText }) }
    catch (e) { setMsg({ type: 'err', text: errText(e) }) }
    setBusy(false)
  }

  const save = () => run(async () => {
    const { data } = await api.put('/admin/settings/ai', { api_key: apiKey, model })
    setInfo(data); setApiKey('')
  }, 'Saved')

  const test = () => run(async () => { await api.post('/admin/settings/ai/test') },
    'AI is working. New tickets will use the real AI.')

  const remove = () => run(async () => {
    const { data } = await api.delete('/admin/settings/ai/key'); setInfo(data)
  }, 'Key removed. Basic keyword matching will be used.')

  const sourceText = { database: 'set from this page', env: 'from .env file', none: 'not set' }[info.source]

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">Settings</h1>

      <div className={card}>
        <h2 className="font-semibold">AI (Claude) Integration</h2>
        <p className="mt-1 text-sm text-slate-500">
          Once a key is added, the real AI decides the summary, category and priority of new tickets.
        </p>

        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
          <p>Status: <b className={info.has_key ? 'text-green-700' : 'text-amber-700'}>
            {info.has_key ? 'Key is set' : 'No key (basic keyword matching is active)'}</b></p>
          {info.has_key && <p className="mt-1 text-slate-500">Key: {info.masked_key} · {sourceText}</p>}
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">API Key</label>
            <input className={input} type="password" value={apiKey} autoComplete="off"
                   onChange={(e) => setApiKey(e.target.value)}
                   placeholder={info.has_key ? 'Enter a new key (leave empty to keep the current one)' : 'sk-ant-...'} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Model</label>
            <input className={input} value={model} onChange={(e) => setModel(e.target.value)} />
          </div>
        </div>

        {msg && (
          <p className={`mt-4 rounded-xl px-4 py-2 text-sm ${
            msg.type === 'ok' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={save} disabled={busy}
            className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
            Save
          </button>
          <button onClick={test} disabled={busy || !info.has_key}
            className="rounded-xl border border-slate-200 px-5 py-2 text-sm hover:bg-slate-50 disabled:opacity-50">
            Test
          </button>
          {info.source === 'database' && (
            <button onClick={remove} disabled={busy}
              className="rounded-xl border border-red-200 px-5 py-2 text-sm text-red-600 hover:bg-red-50">
              Remove key
            </button>
          )}
        </div>
      </div>
    </div>
  )
}