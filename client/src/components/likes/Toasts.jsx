// Small notifications in the top corner (new likes and messages). They close by themselves after a few seconds.
import { Link } from 'react-router-dom'
import { COMMON_TEXTS } from '../../config/common.js'

export default function Toasts({ toasts, onDismiss }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={t.leaving ? 'toast leaving' : 'toast'}>
          <span className="toast-text">{t.text}</span>
          {t.link && (
            <Link to={t.link} className="toast-link" onClick={() => onDismiss(t.id)}>
              {t.linkText}
            </Link>
          )}
          <button type="button" className="toast-close" aria-label={COMMON_TEXTS.close} onClick={() => onDismiss(t.id)}>
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}
