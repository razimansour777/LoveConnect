// Choose a new password from the emailed reset link (/reset-password?token=).
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorInfo } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import { RESET_TEXTS as T } from '../config/auth.js'
import { COMMON_TEXTS, FIELD_LABELS as F } from '../config/common.js'
import Logo from '../components/Logo.jsx'
import { errorText, useMeta } from '../hooks/useMeta.js'
import { checkNewPassword } from '../utils/validate.js'

export default function ResetPasswordPage() {
  const meta = useMeta()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [form, setForm] = useState({ password: '', confirm_password: '' })
  const [error, setError] = useState(null) // { code, message }
  const [success, setSuccess] = useState(null)
  const [busy, setBusy] = useState(false)

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    const code = meta && checkNewPassword(form, meta)
    if (code) return setError({ code, message: errorText(meta, code) })

    setBusy(true)
    try {
      const { data } = await api.post('/auth/reset-password', { token, ...form })
      setSuccess(data.message)
    } catch (err) {
      setError(errorInfo(err))
    } finally {
      setBusy(false)
    }
  }

  const missingToken = !token

  return (
    <main className="page center-page">
      <Logo tagline={null} small />
      <section className="card narrow-card auth-card form-card" aria-labelledby="reset-title">
        <h2 id="reset-title">{T.title}</h2>

        {success ? (
          <>
            <Alert type="success">{success}</Alert>
            <Link className="btn" to="/auth">
              {COMMON_TEXTS.toLogin}
            </Link>
          </>
        ) : missingToken ? (
          <Alert>
            {errorText(meta, 'INVALID_TOKEN')} <Link to="/forgot-password">{T.newLink}</Link>
          </Alert>
        ) : (
          <>
            <Alert>
              {error && (
                <>
                  {error.message}
                  {error.code === 'INVALID_TOKEN' && (
                    <>
                      {' '}
                      <Link to="/forgot-password">{T.newLink}</Link>
                    </>
                  )}
                </>
              )}
            </Alert>
            <form className="form" onSubmit={onSubmit} noValidate>
              <label className="field">
                <span>{T.newPassword}</span>
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={set('password')}
                />
              </label>
              <label className="field">
                <span>{F.confirmPassword}</span>
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  value={form.confirm_password}
                  onChange={set('confirm_password')}
                />
              </label>
              <p className="hint">{F.passwordHint}</p>
              <button className="btn" type="submit" disabled={busy}>
                {busy ? COMMON_TEXTS.saving : T.submit}
              </button>
            </form>
          </>
        )}
      </section>
      <footer className="page-footer">
        <Link to="/auth">{COMMON_TEXTS.backToLogin}</Link>
      </footer>
    </main>
  )
}
