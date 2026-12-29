// Requirement 15: all my matches (from Matches), plus likes I received and have not answered yet.
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { errorInfo, getOnce } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import PageLoader from '../components/PageLoader.jsx'
import ReportButton from '../components/reports/ReportButton.jsx'
import SearchCard from '../components/search/SearchCard.jsx'
import SqlPanel from '../components/search/SqlPanel.jsx'
import { COMMON_TEXTS, fill } from '../config/common.js'
import { MATCHES_TEXTS as T } from '../config/matches.js'
import { useSocket } from '../hooks/useSocket.js'
import { useReportStatuses } from '../hooks/useReportStatuses.js'
import { displayName, formatDate } from '../utils/format.js'


const empty = { loading: true, data: null, error: null }

export default function MatchesPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'received' ? 'received' : 'matches'
  const { subscribe, receivedCount, refreshReceived } = useSocket()
  const [matches, setMatches] = useState(empty)
  const [received, setReceived] = useState(empty)
  const [receivedStatus, setReceivedStatus] = useState({})

  const loadMatches = useCallback(() => {
    getOnce('/matches')
      .then(({ data }) => setMatches({ loading: false, data, error: null }))
      .catch((err) => setMatches({ loading: false, data: null, error: errorInfo(err) }))
  }, [])

  const loadReceived = useCallback(() => {
    getOnce('/likes/received')
      .then(({ data }) => {
        setReceived({ loading: false, data, error: null })
        setReceivedStatus(Object.fromEntries(data.likes.map((l) => [l.user.user_id, 'liked_me'])))
      })
      .catch((err) => setReceived({ loading: false, data: null, error: errorInfo(err) }))
  }, [])

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  useEffect(() => {
    if (tab === 'received') loadReceived()
  }, [tab, loadReceived])

  // Live updates: a new match or a new like refreshes the lists.
  useEffect(
    () =>
      subscribe((n) => {
        if (n.notification_type === 'match') loadMatches()
        if (tab === 'received' && (n.notification_type === 'like' || n.notification_type === 'match')) loadReceived()
      }),
    [subscribe, tab, loadMatches, loadReceived],
  )

  function onReceivedStatus(userId, status) {
    setReceivedStatus((s) => ({ ...s, [userId]: status }))
    if (status === 'matched') {
      loadMatches()
      refreshReceived()
    }
  }

  const matchCount = matches.data?.total
  const setTab = (t) => setParams(t === 'received' ? { tab: 'received' } : {})

  return (
    <div className="matches-page">
      <h1 className="page-title">{T.title}</h1>

      <div className="tabs" role="tablist" aria-label={T.tabsLabel}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'matches'}
          className={tab === 'matches' ? 'tab active' : 'tab'}
          onClick={() => setTab('matches')}
        >
          {T.myMatches} {matchCount != null && `(${matchCount})`}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'received'}
          className={tab === 'received' ? 'tab active' : 'tab'}
          onClick={() => setTab('received')}
        >
          {fill(T.received, { n: receivedCount })}
        </button>
      </div>

      {tab === 'matches' ? (
        <MatchesTab state={matches} />
      ) : (
        <ReceivedTab state={received} statuses={receivedStatus} onStatus={onReceivedStatus} />
      )}
    </div>
  )
}

function MatchesTab({ state }) {
  const { loading, data, error } = state
  // "כבר דיווחת" state for the report button of every available match.
  const ids = data?.matches.filter((m) => !m.user.unavailable).map((m) => m.user.user_id) || []
  const [reported, markReported] = useReportStatuses(ids)
  if (loading) return <PageLoader />
  if (error) return <Alert>{error.message}</Alert>
  return (
    <>
      {data.total === 0 ? (
        <div className="card empty-state">
          <span className="heart" aria-hidden="true">
            ♥
          </span>
          <h2>{T.noMatchesTitle}</h2>
          <p className="muted">{T.noMatchesHint}</p>
          <Link to="/search" className="btn">
            {COMMON_TEXTS.toSearch}
          </Link>
        </div>
      ) : (
        <div className="results-grid">
          {data.matches.map((m) => (
            <MatchCard
              key={m.match_id}
              match={m}
              reported={reported[m.user.user_id]}
              onReported={() => markReported(m.user.user_id)}
            />
          ))}
        </div>
      )}
      {data.sql && <SqlPanel sql={data.sql} total={data.total} note={T.sqlNote} />}
    </>
  )
}

function MatchCard({ match, reported, onReported }) {
  const u = match.user
  if (u.unavailable) {
    return (
      <article className="card search-card match-card">
        <div className="search-card-photo">
          <span aria-hidden="true">🚫</span>
        </div>
        <div className="search-card-body">
          <h3>{T.unavailable}</h3>
          <p className="search-card-city">{fill(T.matchedOn, { date: formatDate(match.created_at) })}</p>
        </div>
      </article>
    )
  }
  const name = displayName(u)
  return (
    <article className="card search-card match-card">
      <div className="search-card-photo">
        {u.profile_image_url ? (
          <img src={u.profile_image_url} alt={fill(COMMON_TEXTS.photoAlt, { name })} loading="lazy" />
        ) : (
          <span className="heart" aria-hidden="true">
            ♥
          </span>
        )}
        <span className="match-badge">{T.badge}</span>
      </div>
      <div className="search-card-body">
        <h3>
          {name}
          {u.age != null && <span className="profile-age">, {u.age}</span>}
        </h3>
        <p className="search-card-city">📍 {u.location || COMMON_TEXTS.cityUnknown}</p>
        <p className="match-date">{fill(T.matchedOn, { date: formatDate(match.created_at) })}</p>
        <div className="search-card-actions">
          <Link to={`/users/${u.user_id}`} className="btn btn-small btn-outline">
            {COMMON_TEXTS.viewProfile}
          </Link>
          <Link to={`/chat/${match.match_id}`} className="btn btn-small btn-like">
            {COMMON_TEXTS.openChat}
          </Link>
        </div>
        <ReportButton userId={u.user_id} name={name} reported={reported} onReported={onReported} />
      </div>
    </article>
  )
}

function ReceivedTab({ state, statuses, onStatus }) {
  const { loading, data, error } = state
  if (loading) return <PageLoader />
  if (error) return <Alert>{error.message}</Alert>
  if (data.total === 0) {
    return (
      <div className="card empty-state">
        <span className="heart" aria-hidden="true">
          ♥
        </span>
        <h2>{T.noReceivedTitle}</h2>
        <p className="muted">{T.noReceivedHint}</p>
        <Link to="/search" className="btn">
          {COMMON_TEXTS.toSearch}
        </Link>
      </div>
    )
  }
  return (
    <div className="results-grid">
      {data.likes.map((l) => (
        <SearchCard
          key={l.like_id}
          user={l.user}
          status={statuses[l.user.user_id]}
          onStatus={(s) => onStatus(l.user.user_id, s)}
        />
      ))}
    </div>
  )
}
