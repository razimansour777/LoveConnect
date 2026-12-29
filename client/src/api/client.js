// The axios client for /api: adds the Bearer token, ends the session on a rejected token,
// shares identical in-flight GETs (getOnce) and turns any failed request into a Hebrew message (errorInfo).
import axios from 'axios'
import { COMMON_TEXTS } from '../config/common.js'
import { getToken } from './tokenStorage.js'

// All requests go to /api, which Vite proxies to the Express server.
const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// A stored token that the server rejects (expired, user deleted or blocked) ends the session.
// AuthContext listens for this event and clears the user.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const data = err.response?.data
    if (getToken() && (data?.code === 'UNAUTHORIZED' || data?.code === 'BLOCKED')) {
      window.dispatchEvent(new CustomEvent('auth:expired', { detail: data }))
    }
    return Promise.reject(err)
  },
)

// GET that shares one in-flight request between identical calls (same user, URL and params).
// In development React StrictMode runs every effect twice; without this, a page that logs its view
// (open_chat, view_profile, view_matches, view_likes_received, search) would write two log rows.
// The entry is dropped as soon as the response arrives, so a later call always asks the server again.
// version: an extra value for the key only (not sent), so a caller that wants fresh data gets its own request.
const inflight = new Map()

export function getOnce(url, { params, version } = {}) {
  const key = JSON.stringify([getToken(), url, params ?? null, version ?? null])
  if (!inflight.has(key)) inflight.set(key, api.get(url, { params }).finally(() => inflight.delete(key)))
  return inflight.get(key)
}

// { code, message } from a failed request, always with a Hebrew message.
export function errorInfo(err) {
  const data = err?.response?.data
  if (data?.message) return { code: data.code, message: data.message }
  return { code: 'SERVER_UNAVAILABLE', message: COMMON_TEXTS.networkError }
}

export default api
