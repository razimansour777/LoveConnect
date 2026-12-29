// "It's a Match!" celebration. match = { match_id, user_id, user_name, profile_image_url }.
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { COMMON_TEXTS, fill } from '../../config/common.js'
import { MATCH_MODAL_TEXTS as T } from '../../config/matches.js'
import Avatar from '../Avatar.jsx'

export default function MatchModal({ me, match, onClose }) {
  const navigate = useNavigate()
  const dialogRef = useRef(null)

  useEffect(() => {
    dialogRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const other = { full_name: match.user_name, profile_image_url: match.profile_image_url }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal match-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-title"
        tabIndex={-1}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="match-avatars">
          <Avatar user={me} size={88} />
          <span className="heart match-heart">♥</span>
          <Avatar user={other} size={88} />
        </div>
        <h2 id="match-title" dir="ltr">
          {T.title}
        </h2>
        <p>{fill(T.body, { name: match.user_name })}</p>
        <div className="modal-buttons">
          <button
            type="button"
            className="btn"
            onClick={() => {
              onClose()
              navigate(`/chat/${match.match_id}`)
            }}
          >
            {COMMON_TEXTS.openChat}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              onClose()
              navigate('/matches')
            }}
          >
            {T.toMatches}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {T.keepSearching}
          </button>
        </div>
      </div>
    </div>
  )
}
