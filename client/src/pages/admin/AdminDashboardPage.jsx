// Requirement 23 / UC-009: registered users, online users, today's messages, matches (+ blocked, open reports),
// and an optional date range (F6.4) kept in the URL: /admin?from=2026-11-01&to=2026-11-06
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { errorInfo, getOnce } from '../../api/client.js'
import Alert from '../../components/Alert.jsx'
import PageLoader from '../../components/PageLoader.jsx'
import TileSql from '../../components/admin/TileSql.jsx'
import { ADMIN_TEXTS, DASHBOARD_TEXTS as T, fillText } from '../../config/admin.js'
import { useAuth } from '../../hooks/useAuth.js'
import { formatDate } from '../../utils/format.js'

export default function AdminDashboardPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const from = params.get('from') || ''
  const to = params.get('to') || ''
  const [form, setForm] = useState({ from, to })
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(null) // { key, message }: the error belongs to one request
  const [version, setVersion] = useState(0)
  const requestKey = `${from}|${to}|${version}`

  useEffect(() => {
    let alive = true
    getOnce('/admin/stats', { params: { from: from || undefined, to: to || undefined }, version })
      .then(({ data }) => alive && setData(data))
      .catch((err) => alive && setFailed({ key: `${from}|${to}|${version}`, message: errorInfo(err).message }))
    return () => {
      alive = false
    }
  }, [from, to, version])

  // A new request (other dates or "רענון") hides the previous error, as before.
  const error = failed?.key === requestKey ? failed.message : null

  function apply(e) {
    e.preventDefault()
    const next = {}
    if (form.from) next.from = form.from
    if (form.to) next.to = form.to
    setParams(next)
  }

  function clear() {
    setForm({ from: '', to: '' })
    setParams({})
  }

  const range = data?.range

  return (
    <div className="admin-page">
      <div className="admin-title-row">
        <div>
          <h2>{T.title}</h2>
          <p className="muted">{fillText(T.hello, { name: user.full_name || user.username })}</p>
        </div>
        <button type="button" className="btn btn-small btn-outline" onClick={() => setVersion((v) => v + 1)}>
          {ADMIN_TEXTS.refresh}
        </button>
      </div>

      <Alert>{error}</Alert>
      {!data && !error && <PageLoader />}

      {data && (
        <section className="stat-grid admin-stats" aria-label={T.title}>
          {T.totals.map((t) => {
            const item = t.key === 'online_users' ? data.online_users : data.totals[t.key]
            return (
              <div className="stat" key={t.key} data-stat={t.key}>
                <strong>{item.value}</strong>
                <span>{t.link ? <Link to={t.link}>{t.label}</Link> : t.label}</span>
                {t.sub && <small className="stat-sub">{fillText(t.sub, data.breakdown)}</small>}
                {t.key === 'online_users' ? <small className="stat-sub">{T.onlineNoSql}</small> : <TileSql sql={item.sql} />}
              </div>
            )
          })}
        </section>
      )}

      <section className="card admin-card" aria-labelledby="range-title">
        <h3 id="range-title">{T.rangeTitle}</h3>
        <p className="muted">{T.rangeIntro}</p>
        <form className="filter-row" onSubmit={apply} noValidate>
          <label className="field">
            <span>{T.from}</span>
            <input type="date" value={form.from} onChange={(e) => setForm((f) => ({ ...f, from: e.target.value }))} />
          </label>
          <label className="field">
            <span>{T.to}</span>
            <input type="date" value={form.to} onChange={(e) => setForm((f) => ({ ...f, to: e.target.value }))} />
          </label>
          <button type="submit" className="btn btn-small">
            {T.apply}
          </button>
          {(from || to) && (
            <button type="button" className="btn btn-small btn-outline" onClick={clear}>
              {T.clear}
            </button>
          )}
        </form>

        {range && (
          <>
            <p className="range-caption">
              {fillText(T.rangeOf, {
                from: range.from ? formatDate(range.from) : T.open,
                to: range.to ? formatDate(range.to) : T.open,
              })}
            </p>
            {range.no_data ? (
              <p className="empty-note" data-empty="range">
                {ADMIN_TEXTS.noData}
              </p>
            ) : (
              <div className="stat-grid">
                {T.rangeItems.map((r) => (
                  <div className="stat" key={r.key} data-range-stat={r.key}>
                    <strong>{range.items[r.key].value}</strong>
                    <span>{r.label}</span>
                    <TileSql sql={range.items[r.key].sql} />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
