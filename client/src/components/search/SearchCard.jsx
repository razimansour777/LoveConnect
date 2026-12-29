// Compact profile card for the search grid (and the received-likes list).
// Matched interests are highlighted and shown first. The like button appears when onStatus is given.
import { Link } from 'react-router-dom'
import { COMMON_TEXTS, fill } from '../../config/common.js'
import { SEARCH_CARD_TEXTS as T } from '../../config/search.js'
import LikeButton from '../likes/LikeButton.jsx'

const MAX_CHIPS = 4

export default function SearchCard({ user, status, onStatus }) {
  const name = user.full_name || user.username
  const matched = new Set(user.matched_interests || [])
  const ordered = [...user.interests].sort((a, b) => matched.has(b) - matched.has(a))
  const shown = ordered.slice(0, MAX_CHIPS)
  const more = ordered.length - shown.length
  const partial = user.age == null || !user.location

  return (
    <article className="card search-card">
      <div className="search-card-photo">
        {user.profile_image_url ? (
          <img src={user.profile_image_url} alt={fill(COMMON_TEXTS.photoAlt, { name })} loading="lazy" />
        ) : (
          <span className="heart" aria-hidden="true">
            ♥
          </span>
        )}
        {partial && <span className="search-card-badge">{T.partial}</span>}
      </div>

      <div className="search-card-body">
        <h3>
          {name}
          {user.age != null && <span className="profile-age">, {user.age}</span>}
        </h3>
        <p className="search-card-city">📍 {user.location || COMMON_TEXTS.cityUnknown}</p>

        {shown.length > 0 && (
          <ul className="chips chips-small">
            {shown.map((i) => (
              <li key={i} className={matched.has(i) ? 'chip chip-static chip-match' : 'chip chip-static'}>
                {i}
              </li>
            ))}
            {more > 0 && <li className="chip chip-static chip-more">+{more}</li>}
          </ul>
        )}

        <div className="search-card-actions">
          <Link to={`/users/${user.user_id}`} className="btn btn-small btn-outline">
            {COMMON_TEXTS.viewProfile}
          </Link>
          {onStatus && <LikeButton userId={user.user_id} status={status} onStatus={onStatus} compact />}
        </div>
      </div>
    </article>
  )
}
