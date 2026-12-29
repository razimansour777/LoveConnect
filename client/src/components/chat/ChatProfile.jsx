// Side pane: the other person's profile summary and the interests we share (hidden on phones).
import { Link } from 'react-router-dom'
import Avatar from '../Avatar.jsx'
import ReportButton from '../reports/ReportButton.jsx'
import SqlPanel from '../search/SqlPanel.jsx'
import { CHAT_TEXTS, fill } from '../../config/chat.js'
import { useReportStatuses } from '../../hooks/useReportStatuses.js'
import { displayName, formatDate } from '../../utils/format.js'

export default function ChatProfile({ info, total }) {
  const u = info?.user
  const canReport = !!u && !u.unavailable
  const [reported, markReported] = useReportStatuses(canReport ? [u.user_id] : [], canReport)
  // No conversation yet ("בחר שיחה", loading or an error): a quiet placeholder instead of an empty card.
  if (!info) {
    return (
      <aside className="card chat-pane chat-profile-pane chat-profile-empty">
        <span className="heart" aria-hidden="true">
          ♥
        </span>
        <p className="muted">{CHAT_TEXTS.profilePlaceholder}</p>
      </aside>
    )
  }
  return (
    <aside className="card chat-pane chat-profile-pane">
      {u.unavailable ? (
        <div className="chat-profile-top">
          <span className="avatar avatar-empty" style={{ width: 96, height: 96, fontSize: 40 }} aria-hidden="true">
            🚫
          </span>
          <h2>{CHAT_TEXTS.unavailableUser}</h2>
        </div>
      ) : (
        <>
          <div className="chat-profile-top">
            <Avatar user={u} size={96} />
            <h2>
              {displayName(u)}
              {u.age != null && <span className="profile-age">, {u.age}</span>}
            </h2>
            {u.location && <p className="muted">📍 {u.location}</p>}
            <p className="match-date">{fill(CHAT_TEXTS.matchedOn, { date: formatDate(info.match.created_at) })}</p>
          </div>
          {u.bio && (
            <p className="chat-profile-bio" dir="auto">
              {u.bio}
            </p>
          )}
          <h3 className="chat-profile-sub">{CHAT_TEXTS.sharedInterests}</h3>
          {info.shared_interests.length ? (
            <ul className="chips chips-small">
              {info.shared_interests.map((i) => (
                <li key={i} className="chip chip-static chip-match">
                  {i}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{CHAT_TEXTS.noShared}</p>
          )}
          <Link to={`/users/${u.user_id}`} className="btn btn-small btn-outline chat-profile-link">
            {CHAT_TEXTS.viewProfile}
          </Link>
          <ReportButton
            userId={u.user_id}
            name={displayName(u)}
            reported={reported[u.user_id]}
            onReported={() => markReported(u.user_id)}
          />
        </>
      )}
      {info.sql && <SqlPanel sql={info.sql} total={total} note={CHAT_TEXTS.sqlNote} />}
    </aside>
  )
}
