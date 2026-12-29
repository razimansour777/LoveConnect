// Previous / numbered pages / next. In RTL "הקודם" sits on the right.
import { PAGINATION_TEXTS as T } from '../../config/search.js'

export default function Pagination({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1)
  return (
    <nav className="pagination" aria-label={T.label}>
      <button type="button" className="page-btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        {T.prev}
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          className={p === page ? 'page-btn active' : 'page-btn'}
          aria-current={p === page ? 'page' : undefined}
          onClick={() => onPage(p)}
        >
          {p}
        </button>
      ))}
      <button type="button" className="page-btn" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
        {T.next}
      </button>
    </nav>
  )
}
