// The dedicated like button (requirement 12). status: 'none' | 'liked' | 'liked_me' | 'matched' | undefined (loading).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import api, { errorInfo } from '../../api/client.js'
import { COMMON_TEXTS } from '../../config/common.js'
import { LIKE_TEXTS as T } from '../../config/matches.js'
import { useSocket } from '../../hooks/useSocket.js'
import { displayName } from '../../utils/format.js'

export default function LikeButton({ userId, status, onStatus, compact = false }) {
  const { showMatch, refreshReceived } = useSocket()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { type, text }

  async function like() {
    setBusy(true)
    setMsg(null)
    try {
      const { data } = await api.post('/likes', { receiver_id: userId })
      if (data.status === 'matched') {
        onStatus('matched')
        refreshReceived()
        showMatch({
          match_id: data.match.match_id,
          user_id: data.match.user.user_id,
          user_name: displayName(data.match.user),
          profile_image_url: data.match.user.profile_image_url,
        })
      } else {
        onStatus('liked')
        setMsg({ type: 'success', text: data.message })
      }
    } catch (err) {
      const info = errorInfo(err)
      if (info.code === 'ALREADY_LIKED') onStatus('liked')
      setMsg({ type: 'error', text: info.message })
    } finally {
      setBusy(false)
    }
  }

  const cls = compact ? 'btn btn-small' : 'btn'
  let button
  if (!status) {
    button = (
      <button type="button" className={`${cls} btn-like`} disabled>
        ...
      </button>
    )
  } else if (status === 'matched') {
    button = (
      <Link to={`/chat/with/${userId}`} className={`${cls} btn-like`}>
        {COMMON_TEXTS.openChat}
      </Link>
    )
  } else if (status === 'liked') {
    button = (
      <button type="button" className={`${cls} btn-outline btn-like`} disabled>
        {T.sent}
      </button>
    )
  } else {
    button = (
      <button
        type="button"
        className={`${cls} btn-like ${status === 'liked_me' ? 'btn-like-back' : ''}`}
        onClick={like}
        disabled={busy}
      >
        {busy ? COMMON_TEXTS.sending : status === 'liked_me' ? T.likeBack : T.like}
      </button>
    )
  }

  return (
    <div className={compact ? 'like-box like-box-compact' : 'like-box'}>
      {button}
      {status === 'liked_me' && !msg && <span className="like-hint">{T.likedMe}</span>}
      {msg && (
        <span className={msg.type === 'error' ? 'like-msg like-msg-error' : 'like-msg'} role="status">
          {msg.text}
        </span>
      )}
    </div>
  )
}
