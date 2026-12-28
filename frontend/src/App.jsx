import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Login from './pages/Login'
import AppLayout from './layouts/AppLayout'
import Dashboard from './pages/Dashboard'
import Tickets from './pages/Tickets'
import TicketList from './pages/TicketList'
import NewTicket from './pages/NewTicket'
import TicketDetail from './pages/TicketDetail'
import Users from './pages/Users'
import Settings from './pages/Settings'
import KnowledgeBase from './pages/KnowledgeBase'
import Notifications from './pages/Notifications'
import Profile from './pages/Profile'

function ComingSoon({ title }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-1 text-sm text-slate-500">This page is coming soon.</p>
    </div>
  )
}

function Protected({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}

function Home() {
  const { user } = useAuth()
  return user.role === 'customer' ? <Navigate to="/tickets" replace /> : <Dashboard />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Protected><AppLayout /></Protected>}>
            <Route path="/" element={<Home />} />
            <Route path="/tickets" element={<Tickets />} />
            <Route path="/tickets/new" element={<NewTicket />} />
            <Route path="/tickets/:id" element={<TicketDetail />} />
            <Route path="/my-tickets" element={<TicketList mode="mine" />} />
            <Route path="/queue" element={<TicketList mode="queue" />} />
            <Route path="/agents" element={<Users />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/knowledge-base" element={<KnowledgeBase />} />
            <Route path="/help" element={<KnowledgeBase />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/customers" element={<ComingSoon title="Customers" />} />
            <Route path="/analytics" element={<ComingSoon title="Analytics" />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}