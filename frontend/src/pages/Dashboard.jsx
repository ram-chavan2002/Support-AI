import { useEffect, useState } from 'react'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts'
import { Ticket, Clock, CheckCircle2, Timer } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import AgentDashboard from './AgentDashboard'

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'

const STATUS_COLORS = { open: '#22c55e', in_progress: '#f59e0b', resolved: '#3b82f6', closed: '#94a3b8' }

function Kpi({ label, value, hint, icon: Icon, tone }) {
  return (
    <div className={`${card} flex items-start justify-between transition hover:-translate-y-0.5`}>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-2 text-3xl font-bold">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      </div>
      <span className={`grid h-11 w-11 place-items-center rounded-2xl ${tone}`}>
        <Icon size={20} />
      </span>
    </div>
  )
}

function Bars({ title, data, color }) {
  const entries = Object.entries(data)
  const max = Math.max(1, ...entries.map(([, n]) => n))
  return (
    <div className={card}>
      <h2 className="mb-4 font-semibold">{title}</h2>
      <div className="space-y-4">
        {entries.map(([name, n]) => (
          <div key={name}>
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="capitalize">{name.replace('_', ' ')}</span>
              <span className="font-medium text-slate-600">{n}</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100">
              <div className={`h-2.5 rounded-full ${color}`} style={{ width: `${(n / max) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user.role !== 'admin') return
    api.get('/admin/stats')
      .then((r) => setStats(r.data))
      .catch(() => setError('Could not load stats'))
  }, [user.role])

  if (user.role !== 'admin') return <AgentDashboard />
  if (error) return <p className="text-red-600">{error}</p>
  if (!stats) return <p className="text-slate-500">Loading...</p>

  const avg = stats.avg_resolution_hours
  const chart = stats.last_7_days.map((d) => ({ ...d, date: d.date.slice(5) }))
  const donut = Object.entries(stats.by_status)
    .filter(([, n]) => n > 0)
    .map(([name, value]) => ({ name: name.replace('_', ' '), key: name, value }))

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 p-8 text-white shadow-lg shadow-blue-600/20">
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <p className="text-sm text-blue-100">Welcome back, {user.full_name}</p>
        <h1 className="mt-1 text-2xl font-bold">Support overview</h1>
        <p className="mt-1 text-sm text-blue-100">Everything happening across your tickets and team.</p>

        <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/15 px-5 py-3 backdrop-blur">
            <p className="text-2xl font-bold">{stats.total}</p>
            <p className="text-xs text-blue-100">Total tickets</p>
          </div>
          <div className="rounded-2xl bg-white/15 px-5 py-3 backdrop-blur">
            <p className="text-2xl font-bold">{stats.pending}</p>
            <p className="text-xs text-blue-100">Pending</p>
          </div>
          <div className="rounded-2xl bg-white/15 px-5 py-3 backdrop-blur">
            <p className="text-2xl font-bold">{stats.unassigned_open}</p>
            <p className="text-xs text-blue-100">Unassigned</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Total Tickets" value={stats.total} icon={Ticket} tone="bg-blue-50 text-blue-600" />
        <Kpi label="Pending" value={stats.pending} hint={`${stats.unassigned_open} unassigned`}
             icon={Clock} tone="bg-amber-50 text-amber-600" />
        <Kpi label="Resolved / Closed" value={stats.by_status.resolved + stats.by_status.closed}
             icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
        <Kpi label="Avg Resolution" value={avg == null ? '—' : `${avg} hrs`}
             icon={Timer} tone="bg-violet-50 text-violet-600" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className={`${card} lg:col-span-2`}>
          <h2 className="mb-4 font-semibold">Last 7 days</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart}>
                <defs>
                  <linearGradient id="gCreated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gResolved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16a34a" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="created" name="Created" stroke="#2563eb" strokeWidth={2.5} fill="url(#gCreated)" />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#16a34a" strokeWidth={2.5} fill="url(#gResolved)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={card}>
          <h2 className="mb-2 font-semibold">Tickets by status</h2>
          <div className="relative h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donut} dataKey="value" innerRadius={55} outerRadius={80} paddingAngle={3} strokeWidth={0}>
                  {donut.map((d) => <Cell key={d.key} fill={STATUS_COLORS[d.key]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="text-center">
                <p className="text-2xl font-bold">{stats.total}</p>
                <p className="text-xs text-slate-400">Total</p>
              </div>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {donut.map((d) => (
              <li key={d.key} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 capitalize">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[d.key] }} />
                  {d.name}
                </span>
                <span className="font-medium">{d.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Bars title="Priority" data={stats.by_priority} color="bg-gradient-to-r from-orange-400 to-orange-500" />
        <Bars title="Category" data={stats.by_category} color="bg-gradient-to-r from-blue-500 to-indigo-500" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-200 p-4 font-semibold">Agent Workload</h2>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Agent</th>
              <th className="px-4 py-3">In Progress</th>
              <th className="px-4 py-3">Resolved</th>
              <th className="px-4 py-3">Avg Resolution</th>
            </tr>
          </thead>
          <tbody>
            {stats.agents.map((a) => (
              <tr key={a.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <span className="flex items-center gap-3 font-medium">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-semibold text-white">
                      {a.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                    </span>
                    {a.name}
                  </span>
                </td>
                <td className="px-4 py-3">{a.in_progress}</td>
                <td className="px-4 py-3">{a.resolved}</td>
                <td className="px-4 py-3">{a.avg_resolution_hours == null ? '—' : `${a.avg_resolution_hours} hrs`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}