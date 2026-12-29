// Requirement 29 (view): Activity_Logs of every user and admin, newest first, with the F6.17 filters
// (user, date range, action type) and paging, all kept in the URL: /admin/logs?action_type=like&page=2
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { errorInfo, getOnce } from '../../api/client.js'
import Alert from '../../components/Alert.jsx'
import PageLoader from '../../components/PageLoader.jsx'
import SqlPanel from '../../components/search/SqlPanel.jsx'
import { ADMIN_TEXTS, LOGS_TEXTS as T, fillText } from '../../config/admin.js'
import { useMeta } from '../../hooks/useMeta.js'

const FILTERS = ['user_id', 'from', 'to', 'action_type']

// Loopback addresses (the local demo) get a Hebrew note; any other IP is shown as is.
const LOOPBACK = new Set(['::1', '127.0.0.1', '::ffff:127.0.0.1'])
const showIp = (ip) => (LOOPBACK.has(ip) ? `${ip} (${T.localIp})` : ip)
const NO_USER = 'none'

const readFilters = (params) => Object.fromEntries(FILTERS.map((k) => [k, params.get(k) || '']))

export default function AdminLogsPage() {
  const meta = useMeta()
  const [params, setParams] = useSearchParams()
  const applied = readFilters(params)
  const page = Number(params.get('page')) || 1
  const key = params.toString()
  const [form, setForm] = useState(applied)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    getOnce(`/admin/logs${key ? `?${key}` : ''}`)
      .then(({ data }) => {
        if (!alive) return
        setData(data)
        setError(null)
      })
      .catch((err) => alive && setError(errorInfo(err).message))
    return () => {
      alive = false
    }
  }, [key])

  function go(filters, nextPage = 1) {
    const next = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))
    if (nextPage > 1) next.page = String(nextPage)
    setParams(next)
  }

  function apply(e) {
    e.preventDefault()
    go(form)
  }

  function clear() {
    const empty = readFilters(new URLSearchParams())
    setForm(empty)
    go(empty)
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const actionLabel = (v) => meta?.options.action_types.find((a) => a.value === v)?.label || v
  const anyFilter = FILTERS.some((k) => applied[k])

  return (
    <div className="admin-page">
      <div className="admin-title-row">
        <h2>{T.title}</h2>
      </div>

      <form className="card admin-card filter-row" onSubmit={apply} noValidate>
        <label className="field">
          <span>{T.user}</span>
          <select value={form.user_id} onChange={set('user_id')}>
            <option value="">{T.allUsers}</option>
            <option value={NO_USER}>{T.noUser}</option>
            {(data?.users || []).map((u) => (
              <option key={u.user_id} value={String(u.user_id)}>
                {u.user_id} · {u.full_name || u.username}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{T.from}</span>
          <input type="date" value={form.from} onChange={set('from')} />
        </label>
        <label className="field">
          <span>{T.to}</span>
          <input type="date" value={form.to} onChange={set('to')} />
        </label>
        <label className="field">
          <span>{T.action}</span>
          <select value={form.action_type} onChange={set('action_type')}>
            <option value="">{T.allActions}</option>
            {(meta?.options.action_types || []).map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-small">
          {T.apply}
        </button>
        {anyFilter && (
          <button type="button" className="btn btn-small btn-outline" onClick={clear}>
            {T.clear}
          </button>
        )}
      </form>

      <Alert>{error}</Alert>
      {!data && !error && <PageLoader />}

      {data && (
        <>
          <p className="count-line" data-total={data.total}>
            {fillText(T.total, { total: data.total, page: data.page, pages: Math.max(data.total_pages, 1) })}
          </p>
          {data.logs.length === 0 ? (
            <p className="empty-note" data-empty="logs">
              {ADMIN_TEXTS.noData}
            </p>
          ) : (
            <div className="table-wrap">
              <table className="admin-table logs-table">
                <thead>
                  <tr>
                    {T.columns.map((c) => (
                      <th key={c} scope="col">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.logs.map((l) => (
                    <tr key={l.log_id} data-log-id={l.log_id} data-action={l.action_type}>
                      <td>{l.log_id}</td>
                      <td className="nowrap">{l.created_at}</td>
                      <td>
                        {l.user_id ? (
                          <>
                            {l.user_name} <span className="muted">#{l.user_id}</span>
                          </>
                        ) : (
                          <span className="muted">{ADMIN_TEXTS.deletedUser}</span>
                        )}
                      </td>
                      <td title={l.action_type}>{actionLabel(l.action_type)}</td>
                      <td className="ltr nowrap">{showIp(l.ip_address)}</td>
                      <td>
                        {l.action_details == null ? (
                          T.noDetails
                        ) : (
                          <details className="log-details">
                            <summary>{T.details}</summary>
                            <pre dir="ltr">
                              {typeof l.action_details === 'string' ? l.action_details : JSON.stringify(l.action_details, null, 2)}
                            </pre>
                          </details>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.total_pages > 1 && (
            <nav className="pager" aria-label={T.title}>
              <button type="button" className="page-btn" disabled={page <= 1} onClick={() => go(applied, page - 1)}>
                {T.prev}
              </button>
              <span>
                {data.page} / {data.total_pages}
              </span>
              <button
                type="button"
                className="page-btn"
                disabled={page >= data.total_pages}
                onClick={() => go(applied, page + 1)}
              >
                {T.next}
              </button>
            </nav>
          )}
          {data.sql && <SqlPanel sql={data.sql} total={data.total} note={T.sqlNote} />}
        </>
      )}
    </div>
  )
}
