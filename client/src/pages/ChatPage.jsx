// Requirements 16-21, UC-005. /chat = the list; /chat/:matchId = the list + that conversation.
// Three panes (list | chat | profile). The page is RTL, so the grid puts the list on the right.
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import api, { errorInfo } from '../api/client.js'
import ChatProfile from '../components/chat/ChatProfile.jsx'
import ChatWindow from '../components/chat/ChatWindow.jsx'
import ConversationList from '../components/chat/ConversationList.jsx'
import { CHAT_TEXTS } from '../config/chat.js'
import { useAuth } from '../hooks/useAuth.js'
import { useSocket } from '../hooks/useSocket.js'
import { useConversation } from '../hooks/useConversation.js'
import { useMeta } from '../hooks/useMeta.js'

export default function ChatPage() {
  const { matchId } = useParams()
  const activeId = matchId && /^\d+$/.test(matchId) ? Number(matchId) : matchId ? -1 : null
  const { user } = useAuth()
  const meta = useMeta()
  const { subscribe } = useSocket()
  const [list, setList] = useState({ loading: true, error: null, chats: [] })

  const loadList = useCallback(() => {
    api
      .get('/chats')
      .then(({ data }) => setList({ loading: false, error: null, chats: data.chats }))
      .catch((err) => setList((s) => ({ ...s, loading: false, error: errorInfo(err).message })))
  }, [])

  useEffect(() => {
    loadList()
  }, [loadList])

  // Keep the list live: last message, unread counters, order, new matches.
  useEffect(
    () =>
      subscribe((n) => {
        if (n.notification_type === 'match') return loadList()
        if (n.notification_type === 'message') {
          if (!list.loading && !list.chats.some((c) => c.match_id === n.match_id)) return loadList()
          setList((s) => {
            const found = s.chats.find((c) => c.match_id === n.match_id)
            if (!found) return s
            const fromOther = n.message.sender_id !== user.user_id
            // The open, visible chat marks its messages read right away, so its counter stays 0.
            const inChat = n.match_id === activeId && document.visibilityState === 'visible'
            const updated = {
              ...found,
              last_message: n.message,
              unread_count: found.unread_count + (fromOther && !inChat ? 1 : 0),
            }
            return { ...s, chats: [updated, ...s.chats.filter((c) => c !== found)] }
          })
        } else if (n.notification_type === 'messages_read') {
          setList((s) => ({
            ...s,
            chats: s.chats.map((c) => {
              if (c.match_id !== n.match_id) return c
              if (n.reader_id === user.user_id) return { ...c, unread_count: 0 }
              const last = c.last_message
              return last && last.sender_id === user.user_id && last.message_id <= n.up_to_message_id
                ? { ...c, last_message: { ...last, is_read: 1 } }
                : c
            }),
          }))
        }
        return undefined
      }),
    [subscribe, loadList, activeId, user.user_id, list.loading, list.chats],
  )

  return (
    <div className={`chat-layout${activeId ? ' has-active' : ''}`}>
      <ConversationList state={list} activeId={activeId} me={user.user_id} previewLength={meta?.chat?.preview_length} />
      {activeId ? (
        <Conversation key={activeId} matchId={activeId} meta={meta} />
      ) : (
        <>
          <section className="card chat-pane chat-window chat-window-empty">
            <span className="heart" aria-hidden="true">
              ♥
            </span>
            <p className="muted">{CHAT_TEXTS.pickChat}</p>
          </section>
          <ChatProfile info={null} />
        </>
      )}
    </div>
  )
}

// One conversation = the chat pane + the profile pane (remounted for every match id).
function Conversation({ matchId, meta }) {
  const conv = useConversation(matchId)
  return (
    <>
      <ChatWindow conv={conv} meta={meta} />
      <ChatProfile info={conv.info} total={conv.total} />
    </>
  )
}
