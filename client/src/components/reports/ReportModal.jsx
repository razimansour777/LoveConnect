// UC-006 report form: a reason from options.report_reasons, optional details (required for "אחר"),
// "שלח דיווח" -> POST /api/reports -> success state "דיווח נשלח בהצלחה".
// onReported() runs after a saved report, and also when the server says I already reported this user.
// Rendered into <body>: the cards that open it have transforms, which would trap a fixed backdrop inside them.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import api, { errorInfo } from '../../api/client.js'
import Alert from '../Alert.jsx'
import PageLoader from '../PageLoader.jsx'
import { REPORT_TEXTS } from '../../config/reports.js'
import { fill } from '../../config/chat.js'
import { errorText, useMetaStatus } from '../../hooks/useMeta.js'

export default function ReportModal({ userId, name, onClose, onReported }) {
  const { meta, error: metaError } = useMetaStatus()
  const dialogRef = useRef(null)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const rules = meta?.validation.report
  const required = !!rules?.details_required_for.includes(reason)

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (!reason || (required && !details.trim())) return setError(errorText(meta, 'EMPTY_REPORT_REASON'))
    if ([...details.trim()].length > rules.details_max_length) return setError(errorText(meta, 'REPORT_DETAILS_TOO_LONG'))
    setBusy(true)
    try {
      const { data } = await api.post('/reports', { reported_id: userId, reason, details: details.trim() || undefined })
      setSuccess(data.message)
      onReported()
    } catch (err) {
      const info = errorInfo(err)
      if (info.code === 'ALREADY_REPORTED') onReported()
      setError(info.message)
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className="modal-backdrop" onClick={() => !busy && onClose()}>
      <div
        className="modal report-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        tabIndex={-1}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="report-title">{fill(REPORT_TEXTS.title, { name })}</h2>
        {success ? (
          <>
            <Alert type="success">{success}</Alert>
            <p className="muted">{REPORT_TEXTS.successNote}</p>
            <div className="modal-buttons">
              <button type="button" className="btn" onClick={onClose}>
                {REPORT_TEXTS.close}
              </button>
            </div>
          </>
        ) : metaError ? (
          <Alert>{metaError}</Alert>
        ) : !meta ? (
          <PageLoader />
        ) : (
          <form className="form report-form" onSubmit={submit} noValidate>
            <p className="muted">{REPORT_TEXTS.intro}</p>
            <fieldset className="field fieldset">
              <legend>{REPORT_TEXTS.reasonLegend}</legend>
              <div className="report-reasons">
                {meta.options.report_reasons.map((r) => (
                  <label key={r.value} className={reason === r.value ? 'radio-pill on' : 'radio-pill'}>
                    <input
                      type="radio"
                      name="report-reason"
                      value={r.value}
                      checked={reason === r.value}
                      onChange={() => setReason(r.value)}
                    />
                    {r.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="field">
              <span>
                {REPORT_TEXTS.details}{' '}
                <span className="counter-inline">
                  {required ? REPORT_TEXTS.detailsRequired : REPORT_TEXTS.detailsOptional}
                </span>
              </span>
              <textarea
                rows={3}
                dir="auto"
                maxLength={rules.details_max_length}
                placeholder={REPORT_TEXTS.detailsPlaceholder}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
              <span className="counter">
                {[...details].length}/{rules.details_max_length}
              </span>
            </label>
            <Alert>{error}</Alert>
            <div className="modal-buttons">
              <button type="submit" className="btn" disabled={busy}>
                {busy ? REPORT_TEXTS.sending : REPORT_TEXTS.submit}
              </button>
              <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
                {REPORT_TEXTS.cancel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  )
}
