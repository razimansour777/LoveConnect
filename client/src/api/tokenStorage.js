// "Remember me" on -> localStorage (survives closing the browser); off -> sessionStorage (this tab only).
export const TOKEN_KEY = 'lc_token'
const KEY = TOKEN_KEY

function safe(fn) {
  try {
    return fn()
  } catch {
    return null
  }
}

export function getToken() {
  return safe(() => localStorage.getItem(KEY)) || safe(() => sessionStorage.getItem(KEY))
}

export function setToken(token, remember) {
  clearToken()
  safe(() => (remember ? localStorage : sessionStorage).setItem(KEY, token))
}

export function clearToken() {
  safe(() => localStorage.removeItem(KEY))
  safe(() => sessionStorage.removeItem(KEY))
}
