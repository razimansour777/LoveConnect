// Home for logged-in users (inside AppLayout): a greeting and, while the profile is incomplete, a reminder.
import { Link } from 'react-router-dom'
import { fill } from '../config/common.js'
import { HOME_TEXTS as T } from '../config/nav.js'
import { useAuth } from '../hooks/useAuth.js'
import { useMeta } from '../hooks/useMeta.js'
import { profileProgress } from '../utils/validate.js'

export default function HomePage() {
  const { user } = useAuth()
  const meta = useMeta()
  const progress = meta && profileProgress(user, meta)

  return (
    <div className="page-narrow">
      <section className="card">
        <h2>{fill(T.hello, { name: user.full_name || user.username })}</h2>
        <p className="muted">{T.intro}</p>
      </section>

      {!user.profile_complete && (
        <section className="card reminder-card">
          <h3>{T.incompleteTitle}</h3>
          {progress && (
            <p className="muted">
              {fill(T.progress, progress)}
            </p>
          )}
          <Link to="/profile" className="btn">
            {T.complete}
          </Link>
        </section>
      )}
    </div>
  )
}
