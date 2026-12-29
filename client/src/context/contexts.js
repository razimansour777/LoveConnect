// The React context objects. The providers live in AuthContext.jsx / SocketContext.jsx and the hooks in
// hooks/useAuth.js / hooks/useSocket.js, so each .jsx file exports only components (fast refresh).
import { createContext } from 'react'

export const AuthContext = createContext(null)

const noop = () => {}

// Defaults for pages outside SocketProvider (nothing live happens there).
export const SocketContext = createContext({
  connected: false,
  receivedCount: 0,
  unreadCount: 0,
  refreshReceived: noop,
  refreshUnread: noop,
  subscribe: () => noop,
  showMatch: noop,
  setActiveChat: noop,
  emit: noop,
})
