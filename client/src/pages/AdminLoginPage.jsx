// The separate admin login (/admin/login) with username and password (requirement 22).
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { errorInfo } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import { ADMIN_LOGIN_TEXTS as T } from '../config/auth.js'
import { COMMON_TEXTS, FIELD_LABELS as F } from '../config/common.js'
import Logo from '../components/Logo.jsx'
import PageLoader from '../components/PageLoader.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { errorText, useMeta } from '../hooks/useMeta.js'

export default function AdminLoginPage() {
  const meta = useMeta()
  const { user, loading, notice, adminLogin } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  if (loading) return <PageLoader />
  if (user?.account_type === 'admin') return <Navigate to="/admin" replace />

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    if (meta && (!username.trim() || !password)) return setError(errorText(meta, 'MISSING_FIELDS'))

    setBusy(true)
    try {
      await adminLogin({ username, password })
      // The redirect above runs once the admin user is set.
    } catch (err) {
      setError(errorInfo(err).message)
      setBusy(false)
    }
  }

  return (
    <main className="page center-page">
      <Logo tagline={T.tagline} />
      <section className="card narrow-card auth-card admin-login-card" aria-labelledby="admin-login-title">
        <h2 id="admin-login-title">{T.title}</h2>
        <Alert>{error || notice}</Alert>

        <form className="form" onSubmit={onSubmit} noValidate>
          <label className="field">
            <span>{F.username}</span>
            <input dir="ltr" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>
          <label className="field">
            <span>{F.password}</span>
            <input
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="btn" type="submit" disabled={busy}>
            {busy ? COMMON_TEXTS.loggingIn : T.submit}
          </button>
        </form>
      </section>
      <footer className="page-footer">
        <Link to="/auth">{T.userLogin}</Link>
      </footer>
    </main>
  )
}
