// Edit my profile: details, interests and profile image, with a completion bar.
// New users land here after their first login (?welcome=1).
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import api, { errorInfo } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import PageLoader from '../components/PageLoader.jsx'
import ImageUploader from '../components/profile/ImageUploader.jsx'
import { COMMON_TEXTS, FIELD_LABELS as F, fill } from '../config/common.js'
import { PROFILE_TEXTS as T } from '../config/profile.js'
import { useAuth } from '../hooks/useAuth.js'
import { errorText, useMetaStatus } from '../hooks/useMeta.js'
import { checkProfile, profileProgress } from '../utils/validate.js'

function formFrom(user) {
  return {
    full_name: user.full_name || '',
    age: user.age != null ? String(user.age) : '',
    gender: user.gender || '',
    location: user.location || '',
    bio: user.bio || '',
    interests: user.interests || [],
  }
}

export default function ProfilePage() {
  const { meta, error: metaError } = useMetaStatus()
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [form, setForm] = useState(() => formFrom(user))
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [busy, setBusy] = useState(false)

  if (metaError) return <Alert>{metaError}</Alert>
  if (!meta) return <PageLoader />

  const v = meta.validation
  const welcome = params.get('welcome') === '1' && !user.profile_complete
  const { done, total } = profileProgress(user, meta)
  const percent = Math.round((done / total) * 100)

  const set = (name) => (e) => {
    setForm((f) => ({ ...f, [name]: e.target.value }))
    setSuccess(null)
  }

  function toggleInterest(value) {
    setSuccess(null)
    setForm((f) => {
      const has = f.interests.includes(value)
      if (!has && f.interests.length >= v.interests.max_count) return f
      return { ...f, interests: has ? f.interests.filter((i) => i !== value) : [...f.interests, value] }
    })
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    const code = checkProfile(form, meta)
    if (code) return setError(errorText(meta, code))

    setBusy(true)
    try {
      const { data } = await api.put('/profile/me', { ...form, age: Number(form.age) })
      updateUser(data.user)
      setForm(formFrom(data.user))
      setSuccess(data.message)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-narrow">
      {welcome && (
        <div className="card welcome-card">
          <h2>{T.welcomeTitle}</h2>
          <p>{T.welcomeText}</p>
          <button type="button" className="link-button" onClick={() => navigate('/')}>
            {T.later}
          </button>
        </div>
      )}

      <section className="card progress-card" aria-label={T.progressLabel}>
        <div className="progress-head">
          <strong>{user.profile_complete ? T.progressDone : T.progressLabel}</strong>
          <span>
            {fill(T.progressCount, { done, total })}
          </span>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="progress-bar" style={{ width: `${percent}%` }} />
        </div>
      </section>

      <section className="card form-card" aria-labelledby="photo-title">
        <h2 id="photo-title">{T.photoTitle}</h2>
        <ImageUploader />
      </section>

      <section className="card form-card" aria-labelledby="details-title">
        <div className="card-title-row">
          <h2 id="details-title">{T.detailsTitle}</h2>
          <Link to="/profile/preview">{T.previewLink}</Link>
        </div>
        <Alert type="success">{success}</Alert>
        <Alert>{error}</Alert>

        <form className="form" onSubmit={onSubmit} noValidate>
          <label className="field">
            <span>{F.fullName}</span>
            <input autoComplete="name" value={form.full_name} onChange={set('full_name')} />
          </label>

          <div className="form-grid form-grid-3">
            <label className="field">
              <span>{F.age}</span>
              <input
                type="number"
                inputMode="numeric"
                min={v.age.min}
                max={v.age.max}
                value={form.age}
                onChange={set('age')}
              />
            </label>
            <label className="field">
              <span>{F.gender}</span>
              <select value={form.gender} onChange={set('gender')}>
                <option value="">{COMMON_TEXTS.select}</option>
                {meta.options.genders.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{F.city}</span>
              <select value={form.location} onChange={set('location')}>
                <option value="">{COMMON_TEXTS.select}</option>
                {meta.options.cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="field">
            <span>{F.bio}</span>
            <textarea rows={4} maxLength={v.bio.max_length} value={form.bio} onChange={set('bio')} />
            <span className="counter">
              {form.bio.length}/{v.bio.max_length}
            </span>
          </label>

          <fieldset className="field fieldset">
            <legend>
              {F.interests}{' '}
              <span className="counter-inline">
                ({form.interests.length}/{v.interests.max_count})
              </span>
            </legend>
            <div className="chips">
              {meta.options.interests.map((i) => {
                const on = form.interests.includes(i.value)
                const full = !on && form.interests.length >= v.interests.max_count
                return (
                  <button
                    key={i.value}
                    type="button"
                    className={on ? 'chip chip-on' : 'chip'}
                    aria-pressed={on}
                    disabled={full}
                    onClick={() => toggleInterest(i.value)}
                  >
                    {i.label}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <button className="btn" type="submit" disabled={busy}>
            {busy ? COMMON_TEXTS.saving : T.save}
          </button>
        </form>
      </section>
    </div>
  )
}
