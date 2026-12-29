// Public system status (/status): is the API server up, is the database connected, how many users.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/client.js'
import Logo from '../components/Logo.jsx'
import { fill } from '../config/common.js'
import { STATUS_TEXTS as T } from '../config/status.js'

// GET /api/health -> { server, db, users } for the page. Never throws.
async function fetchHealth() {
  try {
    const { data } = await api.get('/health')
    return { server: true, ...data }
  } catch (err) {
    // 503 means the server answered but the DB is down; no response means the server is down.
    if (err.response?.data) return { server: true, ...err.response.data }
    return { server: false, db: false, error: T.serverDown }
  }
}

export default function StatusPage() {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    fetchHealth().then((s) => {
      if (!alive) return
      setStatus(s)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [])

  // "בדיקה מחדש" button.
  async function checkHealth() {
    setLoading(true)
    setStatus(await fetchHealth())
    setLoading(false)
  }

  return (
    <main className="page center-page">
      <Logo />

      <section className="card status-card" aria-live="polite">
        <h2>{T.title}</h2>

        <div className="status-row">
          <span>{T.server}</span>
          <StatusValue loading={loading} ok={status?.server} okText={T.serverOk} badText={T.serverBad} />
        </div>
        <div className="status-row">
          <span>{T.db}</span>
          <StatusValue loading={loading} ok={status?.db} okText={T.dbOk} badText={T.dbBad} />
        </div>
        <div className="status-row">
          <span>{T.users}</span>
          <strong>{loading ? '...' : status?.db ? status.users : '-'}</strong>
        </div>

        {!loading && status?.error && <p className="status-error">{fill(T.error, { error: status.error })}</p>}

        <button className="btn" onClick={checkHealth} disabled={loading}>
          {loading ? T.checking : T.recheck}
        </button>
      </section>

      <footer className="page-footer">
        <Link to="/auth">{T.toLogin}</Link>
      </footer>
    </main>
  )
}

function StatusValue({ loading, ok, okText, badText }) {
  if (loading) return <span>...</span>
  return <span className={ok ? 'status-ok' : 'status-bad'}>{ok ? okText : badText}</span>
}
