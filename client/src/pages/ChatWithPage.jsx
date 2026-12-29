// /chat/with/:userId -> the chat of my match with that user, or "only with a match" (requirement 16).
// Used by buttons that only know the user id (search cards, profiles).
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorInfo, getOnce } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import PageLoader from '../components/PageLoader.jsx'
import { CHAT_TEXTS } from '../config/chat.js'

export default function ChatWithPage() {
  const { userId } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    getOnce(`/chats/with/${encodeURIComponent(userId)}`)
      .then(({ data }) => alive && navigate(`/chat/${data.match_id}`, { replace: true }))
      .catch((err) => alive && setError(errorInfo(err).message))
    return () => {
      alive = false
    }
  }, [userId, navigate])

  if (!error) return <PageLoader />
  return (
    <div className="page-narrow">
      <div className="card empty-state">
        <span className="heart" aria-hidden="true">
          ♥
        </span>
        <Alert>{error}</Alert>
        <Link to="/matches" className="btn">
          {CHAT_TEXTS.toMatches}
        </Link>
      </div>
    </div>
  )
}
