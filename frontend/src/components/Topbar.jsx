import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Bell, Search } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

export default function Topbar() {
  const { user } = useAuth()
  const location = useLocation()
  const [unread, setUnread] = useState(0)
  const initials = user.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()

  useEffect(() => {
    const load = () =>
      api.get('/notifications')
        .then((r) => setUnread(r.data.filter((n) => n.unread).length))
        .catch(() => {})
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [location.pathname])

  return (
    <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-6 py-3">
      <div className="relative flex-1 max-w-md">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input placeholder="Search tickets..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500" />
      </div>

      <div className="ml-auto flex items-center gap-4">
        <Link to="/notifications" className="relative rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50">
          <Bell size={18} />
          {unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-red-500 px-1.5 text-center text-[10px] font-semibold leading-5 text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Link>
        <Link to="/profile" className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white">
            {initials}
          </div>
          <div className="hidden sm:block leading-tight">
            <p className="text-sm font-medium">{user.full_name}</p>
            <p className="text-xs capitalize text-slate-400">{user.role}</p>
          </div>
        </Link>
      </div>
    </header>
  )
}