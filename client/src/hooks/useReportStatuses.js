// Which of these users I already have an open report on, from GET /api/reports/status.
// reported[id] = true | false; missing = still loading (or the request failed: the server
// still refuses a second open report with ALREADY_REPORTED).
// The answer is stored with the ids it belongs to, so a late answer for older ids is ignored.
import { useCallback, useEffect, useState } from 'react'
import api from '../api/client.js'

export function useReportStatuses(ids, enabled = true) {
  const key = ids.join(',')
  const [state, setState] = useState({ key: '', reported: {} })

  useEffect(() => {
    if (!enabled || !key) return
    api
      .get(`/reports/status?ids=${key}`)
      .then(({ data }) => {
        const open = new Set(data.reported)
        const reported = Object.fromEntries(key.split(',').map((id) => [id, open.has(Number(id))]))
        setState((s) => ({ key, reported: { ...reported, ...(s.key === key ? trueOnly(s.reported) : {}) } }))
      })
      .catch(() => {})
  }, [key, enabled])

  const markReported = useCallback(
    (id) => setState((s) => ({ key, reported: { ...(s.key === key ? s.reported : {}), [id]: true } })),
    [key],
  )
  return [state.key === key ? state.reported : {}, markReported]
}

// Keeps the reports made on this page while the status request was still running.
const trueOnly = (map) => Object.fromEntries(Object.entries(map).filter(([, v]) => v))
