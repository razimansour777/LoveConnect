// Route guard for logged-in pages: visitors who are not logged in go to /auth.
import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import PageLoader from './PageLoader.jsx'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/auth" replace />
  return children
}
