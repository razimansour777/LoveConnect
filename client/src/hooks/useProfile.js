// Loads a public profile from GET /api/users/:id. Pass `reloadKey` to fetch again.
// The result remembers which request it answers, so "loading" is derived instead of reset in the effect.
import { useEffect, useState } from 'react'
import { errorInfo, getOnce } from '../api/client.js'

export function useProfile(id, reloadKey) {
  const requestKey = JSON.stringify([id, reloadKey ?? null])
  const [state, setState] = useState({ key: null, profile: null, error: null })

  useEffect(() => {
    const request = { cancelled: false } // set when the id changes or the page closes
    getOnce(`/users/${id}`, { version: reloadKey })
      .then(({ data }) => !request.cancelled && setState({ key: requestKey, profile: data.profile, error: null }))
      .catch((err) => !request.cancelled && setState({ key: requestKey, profile: null, error: errorInfo(err) }))
    return () => {
      request.cancelled = true
    }
  }, [id, reloadKey, requestKey])

  if (state.key !== requestKey) return { loading: true, profile: null, error: null }
  return { loading: false, profile: state.profile, error: state.error }
}
