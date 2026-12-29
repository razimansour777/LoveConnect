// UX guard only: the server enforces admin access on every /api/admin request.
import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import PageLoader from './PageLoader.jsx'

export default function AdminRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/admin/login" replace />
  if (user.account_type !== 'admin') return <Navigate to="/" replace />
  return children
}
