// Requirement 27 / UC-008: one report's details and its handling: approve (resolved, optionally blocking
// the reported user in the same step), reject (dismissed) or mark as reviewing. Closed reports are read-only.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { errorInfo, getOnce } from '../../api/client.js'
import Alert from '../../components/Alert.jsx'
import PageLoader from '../../components/PageLoader.jsx'
import StatusPill from '../../components/admin/StatusPill.jsx'
import { REPORTS_TEXTS as T, fillText } from '../../config/admin.js'
import { errorText, useMetaStatus } from '../../hooks/useMeta.js'
import { formatDateTime } from '../../utils/format.js'

const person = (name, username) => (
  <>
    {name || username} <bdi dir="ltr">@{username}</bdi>
  </>
)

export default function AdminReportPage() {
  const { id } = useParams()
  const { meta, error: metaError } = useMetaStatus()
  const [report, setReport] = useState(null)
  const [error, setError] = useState(null)
  const [notes, setNotes] = useState('')
  const [blockUser, setBlockUser] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState(null)
  const [success, setSuccess] = useState(null)

  useEffect(() => {
    let alive = true
    getOnce(`/admin/reports/${id}`)
      .then(({ data }) => {
        if (!alive) return
        setReport(data.report)
        setNotes(data.report.admin_notes || '')
      })
      .catch((err) => alive && setError(errorInfo(err).message))
    return () => {
      alive = false
    }
  }, [id])

  const max = meta?.validation.report.admin_notes_max_length

  async function handle(status) {
    setFormError(null)
    setSuccess(null)
    const closing = status !== 'reviewing'
    if (closing && !notes.trim()) return setFormError(errorText(meta, 'ADMIN_NOTES_REQUIRED'))
    if (max && [...notes.trim()].length > max) return setFormError(errorText(meta, 'ADMIN_NOTES_TOO_LONG'))
    setBusy(true)
    try {
      const { data } = await api.patch(`/admin/reports/${id}`, {
        status,
        admin_notes: notes.trim() || undefined,
        block_user: status === 'resolved' && blockUser ? true : undefined,
      })
      setReport((r) => ({ ...r, ...data.report }))
      setBlockUser(false)
      setSuccess(data.message)
    } catch (err) {
      setFormError(errorInfo(err).message)
    } finally {
      setBusy(false)
    }
  }

  if (error || metaError) {
    return (
      <div className="admin-page">
        <Link to="/admin/reports">{T.back}</Link>
        <Alert>{error || metaError}</Alert>
      </div>
    )
  }
  if (!report || !meta) return <PageLoader />

  const reportedName = report.reported_name || report.reported_username

  return (
    <div className="admin-page">
      <Link to="/admin/reports">{T.back}</Link>
      <div className="admin-title-row">
        <h2>{fillText(T.reportTitle, { id: report.report_id })}</h2>
        <StatusPill status={report.status} />
      </div>

      <Alert type="success">{success}</Alert>

      <section className="card admin-card">
        <dl className="report-facts">
          <dt>{T.reporter}</dt>
          <dd>{person(report.reporter_name, report.reporter_username)}</dd>
          <dt>{T.reported}</dt>
          <dd>
            {person(report.reported_name, report.reported_username)}{' '}
            {report.reported_blocked && <span className="pill pill-blocked">{T.blockedTag}</span>}
            {report.reported_reports && (
              <div className="muted">{fillText(T.otherReports, report.reported_reports)}</div>
            )}
          </dd>
          <dt>{T.reason}</dt>
          <dd>{report.reason_value}</dd>
          <dt>{T.reasonDetails}</dt>
          <dd>{report.reason_details || <span className="muted">{T.noDetails}</span>}</dd>
          <dt>{T.createdAt}</dt>
          <dd>{formatDateTime(report.created_at)}</dd>
          {!report.is_open && (
            <>
              <dt>{T.adminNotes}</dt>
              <dd data-field="admin_notes">{report.admin_notes}</dd>
              <dt>{T.resolvedAt}</dt>
              <dd>{formatDateTime(report.resolved_at)}</dd>
            </>
          )}
        </dl>
      </section>

      {report.is_open ? (
        <section className="card admin-card" aria-labelledby="handle-title">
          <h3 id="handle-title">{T.handleTitle}</h3>
          <div className="form">
            <label className="field">
              <span>
                {T.notesLabel} <span className="counter-inline">{T.notesRequired}</span>
              </span>
              <textarea
                rows={3}
                dir="auto"
                maxLength={max}
                placeholder={T.notesPlaceholder}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <span className="counter">
                {[...notes].length}/{max}
              </span>
            </label>
            {report.reported_blocked ? (
              <p className="muted">{fillText(T.alreadyBlocked, { name: reportedName })}</p>
            ) : (
              <label className="checkbox-row">
                <input type="checkbox" checked={blockUser} onChange={(e) => setBlockUser(e.target.checked)} />
                {fillText(T.blockAlso, { name: reportedName })}
              </label>
            )}
            <Alert>{formError}</Alert>
            <div className="button-row">
              <button type="button" className="btn" disabled={busy} onClick={() => handle('resolved')}>
                {busy ? T.saving : T.approve}
              </button>
              <button type="button" className="btn btn-outline btn-danger" disabled={busy} onClick={() => handle('dismissed')}>
                {T.reject}
              </button>
              {report.status === 'open' && (
                <button type="button" className="btn btn-outline" disabled={busy} onClick={() => handle('reviewing')}>
                  {T.reviewing}
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <p className="empty-note">{T.closed}</p>
      )}
    </div>
  )
}
