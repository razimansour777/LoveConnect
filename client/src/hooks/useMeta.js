// Loads /api/meta once (options, validation rules, Hebrew texts) and shares it between components.
// useMetaStatus() also returns the load error, so a page can show it instead of an endless loader.
import { useEffect, useState } from 'react'
import api, { errorInfo } from '../api/client.js'
import { COMMON_TEXTS } from '../config/common.js'

let cache = null

export function useMetaStatus() {
  const [state, setState] = useState(() => ({ meta: cache?.data || null, error: null }))

  useEffect(() => {
    if (state.meta) return
    let alive = true
    if (!cache) cache = { promise: api.get('/meta').then((res) => res.data) }
    cache.promise
      .then((data) => {
        cache.data = data
        if (alive) setState({ meta: data, error: null })
      })
      .catch((err) => {
        cache = null // retry on next mount
        if (alive) setState({ meta: null, error: errorInfo(err).message })
      })
    return () => {
      alive = false
    }
  }, [state.meta])

  return state
}

export function useMeta() {
  return useMetaStatus().meta
}

// The Hebrew text of an error code; never the raw code itself.
export function errorText(meta, code) {
  return meta?.messages.errors[code] || COMMON_TEXTS.genericError
}
