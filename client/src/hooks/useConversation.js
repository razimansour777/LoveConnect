// One open conversation: loads it (the server marks my received messages as read), keeps it live
// (new messages, read ticks, typing), marks new messages read while the chat is visible, and sends.
import { useCallback, useEffect, useRef, useState } from 'react'
import api, { errorInfo, getOnce } from '../api/client.js'
import { useAuth } from './useAuth.js'
import { useSocket } from './useSocket.js'
import { useMeta } from './useMeta.js'
import { mergeMessages, sendErrorText } from '../utils/chat.js'

const newClientId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export function useConversation(matchId) {
  const { user } = useAuth()
  const meta = useMeta()
  const { subscribe, setActiveChat, emit } = useSocket()
  const me = user.user_id
  const typingCfg = meta?.chat?.typing || { throttle_ms: 2000, hide_after_ms: 4000 }

  const [state, setState] = useState({ loading: true, error: null, info: null })
  const [messages, setMessages] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [olderLoading, setOlderLoading] = useState(false)
  const [typing, setTyping] = useState(false)
  const typingTimer = useRef(null)
  const lastTypingSent = useRef(0)
  const messagesRef = useRef(messages)
  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  // This chat is "the chat window" for notifications while it is mounted.
  useEffect(() => {
    setActiveChat(matchId)
    return () => setActiveChat(null)
  }, [matchId, setActiveChat])

  useEffect(() => {
    let alive = true
    getOnce(`/chats/${matchId}`)
      .then(({ data }) => {
        if (!alive) return
        messagesRef.current = data.messages
        setMessages(data.messages)
        setHasMore(data.has_more)
        setState({ loading: false, error: null, info: data })
      })
      .catch((err) => alive && setState({ loading: false, error: errorInfo(err).message, info: null }))
    return () => {
      alive = false
    }
  }, [matchId])

  const markRead = useCallback(
    (upTo) => {
      api.post(`/chats/${matchId}/read`, { up_to_message_id: upTo }).catch(() => {})
    },
    [matchId],
  )

  // Anything I received that is still unread -> mark it read (only while the tab is visible).
  const markVisibleRead = useCallback(() => {
    if (document.visibilityState !== 'visible') return
    const unread = messagesRef.current.filter((m) => m.receiver_id === me && !m.is_read)
    if (unread.length) markRead(Math.max(...unread.map((m) => m.message_id)))
  }, [me, markRead])

  const addLive = useCallback((list) => {
    setMessages((cur) => mergeMessages(cur, list))
  }, [])

  useEffect(
    () =>
      subscribe((n) => {
        if (n.match_id !== matchId) return
        if (n.notification_type === 'message') {
          addLive([n.message])
          if (n.message.sender_id !== me) {
            setTyping(false)
            if (document.visibilityState === 'visible') markRead(n.message.message_id)
          }
        } else if (n.notification_type === 'messages_read') {
          // reader = the other user -> my messages get ✓✓; reader = me (any tab) -> received ones are read.
          const mineRead = n.reader_id !== me
          setMessages((cur) =>
            cur.map((m) =>
              !m.is_read && m.message_id <= n.up_to_message_id && (mineRead ? m.sender_id === me : m.receiver_id === me)
                ? { ...m, is_read: 1 }
                : m,
            ),
          )
        } else if (n.notification_type === 'typing' && n.user_id !== me) {
          setTyping(true)
          clearTimeout(typingTimer.current)
          typingTimer.current = setTimeout(() => setTyping(false), typingCfg.hide_after_ms)
        }
      }),
    [subscribe, matchId, me, markRead, addLive, typingCfg.hide_after_ms],
  )

  useEffect(() => () => clearTimeout(typingTimer.current), [])

  // Coming back to a hidden tab with this chat open marks what arrived meanwhile.
  useEffect(() => {
    document.addEventListener('visibilitychange', markVisibleRead)
    return () => document.removeEventListener('visibilitychange', markVisibleRead)
  }, [markVisibleRead])

  const loadOlder = useCallback(async () => {
    const first = messagesRef.current[0]
    if (!first) return null
    setOlderLoading(true)
    try {
      const { data } = await api.get(`/chats/${matchId}`, { params: { before: first.message_id } })
      setMessages((cur) => mergeMessages(cur, data.messages))
      setHasMore(data.has_more)
      return null
    } catch (err) {
      return errorInfo(err).message
    } finally {
      setOlderLoading(false)
    }
  }, [matchId])

  // Returns null on success, or the Hebrew error text.
  const sendText = useCallback(
    async (text) => {
      try {
        const { data } = await api.post(`/chats/${matchId}/messages`, { text, client_id: newClientId() })
        addLive([data.message])
        return null
      } catch (err) {
        return sendErrorText(err)
      }
    },
    [matchId, addLive],
  )

  const sendImage = useCallback(
    async (file) => {
      const form = new FormData()
      form.append('image', file)
      form.append('client_id', newClientId())
      try {
        const { data } = await api.post(`/chats/${matchId}/images`, form)
        addLive([data.message])
        return null
      } catch (err) {
        return sendErrorText(err)
      }
    },
    [matchId, addLive],
  )

  // Called on every keystroke; sends at most one typing event per throttle_ms.
  const notifyTyping = useCallback(() => {
    const now = Date.now()
    if (now - lastTypingSent.current < typingCfg.throttle_ms) return
    lastTypingSent.current = now
    emit('chat:typing', { match_id: matchId })
  }, [emit, matchId, typingCfg.throttle_ms])

  // Messages in the whole conversation = the count when it was opened + the ones that arrived since.
  const info = state.info
  const lastOpenedId = info?.messages.length ? info.messages[info.messages.length - 1].message_id : 0
  const total = info ? info.total + messages.filter((m) => m.message_id > lastOpenedId).length : 0

  return {
    ...state,
    me,
    messages,
    hasMore,
    olderLoading,
    total,
    typing,
    loadOlder,
    sendText,
    sendImage,
    notifyTyping,
  }
}
