// An image message: loaded with the token (chat images are private), click to enlarge.
import { useEffect, useState } from 'react'
import { CHAT_TEXTS } from '../../config/chat.js'
import { useAuthImage } from '../../hooks/useAuthImage.js'
import { chatImagePath } from '../../utils/chat.js'

export default function ChatImage({ imageUrl, onLoad }) {
  const { src, error } = useAuthImage(chatImagePath(imageUrl))
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (error) return <span className="bubble-image-error">{CHAT_TEXTS.imageError}</span>
  if (!src) return <span className="bubble-image-loading">{CHAT_TEXTS.imageLoading}</span>
  return (
    <>
      <button type="button" className="bubble-image-btn" onClick={() => setOpen(true)}>
        <img src={src} alt={CHAT_TEXTS.imageAlt} onLoad={onLoad} />
      </button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)} role="dialog" aria-modal="true">
          <img className="chat-lightbox" src={src} alt={CHAT_TEXTS.imageAlt} />
          <button type="button" className="chat-lightbox-close" aria-label={CHAT_TEXTS.close}>
            ✕
          </button>
        </div>
      )}
    </>
  )
}
