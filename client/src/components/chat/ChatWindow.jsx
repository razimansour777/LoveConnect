// The middle pane: header, the messages (plain text only, never HTML), and the input bar.
import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../Alert.jsx'
import Avatar from '../Avatar.jsx'
import PageLoader from '../PageLoader.jsx'
import ChatImage from './ChatImage.jsx'
import { CHAT_TEXTS, fill } from '../../config/chat.js'
import { dayLabel, formatTime } from '../../utils/chat.js'
import { displayName } from '../../utils/format.js'

const NEAR_BOTTOM_PX = 80

export default function ChatWindow({ conv, meta }) {
  const listRef = useRef(null)
  const stickToBottom = useRef(true)
  const prependFrom = useRef(null) // scrollHeight before older messages were added on top
  const [olderError, setOlderError] = useState(null)

  const { messages } = conv

  useLayoutEffect(() => {
    const el = listRef.current
    if (!el) return
    if (prependFrom.current != null) {
      el.scrollTop = el.scrollHeight - prependFrom.current
      prependFrom.current = null
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, conv.typing, conv.loading])

  function onScroll() {
    const el = listRef.current
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX
  }

  function onMediaLoad() {
    const el = listRef.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }

  async function loadOlder() {
    prependFrom.current = listRef.current?.scrollHeight ?? null
    setOlderError(await conv.loadOlder())
  }

  if (conv.loading) {
    return (
      <section className="card chat-pane chat-window">
        <PageLoader />
      </section>
    )
  }
  if (conv.error) {
    return (
      <section className="card chat-pane chat-window chat-window-error">
        <span className="heart" aria-hidden="true">
          ♥
        </span>
        <Alert>{conv.error}</Alert>
        <Link to="/matches" className="btn btn-small">
          {CHAT_TEXTS.toMatches}
        </Link>
      </section>
    )
  }

  const other = conv.info.user
  const name = other.unavailable ? CHAT_TEXTS.unavailableUser : displayName(other)
  const available = conv.info.match.available

  return (
    <section className="card chat-pane chat-window" aria-label={name}>
      <header className="chat-header">
        <Link to="/chat" className="chat-back">
          {CHAT_TEXTS.back}
        </Link>
        {other.unavailable ? (
          <span className="chat-header-name">{name}</span>
        ) : (
          <Link to={`/users/${other.user_id}`} className="chat-header-user">
            <Avatar user={other} size={40} />
            <span className="chat-header-name">{name}</span>
          </Link>
        )}
      </header>

      <div className="chat-messages" ref={listRef} onScroll={onScroll} aria-live="polite">
        {conv.hasMore && (
          <div className="chat-older">
            <button type="button" className="btn btn-small btn-outline" onClick={loadOlder} disabled={conv.olderLoading}>
              {conv.olderLoading ? CHAT_TEXTS.loadingOlder : CHAT_TEXTS.loadOlder}
            </button>
            {olderError && <Alert>{olderError}</Alert>}
          </div>
        )}
        {messages.length === 0 && <p className="chat-no-messages muted">{CHAT_TEXTS.noMessages}</p>}
        {messages.map((m, i) => {
          const day = dayLabel(m.created_at)
          const newDay = i === 0 || dayLabel(messages[i - 1].created_at) !== day
          return (
            <Fragment key={m.message_id}>
              {newDay && <div className="chat-day">{day}</div>}
              <Bubble message={m} mine={m.sender_id === conv.me} onMediaLoad={onMediaLoad} />
            </Fragment>
          )
        })}
        {conv.typing && <div className="chat-typing">{fill(CHAT_TEXTS.typing, { name })}</div>}
      </div>

      {available ? (
        <Composer conv={conv} meta={meta} />
      ) : (
        <div className="chat-unavailable" role="status">
          {CHAT_TEXTS.unavailableBanner}
        </div>
      )}
    </section>
  )
}

function Bubble({ message: m, mine, onMediaLoad }) {
  const cls = `bubble bubble-${m.message_type}${mine ? ' bubble-mine' : ' bubble-theirs'}`
  return (
    <div className={cls} data-message-id={m.message_id} data-type={m.message_type}>
      {m.message_type === 'image' ? (
        <ChatImage imageUrl={m.image_url} onLoad={onMediaLoad} />
      ) : (
        <span className="bubble-body" dir="auto">
          {m.message_text}
        </span>
      )}
      <span className="bubble-meta">
        <time dateTime={m.created_at}>{formatTime(m.created_at)}</time>
        {mine && (
          <span
            className={m.is_read ? 'ticks ticks-read' : 'ticks'}
            data-read={m.is_read ? '1' : '0'}
            title={m.is_read ? CHAT_TEXTS.read : CHAT_TEXTS.sent}
            aria-label={m.is_read ? CHAT_TEXTS.read : CHAT_TEXTS.sent}
          >
            {m.is_read ? '✓✓' : '✓'}
          </span>
        )}
      </span>
    </div>
  )
}

// Input bar: emoji picker, attach image, text, send. Enter sends, Shift+Enter is a new line.
function Composer({ conv, meta }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const fileRef = useRef(null)
  const inputRef = useRef(null)
  const chat = meta?.chat
  const emptyText = meta?.messages.errors.EMPTY_MESSAGE || CHAT_TEXTS.emptyMessage

  async function send(e) {
    e?.preventDefault()
    if (busy) return
    if (!text.trim()) {
      setError(emptyText)
      return
    }
    setBusy(true)
    setError(null)
    const err = await conv.sendText(text)
    setBusy(false)
    if (err) setError(err)
    else {
      setText('')
      setPickerOpen(false)
    }
    inputRef.current?.focus()
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError(null)
    const err = await conv.sendImage(file)
    setBusy(false)
    if (err) setError(err)
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e)
  }

  function addEmoji(emoji) {
    setText((t) => t + emoji)
    setError(null)
    inputRef.current?.focus()
  }

  return (
    <form className="chat-composer" onSubmit={send}>
      {error && <Alert>{error}</Alert>}
      {pickerOpen && chat && (
        <div className="emoji-picker" role="listbox" aria-label={CHAT_TEXTS.emoji}>
          {chat.emojis.map((em) => (
            <button key={em} type="button" className="emoji-btn" onClick={() => addEmoji(em)} aria-label={em}>
              {em}
            </button>
          ))}
        </div>
      )}
      <div className="chat-composer-row">
        <button
          type="button"
          className="icon-btn"
          aria-label={CHAT_TEXTS.emoji}
          title={CHAT_TEXTS.emoji}
          aria-expanded={pickerOpen}
          onClick={() => setPickerOpen((o) => !o)}
        >
          😊
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label={CHAT_TEXTS.attach}
          title={CHAT_TEXTS.attach}
          onClick={() => fileRef.current?.click()}
          disabled={busy}
        >
          📎
        </button>
        <input
          ref={fileRef}
          type="file"
          className="visually-hidden"
          accept={meta?.validation.image.accept}
          onChange={onFile}
          tabIndex={-1}
          aria-hidden="true"
        />
        <textarea
          ref={inputRef}
          className="chat-input"
          rows={1}
          dir="auto"
          placeholder={CHAT_TEXTS.placeholder}
          aria-label={CHAT_TEXTS.inputLabel}
          maxLength={chat?.max_text_length}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (error) setError(null)
            if (e.target.value) conv.notifyTyping()
          }}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className="btn btn-small chat-send" disabled={busy}>
          {busy ? CHAT_TEXTS.sending : CHAT_TEXTS.send}
        </button>
      </div>
    </form>
  )
}
