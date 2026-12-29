// Requirement 27 / UC-008: the reports list, by status (default: every still-open report).
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { errorInfo, getOnce } from '../../api/client.js'
import Alert from '../../components/Alert.jsx'
import PageLoader from '../../components/PageLoader.jsx'
import StatusPill from '../../components/admin/StatusPill.jsx'
import SqlPanel from '../../components/search/SqlPanel.jsx'
import { REPORTS_TEXTS as T } from '../../config/admin.js'
import { useMeta } from '../../hooks/useMeta.js'
import { formatDateTime } from '../../utils/format.js'

const PENDING = 'pending'
const ALL = 'all'

export default function AdminReportsPage() {
  const meta = useMeta()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || PENDING
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    getOnce('/admin/reports', { params: { status } })
      .then(({ data }) => {
        if (!alive) return
        setData(data)
        setError(null)
      })
      .catch((err) => alive && setError(errorInfo(err).message))
    return () => {
      alive = false
    }
  }, [status])

  const statuses = meta?.options.report_statuses || []
  const counts = data?.counts || {}
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const tabs = [
    { value: PENDING, label: T.pending, count: statuses.filter((s) => s.is_open).reduce((a, s) => a + (counts[s.value] || 0), 0) },
    ...statuses.map((s) => ({ value: s.value, label: s.label, count: counts[s.value] || 0 })),
    { value: ALL, label: T.all, count: total },
  ]
  const shown = data?.status === status ? data.reports : null

  return (
    <div className="admin-page">
      <div className="admin-title-row">
        <h2>{T.title}</h2>
      </div>

      <div className="tabs" role="tablist" aria-label={T.title}>
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={status === t.value}
            className={status === t.value ? 'tab active' : 'tab'}
            onClick={() => setParams(t.value === PENDING ? {} : { status: t.value })}
          >
            {t.label} {data && `(${t.count})`}
          </button>
        ))}
      </div>

      <Alert>{error}</Alert>
      {!shown && !error && <PageLoader />}

      {shown && shown.length === 0 && (
        <p className="empty-note" data-empty="reports">
          {status === PENDING ? T.emptyPending : T.empty}
        </p>
      )}

      {shown && shown.length > 0 && (
        <div className="table-wrap">
          <table className="admin-table reports-table">
            <thead>
              <tr>
                {T.columns.map((c, i) => (
                  <th key={i} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.report_id} data-report-id={r.report_id}>
                  <td>{r.report_id}</td>
                  <td className="nowrap">{formatDateTime(r.created_at)}</td>
                  <td>{r.reporter_name || r.reporter_username}</td>
                  <td>
                    {r.reported_name || r.reported_username}{' '}
                    {r.reported_blocked && <span className="pill pill-blocked">{T.blockedTag}</span>}
                  </td>
                  <td>{r.reason_value}</td>
                  <td>
                    <StatusPill status={r.status} />
                  </td>
                  <td>
                    <Link className="btn btn-small btn-outline" to={`/admin/reports/${r.report_id}`}>
                      {T.details}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {shown && data.sql && <SqlPanel sql={data.sql} total={shown.length} note={T.sqlNote} />}
    </div>
  )
}
