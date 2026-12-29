// A report status (options.report_statuses) as a colored pill: open / reviewing / resolved / dismissed.
import { useMeta } from '../../hooks/useMeta.js'

export default function StatusPill({ status }) {
  const meta = useMeta()
  const label = meta?.options.report_statuses.find((s) => s.value === status)?.label || status
  return (
    <span className={`pill pill-${status}`} data-status={status}>
      {label}
    </span>
  )
}
