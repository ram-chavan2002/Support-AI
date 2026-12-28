import { useEffect, useState } from 'react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

export default function Users() {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (user.role === 'admin') api.get('/admin/users').then((r) => setUsers(r.data))
  }, [user.role])

  if (user.role !== 'admin') return <p className="text-slate-500">This page is only for Admin.</p>

  async function changeRole(id, role) {
    setError('')
    try {
      const { data } = await api.patch(`/admin/users/${id}/role`, { role })
      setUsers((list) => list.map((u) => (u.id === id ? data : u)))
    } catch (err) {
      const d = err.response?.data?.detail
      setError(typeof d === 'string' ? d : 'Could not change the role')
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-4">
        <h1 className="text-lg font-semibold">Users <span className="text-sm font-normal text-slate-400">({users.length})</span></h1>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">#</th>
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t border-slate-100">
              <td className="px-4 py-3 text-slate-500">{u.id}</td>
              <td className="px-4 py-3 font-medium">{u.full_name}</td>
              <td className="px-4 py-3">{u.email}</td>
              <td className="px-4 py-3">
                <select value={u.role} disabled={u.id === user.id}
                  onChange={(e) => changeRole(u.id, e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-sm disabled:bg-slate-50">
                  <option value="customer">customer</option>
                  <option value="agent">agent</option>
                  <option value="admin">admin</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}