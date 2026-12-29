// Chat helpers: time and day labels, the conversation preview text, image paths, merging message lists
// and the send-error text.
import { CHAT_TEXTS } from '../config/chat.js'

// '2026-11-05 21:11:34' -> '21:11'
export function formatTime(value) {
  return value ? String(value).slice(11, 16) : ''
}

// Day label for the separators between messages: היום / אתמול / 05/11/2026
export function dayLabel(value, now = new Date()) {
  const day = String(value).slice(0, 10)
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  if (day === iso(now)) return CHAT_TEXTS.today
  const y = new Date(now)
  y.setDate(y.getDate() - 1)
  if (day === iso(y)) return CHAT_TEXTS.yesterday
  const [yy, mm, dd] = day.split('-')
  return `${dd}/${mm}/${yy}`
}

// Short text for the conversation list and the toast.
export function previewText(message, maxLength = 60) {
  if (!message) return ''
  if (message.message_type === 'image') return CHAT_TEXTS.image
  const chars = [...(message.message_text || '').replace(/\s+/g, ' ')]
  return chars.length > maxLength ? `${chars.slice(0, maxLength).join('')}…` : chars.join('')
}

// /uploads/messages/<name> (Messages.image_url) -> the protected API path for the image.
export function chatImagePath(imageUrl) {
  const name = imageUrl ? imageUrl.split('/').pop() : ''
  return name ? `/chats/images/${encodeURIComponent(name)}` : null
}

// Messages sorted like the server: created_at, then message_id. Duplicates (same message_id) are dropped.
export function mergeMessages(current, incoming) {
  const byId = new Map(current.map((m) => [m.message_id, m]))
  for (const m of incoming) byId.set(m.message_id, { ...byId.get(m.message_id), ...m })
  return [...byId.values()].sort((a, b) =>
    a.created_at === b.created_at ? a.message_id - b.message_id : a.created_at < b.created_at ? -1 : 1,
  )
}

// A failed send (text or image) -> the Hebrew text to show. No response at all = the UC-005 send error.
export function sendErrorText(err) {
  const data = err?.response?.data
  if (data?.message) return data.message
  return CHAT_TEXTS.sendNetworkError
}
