// The SQL behind one dashboard number (show_sql), folded under the number. Display only.
import { ADMIN_TEXTS } from '../../config/admin.js'

export default function TileSql({ sql }) {
  if (!sql) return null
  return (
    <details className="tile-sql">
      <summary>{ADMIN_TEXTS.sql}</summary>
      <pre dir="ltr">{sql}</pre>
    </details>
  )
}
