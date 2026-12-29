// Confirmation for an admin action (UC-007: "חסום משתמש" -> confirm -> action; cancel returns to the list).
// typeToConfirm: when set, the confirm button stays disabled until exactly that text is typed (delete).
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ADMIN_TEXTS, USERS_TEXTS, fillText } from '../../config/admin.js'
import Alert from '../Alert.jsx'

export default function ConfirmDialog({ title, body, confirmLabel, danger, typeToConfirm, busy, error, onConfirm, onCancel }) {
  const dialogRef = useRef(null)
  const [typed, setTyped] = useState('')

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  const ready = !typeToConfirm || typed.trim() === typeToConfirm

  return createPortal(
    <div className="modal-backdrop" onClick={() => !busy && onCancel()}>
      <div
        className="modal confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        tabIndex={-1}
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title">{title}</h2>
        <p>{body}</p>
        {typeToConfirm && (
          <label className="field">
            <span>{fillText(USERS_TEXTS.deleteType, { username: typeToConfirm })}</span>
            <input dir="ltr" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
        )}
        <Alert>{error}</Alert>
        <div className="modal-buttons">
          <button
            type="button"
            className={danger ? 'btn btn-danger' : 'btn'}
            disabled={busy || !ready}
            onClick={() => onConfirm(typed.trim())}
          >
            {busy ? USERS_TEXTS.working : confirmLabel}
          </button>
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            {ADMIN_TEXTS.cancel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
