// The register form on /auth (UC-001). Checks the fields with the server's rules,
// then hands the new user to AuthPage, which prefills the login card.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorInfo } from '../../api/client.js'
import { REGISTER_TEXTS as T } from '../../config/auth.js'
import { COMMON_TEXTS, FIELD_LABELS as F } from '../../config/common.js'
import { useAuth } from '../../hooks/useAuth.js'
import { errorText, useMeta } from '../../hooks/useMeta.js'
import { checkRegister } from '../../utils/validate.js'
import Alert from '../Alert.jsx'
import FieldIcon from './FieldIcon.jsx'

const EMPTY = {
  full_name: '',
  username: '',
  email: '',
  gender: '',
  password: '',
  confirm_password: '',
  terms: false,
}

export default function RegisterCard({ onRegistered }) {
  const meta = useMeta()
  const { register } = useAuth()
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState(null) // { code, message }
  const [busy, setBusy] = useState(false)

  const set = (name) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [name]: value }))
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    const code = meta && checkRegister(form, meta)
    if (code) return setError({ code, message: errorText(meta, code) })

    setBusy(true)
    try {
      const data = await register(form)
      setForm(EMPTY)
      onRegistered(data.user, data.message)
    } catch (err) {
      setError(errorInfo(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card auth-card" aria-labelledby="register-title">
      <h2 id="register-title">{T.title}</h2>
      <Alert>
        {error && (
          <>
            {error.message}
            {error.code === 'EMAIL_TAKEN' && (
              <>
                {' '}
                <Link to={`/forgot-password?email=${encodeURIComponent(form.email.trim())}`}>{T.forgot}</Link>
              </>
            )}
          </>
        )}
      </Alert>

      <form className="form" onSubmit={onSubmit} noValidate>
        <label className="field">
          <span>{F.fullName}</span>
          <span className="field-control">
            <FieldIcon name="user" />
            <input autoComplete="name" value={form.full_name} onChange={set('full_name')} />
          </span>
        </label>

        <div className="form-grid">
          <label className="field">
            <span>{F.username}</span>
            <span className="field-control">
              <FieldIcon name="at" />
              <input dir="ltr" autoComplete="username" value={form.username} onChange={set('username')} />
            </span>
          </label>
          <label className="field">
            <span>{F.gender}</span>
            <span className="field-control">
              <FieldIcon name="people" />
              <select value={form.gender} onChange={set('gender')}>
                <option value="">{COMMON_TEXTS.select}</option>
                {meta?.options.genders.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </span>
          </label>
        </div>

        <label className="field">
          <span>{F.email}</span>
          <span className="field-control">
            <FieldIcon name="mail" />
            <input type="email" dir="ltr" autoComplete="email" value={form.email} onChange={set('email')} />
          </span>
        </label>

        <div className="form-grid">
          <label className="field">
            <span>{F.password}</span>
            <span className="field-control">
              <FieldIcon name="lock" />
              <input
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={form.password}
                onChange={set('password')}
              />
            </span>
          </label>
          <label className="field">
            <span>{F.confirmPassword}</span>
            <span className="field-control">
              <FieldIcon name="lock" />
              <input
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={form.confirm_password}
                onChange={set('confirm_password')}
              />
            </span>
          </label>
        </div>
        <p className="hint">{F.passwordHint}</p>

        <label className="checkbox">
          <input type="checkbox" checked={form.terms} onChange={set('terms')} />
          <span>{T.terms}</span>
        </label>

        <button className="btn" type="submit" disabled={busy}>
          {busy ? T.busy : T.submit}
        </button>
      </form>
    </section>
  )
}
