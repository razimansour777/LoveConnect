// AuthProvider: the logged-in user, login / register / logout, the token in local or session storage,
// and logout in every tab when another tab logs out or the server rejects the token.
import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../api/client.js'
import { TOKEN_KEY, clearToken, getToken, setToken } from '../api/tokenStorage.js'
import { AuthContext } from './contexts.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => !!getToken())
  // A message to show on the login pages after a forced logout (e.g. the account was blocked).
  const [notice, setNotice] = useState(null)

  // Restore the session from a stored token.
  useEffect(() => {
    if (!getToken()) return
    api
      .get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => clearToken())
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    function onExpired(e) {
      clearToken()
      setUser(null)
      if (e.detail?.code === 'BLOCKED') setNotice(e.detail.message)
    }
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [])

  // Another tab logged in, logged out or switched user (localStorage changed):
  // reload this tab's session so it never shows one user while sending another user's token.
  useEffect(() => {
    function onStorage(e) {
      if (e.key !== null && e.key !== TOKEN_KEY) return
      if (!getToken()) {
        setUser(null)
        return
      }
      api
        .get('/auth/me')
        .then(({ data }) => setUser(data.user))
        .catch(() => {})
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const login = useCallback(async ({ email, password, remember }) => {
    const { data } = await api.post('/auth/login', { email, password, remember })
    setToken(data.token, remember)
    setNotice(null)
    setUser(data.user)
    return data.user
  }, [])

  const adminLogin = useCallback(async ({ username, password }) => {
    const { data } = await api.post('/auth/admin-login', { username, password })
    setToken(data.token, false) // admin sessions are never "remembered"
    setNotice(null)
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (form) => {
    const { data } = await api.post('/auth/register', form)
    return data
  }, [])

  // Logs the logout on the server, then always clears the local session (even if the server is down).
  const logout = useCallback(async (area = 'user') => {
    try {
      await api.post('/auth/logout', { area })
    } catch {
      // ignore: the user must always be able to log out
    } finally {
      clearToken()
      setUser(null)
    }
  }, [])

  // Replace the user with the server's latest copy (after a profile save or image upload).
  const updateUser = useCallback((next) => setUser(next), [])

  const value = useMemo(
    () => ({ user, loading, notice, setNotice, login, adminLogin, register, logout, updateUser }),
    [user, loading, notice, login, adminLogin, register, logout, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
