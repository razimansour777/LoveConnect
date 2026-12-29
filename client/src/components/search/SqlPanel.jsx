// Shows the SQL the server ran (display only, never executed from here), for checking in phpMyAdmin.
import { useState } from 'react'
import { SQL_PANEL_TEXTS as T } from '../../config/search.js'

export default function SqlPanel({ sql, total, note = T.defaultNote }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(sql)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <details className="card sql-panel">
      <summary>{T.title}</summary>
      <p className="muted">{note.replace('{total}', total)}</p>
      <pre dir="ltr">{sql}</pre>
      <button type="button" className="btn btn-small btn-outline" onClick={copy}>
        {copied ? T.copied : T.copy}
      </button>
    </details>
  )
}
