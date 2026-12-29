// "דווח על משתמש" (requirement 28). reported = true when I already have an open report on this user
// (from useReportStatuses), then the button is replaced by "✓ דיווחת על משתמש זה".
import { useState } from 'react'
import ReportModal from './ReportModal.jsx'
import { REPORT_TEXTS } from '../../config/reports.js'

export default function ReportButton({ userId, name, reported, onReported }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      {reported ? (
        <span className="report-button report-done" title={REPORT_TEXTS.reportedTitle}>
          {REPORT_TEXTS.reported}
        </span>
      ) : (
        <button type="button" className="report-button" onClick={() => setOpen(true)}>
          🚩 {REPORT_TEXTS.button}
        </button>
      )}
      {open && <ReportModal userId={userId} name={name} onClose={() => setOpen(false)} onReported={onReported} />}
    </>
  )
}
