// The real-time state from SocketProvider: badge counts, live subscriptions, the match modal and chat events.
import { useContext } from 'react'
import { SocketContext } from '../context/contexts.js'

export function useSocket() {
  return useContext(SocketContext)
}
