// Chat images are not public: an <img src> cannot send the Bearer token, so the image is fetched
// with the API client (token header) and shown through a temporary object URL.
import { useEffect, useState } from 'react'
import api from '../api/client.js'

export function useAuthImage(path) {
  const [state, setState] = useState({ path: null, src: null, error: false })

  useEffect(() => {
    if (!path) return undefined
    let alive = true
    let url = null
    api
      .get(path, { responseType: 'blob' })
      .then(({ data }) => {
        url = URL.createObjectURL(data)
        if (alive) setState({ path, src: url, error: false })
        else URL.revokeObjectURL(url)
      })
      .catch(() => alive && setState({ path, src: null, error: true }))
    return () => {
      alive = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [path])

  // Ignore a result that belongs to a previous path.
  return state.path === path ? state : { src: null, error: false }
}
