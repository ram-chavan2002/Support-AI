import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Ticket, PlusCircle, Users, UserCog, BarChart3, BookOpen,
  Bell, Settings, User, LifeBuoy, Inbox, LogOut,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const MENUS = {
  admin: {
    panel: 'ADMIN PANEL',
    items: [
      { to: '/', label: 'Dashboard', desc: 'Total tickets and system overview', icon: LayoutDashboard },
      { to: '/tickets', label: 'All Tickets', desc: 'All complaints, filters and assignment', icon: Ticket },
      { to: '/customers', label: 'Customers', desc: 'Customer list and ticket history', icon: Users },
      { to: '/agents', label: 'Agents', desc: 'Add agents and view workload', icon: UserCog },
      { to: '/analytics', label: 'Analytics', desc: 'Resolution rate and team performance', icon: BarChart3 },
      { to: '/knowledge-base', label: 'Knowledge Base', desc: 'Common problems and verified solutions', icon: BookOpen },
      { to: '/notifications', label: 'Notifications', desc: 'New tickets and important updates', icon: Bell },
      { to: '/settings', label: 'Settings', desc: 'Categories, priorities and system settings', icon: Settings },
    ],
  },
  agent: {
    panel: 'AGENT PANEL',
    items: [
      { to: '/', label: 'Dashboard', desc: 'Overview of your work', icon: LayoutDashboard },
      { to: '/my-tickets', label: 'My Tickets', desc: 'Tickets assigned to you', icon: Ticket },
      { to: '/queue', label: 'Ticket Queue', desc: 'Unassigned tickets', icon: Inbox },
      { to: '/knowledge-base', label: 'Knowledge Base', desc: 'Articles to solve problems', icon: BookOpen },
      { to: '/notifications', label: 'Notifications', desc: 'New assignments and customer replies', icon: Bell },
      { to: '/profile', label: 'My Profile', desc: 'Your profile details', icon: User },
    ],
  },
  customer: {
    panel: 'CUSTOMER PORTAL',
    items: [
      { to: '/', label: 'Dashboard', desc: 'Overview of your tickets', icon: LayoutDashboard },
      { to: '/tickets/new', label: 'Create Ticket', desc: 'Submit a new complaint', icon: PlusCircle },
      { to: '/tickets', label: 'My Tickets', desc: 'All your complaints and status', icon: Ticket },
      { to: '/help', label: 'Help Center', desc: 'Find common questions and answers', icon: LifeBuoy },
      { to: '/notifications', label: 'Notifications', desc: 'Agent replies and updates', icon: Bell },
      { to: '/profile', label: 'My Profile', desc: 'Your account details', icon: User },
    ],
  },
}

export default function Sidebar() {
  const { user, logout } = useAuth()
  const menu = MENUS[user.role] || MENUS.customer

  return (
    <aside className="hidden md:flex w-72 shrink-0 flex-col border-r border-slate-200 bg-white p-4">
      <div className="px-2 py-3">
        <p className="text-lg font-bold text-brand-600">SupportFlow AI</p>
        <p className="mt-1 text-xs font-medium tracking-wider text-slate-400">{menu.panel}</p>
      </div>

      <nav className="mt-3 flex-1 space-y-1 overflow-y-auto">
        {menu.items.map(({ to, label, desc, icon: Icon }) => (
          <NavLink key={label} to={to} end
            className={({ isActive }) =>
              `flex items-start gap-3 rounded-xl px-3 py-2.5 transition ${
                isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
              }`}>
            {({ isActive }) => (
              <>
                <Icon size={18} className="mt-0.5 shrink-0" />
                <span>
                  <span className="block text-sm font-medium leading-tight">{label}</span>
                  <span className={`block text-xs leading-snug ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
                    {desc}
                  </span>
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <button onClick={logout}
        className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50">
        <LogOut size={18} /> Logout
      </button>
    </aside>
  )
}