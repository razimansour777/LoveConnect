// '2026-11-05 21:11:34' (DB date string) -> '05/11/2026'
export function formatDate(value) {
  if (!value) return ''
  const [y, m, d] = String(value).slice(0, 10).split('-')
  return d && m && y ? `${d}/${m}/${y}` : String(value)
}

// '2026-11-05 21:11:34' (DB date string) -> '21:11'
export function formatTime(value) {
  return value ? String(value).slice(11, 16) : ''
}

// '2026-11-05 21:11:34' (DB date string) -> '05/11/2026 21:11'
export function formatDateTime(value) {
  if (!value) return ''
  const time = String(value).slice(11, 16)
  return time ? `${formatDate(value)} ${time}` : formatDate(value)
}

export const displayName = (u) => u?.full_name || u?.username || u?.user_name || ''
