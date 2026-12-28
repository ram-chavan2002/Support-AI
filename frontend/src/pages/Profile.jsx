import { useState } from 'react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

const card = 'rounded-2xl border border-slate-200 bg-white p-6 shadow-sm'
const input = 'w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-500'

function Message({ msg }) {
  if (!msg) return null
  return (
    <p className={`mt-3 rounded-xl px-4 py-2 text-sm ${
      msg.type === 'ok' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</p>
  )
}

export default function Profile() {
  const { user, updateUser } = useAuth()
  const [name, setName] = useState(user.full_name)
  const [nameMsg, setNameMsg] = useState(null)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [pwMsg, setPwMsg] = useState(null)

  const errText = (e, fallback) => {
    const d = e.response?.data?.detail
    return typeof d === 'string' ? d : fallback
  }

  async function saveName(e) {
    e.preventDefault()
    setNameMsg(null)
    try {
      const { data } = await api.patch('/profile', { full_name: name })
      updateUser(data)
      setNameMsg({ type: 'ok', text: 'Profile updated' })
    } catch (err) {
      setNameMsg({ type: 'err', text: errText(err, 'Name must be at least 2 characters') })
    }
  }

  async function changePassword(e) {
    e.preventDefault()
    setPwMsg(null)
    try {
      await api.post('/profile/password', { current_password: current, new_password: next })
      setCurrent(''); setNext('')
      setPwMsg({ type: 'ok', text: 'Password changed' })
    } catch (err) {
      setPwMsg({ type: 'err', text: errText(err, 'New password must be at least 8 characters') })
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold">My Profile</h1>

      <form onSubmit={saveName} className={card}>
        <h2 className="font-semibold">Account details</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Full name</label>
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Email</label>
            <input className={`${input} bg-slate-50`} value={user.email} disabled />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Role</label>
            <input className={`${input} bg-slate-50 capitalize`} value={user.role} disabled />
          </div>
        </div>
        <Message msg={nameMsg} />
        <button className="mt-4 rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Save changes
        </button>
      </form>

      <form onSubmit={changePassword} className={card}>
        <h2 className="font-semibold">Change password</h2>
        <div className="mt-4 space-y-4">
          <input className={input} type="password" placeholder="Current password" value={current}
            onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
          <input className={input} type="password" placeholder="New password (min 8 characters)" value={next}
            onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" />
        </div>
        <Message msg={pwMsg} />
        <button className="mt-4 rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Change password
        </button>
      </form>
    </div>
  )
}