import { Navigate, useLocation } from 'react-router-dom'
import { Shield } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <div className="grid min-h-screen place-items-center bg-slate-50"><div className="flex items-center gap-3 text-rakshak-950"><Shield className="size-6 animate-pulse text-signal" /><span className="text-sm font-semibold">Securing your workspace…</span></div></div>
  if (!user) return <Navigate to="/auth" replace state={{ from: location.pathname }} />
  return children
}
