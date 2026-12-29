// Real-time layer for regular users: one Socket.io connection (JWT in the handshake),
// incoming-like toasts, the match modal, the "received likes" badge count,
// and for the chat: new-message toasts, the unread-messages badge and the typing events.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import api from '../api/client.js'
import { getToken } from '../api/tokenStorage.js'
import MatchModal from '../components/likes/MatchModal.jsx'
import Toasts from '../components/likes/Toasts.jsx'
import { CHAT_TEXTS, fill } from '../config/chat.js'
import { COMMON_TEXTS } from '../config/common.js'
import { LIKE_TEXTS } from '../config/matches.js'
import { useMeta } from '../hooks/useMeta.js'
import { previewText } from '../utils/chat.js'
import { useAuth } from '../hooks/useAuth.js'
import { SocketContext } from './contexts.js'

const TOAST_MS = 6000
const TOAST_EXIT_MS = 250 // = --dur in theme.css (the toast-out animation)

const noop = () => {}

export function SocketProvider({ children }) {
  const { user } = useAuth()
  const meta = useMeta()
  const listeners = useRef(new Set())
  const shownMatches = useRef(new Set())
  const socketRef = useRef(null)
  // match_id of the chat that is open on screen right now (null = no chat open).
  const activeChat = useRef(null)
  const previewLength = useRef(60)
  const [connected, setConnected] = useState(false)
  const [receivedCount, setReceivedCount] = useState(0)
  const [unreadCount, setUnreadCount] = useState(0)
  const [toasts, setToasts] = useState([])
  const [match, setMatch] = useState(null)
  const active = user?.account_type === 'user'
  const userId = user?.user_id

  useEffect(() => {
    if (meta?.chat) previewLength.current = meta.chat.preview_length
  }, [meta])

  const refreshReceived = useCallback(() => {
    if (!active) return
    api
      .get('/likes/received/count')
      .then(({ data }) => setReceivedCount(data.total))
      .catch(noop)
  }, [active])

  const refreshUnread = useCallback(() => {
    if (!active) return
    api
      .get('/chats/unread/count')
      .then(({ data }) => setUnreadCount(data.total))
      .catch(noop)
  }, [active])

  // Closing a toast first marks it "leaving" (CSS exit animation), then removes it.
  const dismissToast = useCallback((id) => {
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x)))
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), TOAST_EXIT_MS)
  }, [])
  const addToast = useCallback(
    (toast) => {
      const id = `${Date.now()}-${Math.random()}`
      setToasts((t) => [...t, { ...toast, id }])
      setTimeout(() => dismissToast(id), TOAST_MS)
    },
    [dismissToast],
  )

  // The same match can arrive twice (HTTP response + socket event): show it once.
  const showMatch = useCallback((m) => {
    if (shownMatches.current.has(m.match_id)) return
    shownMatches.current.add(m.match_id)
    setMatch(m)
  }, [])

  const subscribe = useCallback((fn) => {
    listeners.current.add(fn)
    return () => listeners.current.delete(fn)
  }, [])

  const setActiveChat = useCallback((matchId) => {
    activeChat.current = matchId
  }, [])

  const emit = useCallback((event, payload) => {
    socketRef.current?.emit(event, payload)
  }, [])

  useEffect(() => {
    if (!active) return undefined
    refreshReceived()
    refreshUnread()
    const socket = io({ auth: { token: getToken() } })
    socketRef.current = socket
    socket.on('connect', () => {
      setConnected(true)
      refreshUnread() // messages may have arrived while disconnected
    })
    socket.on('disconnect', (reason) => {
      setConnected(false)
      // The server dropped us (an admin blocked or deleted the account). Socket.io does not retry on its own
      // here, so reconnect: the handshake then fails with BLOCKED / UNAUTHORIZED and connect_error below
      // ends the session (login page with the BLOCKED notice).
      if (reason === 'io server disconnect') socket.connect()
    })
    socket.on('connect_error', (err) => {
      const code = err.data?.code
      if (code === 'BLOCKED' || code === 'UNAUTHORIZED') {
        window.dispatchEvent(new CustomEvent('auth:expired', { detail: err.data }))
      }
    })
    socket.on('notification', (n) => {
      if (n.notification_type === 'like') {
        setReceivedCount((c) => c + 1)
        addToast({
          text: fill(LIKE_TEXTS.toast, { name: n.user_name }),
          link: `/users/${n.user_id}`,
          linkText: COMMON_TEXTS.viewProfile,
        })
      } else if (n.notification_type === 'match') {
        refreshReceived()
        showMatch(n)
      } else if (n.notification_type === 'message' && n.message.sender_id !== userId) {
        // In the chat window = that chat is open AND the tab is visible. Otherwise: toast + badge.
        const inChat = activeChat.current === n.match_id && document.visibilityState === 'visible'
        if (!inChat) {
          setUnreadCount((c) => c + 1)
          addToast({
            text: fill(CHAT_TEXTS.toast, {
              name: n.user_name,
              preview: previewText(n.message, previewLength.current),
            }),
            link: `/chat/${n.match_id}`,
            linkText: CHAT_TEXTS.toastLink,
          })
        }
      } else if (n.notification_type === 'messages_read' && n.reader_id === userId) {
        refreshUnread()
      }
      listeners.current.forEach((fn) => fn(n))
    })
    socket.on('chat:typing', (t) => {
      listeners.current.forEach((fn) => fn({ ...t, notification_type: 'typing' }))
    })
    return () => {
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
    }
  }, [active, userId, refreshReceived, refreshUnread, addToast, showMatch])

  const value = useMemo(
    () => ({
      connected,
      receivedCount: active ? receivedCount : 0,
      unreadCount: active ? unreadCount : 0,
      refreshReceived,
      refreshUnread,
      subscribe,
      showMatch,
      setActiveChat,
      emit,
    }),
    [connected, active, receivedCount, unreadCount, refreshReceived, refreshUnread, subscribe, showMatch, setActiveChat, emit],
  )

  return (
    <SocketContext.Provider value={value}>
      {children}
      <Toasts toasts={toasts} onDismiss={dismissToast} />
      {match && <MatchModal me={user} match={match} onClose={() => setMatch(null)} />}
    </SocketContext.Provider>
  )
}
