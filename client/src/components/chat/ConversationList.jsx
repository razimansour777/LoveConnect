// Side pane: all my conversations (one per match), search by name, last message and unread counter.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../Avatar.jsx'
import Alert from '../Alert.jsx'
import PageLoader from '../PageLoader.jsx'
import { CHAT_TEXTS, fill } from '../../config/chat.js'
import { dayLabel, formatTime, previewText } from '../../utils/chat.js'
import { displayName } from '../../utils/format.js'

export default function ConversationList({ state, activeId, me, previewLength }) {
  const [query, setQuery] = useState('')
  const { loading, error, chats } = state
  const q = query.trim().toLowerCase()
  const shown = q ? chats.filter((c) => !c.user.unavailable && displayName(c.user).toLowerCase().includes(q)) : chats

  return (
    <aside className="card chat-pane chat-list-pane" aria-label={CHAT_TEXTS.title}>
      <div className="chat-list-head">
        <h1 className="chat-list-title">{CHAT_TEXTS.title}</h1>
        <input
          type="search"
          className="chat-search"
          placeholder={CHAT_TEXTS.searchPlaceholder}
          aria-label={CHAT_TEXTS.searchLabel}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {loading ? (
        <PageLoader />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : chats.length === 0 ? (
        <div className="chat-list-empty">
          <p>{CHAT_TEXTS.noChats}</p>
          <p className="muted">{CHAT_TEXTS.noChatsHint}</p>
          <Link to="/matches" className="btn btn-small">
            {CHAT_TEXTS.toMatches}
          </Link>
        </div>
      ) : shown.length === 0 ? (
        <p className="muted chat-list-empty">{CHAT_TEXTS.noSearchResults}</p>
      ) : (
        <ul className="chat-list">
          {shown.map((c) => (
            <li key={c.match_id}>
              <ConversationItem chat={c} active={c.match_id === activeId} me={me} previewLength={previewLength} />
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}

function ConversationItem({ chat, active, me, previewLength }) {
  const u = chat.user
  const name = u.unavailable ? CHAT_TEXTS.unavailableUser : displayName(u)
  const last = chat.last_message
  const when = last ? last.created_at : chat.matched_at
  const isToday = dayLabel(when) === CHAT_TEXTS.today
  return (
    <Link
      to={`/chat/${chat.match_id}`}
      className={`chat-item${active ? ' active' : ''}${chat.unread_count ? ' has-unread' : ''}`}
      data-match-id={chat.match_id}
      aria-current={active ? 'page' : undefined}
    >
      {u.unavailable ? (
        <span className="avatar avatar-empty" style={{ width: 44, height: 44 }} aria-hidden="true">
          🚫
        </span>
      ) : (
        <Avatar user={u} size={44} />
      )}
      <span className="chat-item-body">
        <span className="chat-item-top">
          <span className="chat-item-name">{name}</span>
          <span className="chat-item-time">{isToday ? formatTime(when) : dayLabel(when)}</span>
        </span>
        <span className="chat-item-bottom">
          <span className="chat-item-preview" dir="auto">
            {last ? (
              <>
                {last.sender_id === me && CHAT_TEXTS.you}
                {previewText(last, previewLength)}
              </>
            ) : (
              <span className="muted">{CHAT_TEXTS.noLastMessage}</span>
            )}
          </span>
          {chat.unread_count > 0 && (
            <span
              className="badge chat-unread"
              data-unread={chat.unread_count}
              aria-label={fill(CHAT_TEXTS.unread, { count: chat.unread_count })}
            >
              {chat.unread_count}
            </span>
          )}
        </span>
      </span>
    </Link>
  )
}
