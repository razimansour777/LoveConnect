// Forgot password: asks for the email and sends a reset link.
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorInfo } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import { FORGOT_TEXTS as T } from '../config/auth.js'
import { COMMON_TEXTS, FIELD_LABELS as F } from '../config/common.js'
import Logo from '../components/Logo.jsx'
import { errorText, useMeta } from '../hooks/useMeta.js'
import { checkLogin } from '../utils/validate.js'

export default function ForgotPasswordPage() {
  const meta = useMeta()
  const [params] = useSearchParams()
  const [email, setEmail] = useState(params.get('email') || '')
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    // Same email checks as login (password not needed here).
    const code = meta && checkLogin({ email, password: 'x' }, meta)
    if (code) return setError(errorText(meta, code))

    setBusy(true)
    try {
      const { data } = await api.post('/auth/forgot-password', { email })
      setSuccess(data.message)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page center-page">
      <Logo tagline={null} small />
      <section className="card narrow-card auth-card form-card" aria-labelledby="forgot-title">
        <h2 id="forgot-title">{T.title}</h2>
        <p className="muted">{T.intro}</p>
        <Alert type="success">{success}</Alert>
        <Alert>{error}</Alert>

        <form className="form" onSubmit={onSubmit} noValidate>
          <label className="field">
            <span>{F.email}</span>
            <input type="email" dir="ltr" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn" type="submit" disabled={busy}>
            {busy ? COMMON_TEXTS.sending : T.submit}
          </button>
        </form>
      </section>
      <footer className="page-footer">
        <Link to="/auth">{COMMON_TEXTS.backToLogin}</Link>
      </footer>
    </main>
  )
}
