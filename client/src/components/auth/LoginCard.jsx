// The login form on /auth: email, password, "remember me", forgot-password link.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorInfo } from '../../api/client.js'
import { LOGIN_TEXTS as T } from '../../config/auth.js'
import { COMMON_TEXTS, FIELD_LABELS as F } from '../../config/common.js'
import { useAuth } from '../../hooks/useAuth.js'
import { errorText, useMeta } from '../../hooks/useMeta.js'
import { checkLogin } from '../../utils/validate.js'
import Alert from '../Alert.jsx'
import FieldIcon from './FieldIcon.jsx'

// email/setEmail are lifted to AuthPage so a successful registration can prefill the email.
// success (the register message) is cleared as soon as the user types or submits.
export default function LoginCard({ email, setEmail, success, clearSuccess, cardRef, passwordRef }) {
  const meta = useMeta()
  const { login } = useAuth()
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    clearSuccess()
    const code = meta && checkLogin({ email, password }, meta)
    if (code) return setError(errorText(meta, code))

    setBusy(true)
    try {
      await login({ email, password, remember })
      // AuthPage redirects once the user is set (/admin for admins, / for everyone else).
    } catch (err) {
      setError(errorInfo(err).message)
      setBusy(false)
    }
  }

  return (
    <section className="card auth-card" ref={cardRef} aria-labelledby="login-title">
      <h2 id="login-title">{T.title}</h2>
      <Alert type="success">{!error && success}</Alert>
      <Alert>{error}</Alert>

      <form className="form" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>{F.email}</span>
          <span className="field-control">
            <FieldIcon name="mail" />
            <input
              type="email"
              dir="ltr"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                clearSuccess()
              }}
            />
          </span>
        </label>

        <label className="field">
          <span>{F.password}</span>
          <span className="field-control">
            <FieldIcon name="lock" />
            <input
              ref={passwordRef}
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                clearSuccess()
              }}
            />
          </span>
        </label>

        <div className="form-row-between">
          <label className="checkbox">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>{T.remember}</span>
          </label>
          <Link to="/forgot-password">{T.forgot}</Link>
        </div>

        <button className="btn" type="submit" disabled={busy}>
          {busy ? COMMON_TEXTS.loggingIn : T.submit}
        </button>
      </form>
    </section>
  )
}
