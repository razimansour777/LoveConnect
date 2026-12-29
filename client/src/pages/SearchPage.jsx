// Requirements 10-11: list and filter potential users. The URL holds the applied filters,
// so reload / back / a shared link reproduce the same search.
// Like states come from a separate request (/api/likes/status), so the search SQL never changes.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { errorInfo, getOnce } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import PageLoader from '../components/PageLoader.jsx'
import FilterPanel from '../components/search/FilterPanel.jsx'
import Pagination from '../components/search/Pagination.jsx'
import SearchCard from '../components/search/SearchCard.jsx'
import SqlPanel from '../components/search/SqlPanel.jsx'
import { fill } from '../config/common.js'
import { SEARCH_TEXTS as T } from '../config/search.js'
import { useAuth } from '../hooks/useAuth.js'
import { useLikeStatuses } from '../hooks/useLikeStatuses.js'
import { useMetaStatus } from '../hooks/useMeta.js'
import { countActive, readFilters, toQuery } from '../utils/searchParams.js'

export default function SearchPage() {
  const { meta, error: metaError } = useMetaStatus()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const key = params.toString()
  const applied = readFilters(params)
  const sort = params.get('sort') || meta?.search.default_sort || ''
  // key = the query this result answers; while a new query loads, the previous results stay (dimmed).
  const [result, setResult] = useState({ key: null, data: null, error: null })
  const [panelOpen, setPanelOpen] = useState(false)

  const canLike = user?.account_type === 'user'
  const ids = result.data?.results.map((u) => u.user_id) || []
  const [statuses, setStatus] = useLikeStatuses(ids, canLike)

  useEffect(() => {
    const request = { cancelled: false } // set when the query changes or the page closes
    getOnce(`/search${key ? `?${key}` : ''}`)
      .then(({ data }) => !request.cancelled && setResult({ key, data, error: null }))
      .catch((err) => !request.cancelled && setResult({ key, data: null, error: errorInfo(err) }))
    return () => {
      request.cancelled = true
    }
  }, [key])

  if (metaError) return <Alert>{metaError}</Alert>
  if (!meta) return <PageLoader />

  function go(filters, nextSort, page) {
    setParams(toQuery(filters, nextSort === meta.search.default_sort ? '' : nextSort, page))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const apply = (filters) => {
    setPanelOpen(false)
    go(filters, sort, 1)
  }
  const reset = () => {
    setPanelOpen(false)
    setParams({})
  }

  const loading = result.key !== key
  const { data } = result
  const error = loading ? null : result.error
  const active = countActive(applied)

  return (
    <div className="search-page">
      <h1 className="page-title">{T.title}</h1>

      <button
        type="button"
        className="btn btn-outline filter-toggle"
        aria-expanded={panelOpen}
        aria-controls="filter-panel"
        onClick={() => setPanelOpen((o) => !o)}
      >
        {panelOpen ? T.closeFilters : fill(T.openFilters, { active })}
      </button>

      <div className="search-layout">
        <aside id="filter-panel" className={panelOpen ? 'card filter-panel open' : 'card filter-panel'}>
          <h2>{T.filterTitle}</h2>
          <FilterPanel key={key} meta={meta} initial={applied} onApply={apply} onReset={reset} />
        </aside>

        <section className="search-results" aria-live="polite" aria-busy={loading}>
          <div className="results-head">
            <p className="results-count">
              {data ? (
                <>
                  {T.found} <strong>{data.total}</strong> {T.users}
                  {data.total_pages > 1 && fill(T.pageOf, { page: data.page, pages: data.total_pages })}
                </>
              ) : (
                ' '
              )}
            </p>
            <label className="sort-select">
              <span>{T.sort}</span>
              <select value={sort} onChange={(e) => go(applied, e.target.value, 1)}>
                {meta.search.sorts.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <div className="card">
              <Alert>{error.message}</Alert>
              <button type="button" className="btn btn-outline" onClick={reset}>
                {T.clearFilters}
              </button>
            </div>
          )}

          {loading && !data && <PageLoader />}

          {data && data.total === 0 && (
            <div className="card empty-state">
              <span className="heart" aria-hidden="true">
                ♥
              </span>
              <h2>{T.emptyTitle}</h2>
              <p className="muted">{T.emptyHint}</p>
              <button type="button" className="btn" onClick={reset}>
                {T.clearFilters}
              </button>
            </div>
          )}

          {data && data.total > 0 && (
            <>
              <div className={loading ? 'results-grid loading' : 'results-grid'}>
                {data.results.map((u) => (
                  <SearchCard
                    key={u.user_id}
                    user={u}
                    status={statuses[u.user_id]}
                    onStatus={canLike ? (s) => setStatus(u.user_id, s) : undefined}
                  />
                ))}
              </div>
              <Pagination page={data.page} totalPages={data.total_pages} onPage={(p) => go(applied, sort, p)} />
            </>
          )}

          {data?.sql && <SqlPanel sql={data.sql} total={data.total} />}
        </section>
      </div>
    </div>
  )
}
