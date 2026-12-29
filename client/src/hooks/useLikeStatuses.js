// Like state per user id ('none' | 'liked' | 'liked_me' | 'matched') from GET /api/likes/status.
// Kept up to date by live notifications. The search SQL itself is never changed.
import { useCallback, useEffect, useState } from 'react'
import api from '../api/client.js'
import { useSocket } from './useSocket.js'

export function useLikeStatuses(ids, enabled = true) {
  const key = ids.join(',')
  const { subscribe } = useSocket()
  const [statuses, setStatuses] = useState({})

  useEffect(() => {
    if (!enabled || !key) return undefined
    let alive = true
    api
      .get(`/likes/status?ids=${key}`)
      .then(({ data }) => alive && setStatuses(data.statuses))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [key, enabled])

  useEffect(
    () =>
      subscribe((n) =>
        setStatuses((s) => {
          if (!(n.user_id in s)) return s
          if (n.notification_type === 'match') return { ...s, [n.user_id]: 'matched' }
          if (n.notification_type === 'like' && s[n.user_id] === 'none') return { ...s, [n.user_id]: 'liked_me' }
          return s
        }),
      ),
    [subscribe],
  )

  const setStatus = useCallback((id, status) => setStatuses((s) => ({ ...s, [id]: status })), [])
  return [statuses, setStatus]
}
