// Pick (computer or phone: camera or gallery), preview, upload, remove.
import { useEffect, useRef, useState } from 'react'
import api, { errorInfo } from '../../api/client.js'
import { fill } from '../../config/common.js'
import { UPLOADER_TEXTS as T } from '../../config/profile.js'
import { useAuth } from '../../hooks/useAuth.js'
import { errorText, useMeta } from '../../hooks/useMeta.js'
import { checkImageFile } from '../../utils/validate.js'
import Alert from '../Alert.jsx'

export default function ImageUploader() {
  const meta = useMeta()
  const { user, updateUser } = useAuth()
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  // Free the preview URL when it is replaced or the component unmounts.
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  function onPick(e) {
    const picked = e.target.files?.[0]
    e.target.value = '' // allow picking the same file again
    if (!picked) return
    setError(null)
    setSuccess(null)
    const code = meta && checkImageFile(picked, meta)
    if (code) {
      setFile(null)
      setPreview(null)
      return setError(errorText(meta, code))
    }
    setFile(picked)
    setPreview(URL.createObjectURL(picked))
  }

  async function onUpload() {
    setError(null)
    setProgress(0)
    const form = new FormData()
    form.append('image', file)
    try {
      const { data } = await api.post('/profile/me/image', form, {
        onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)),
      })
      updateUser(data.user)
      setSuccess(data.message)
      setFile(null)
      setPreview(null)
    } catch (err) {
      setError(errorInfo(err).message)
    } finally {
      setProgress(null)
    }
  }

  async function onRemove() {
    setError(null)
    setSuccess(null)
    try {
      const { data } = await api.delete('/profile/me/image')
      updateUser(data.user)
      setSuccess(data.message)
    } catch (err) {
      setError(errorInfo(err).message)
    }
  }

  const shown = preview || user.profile_image_url
  const busy = progress !== null
  const maxMb = meta?.validation.image.max_mb ?? 8

  return (
    <div className="uploader">
      <div className="uploader-photo">
        {shown ? <img src={shown} alt={T.alt} /> : <span className="heart">♥</span>}
        {preview && <span className="uploader-badge">{T.previewBadge}</span>}
      </div>

      <div className="uploader-actions">
        <Alert type="success">{success}</Alert>
        <Alert>{error}</Alert>

        <input
          ref={inputRef}
          type="file"
          accept={meta?.validation.image.accept || 'image/jpeg,image/png,image/webp'}
          onChange={onPick}
          hidden
        />

        {file ? (
          <div className="uploader-buttons">
            <button type="button" className="btn" onClick={onUpload} disabled={busy}>
              {busy ? fill(T.uploading, { progress }) : T.save}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={busy}
              onClick={() => {
                setFile(null)
                setPreview(null)
              }}
            >
              {T.cancel}
            </button>
          </div>
        ) : (
          <div className="uploader-buttons">
            <button type="button" className="btn" onClick={() => inputRef.current?.click()}>
              {user.profile_image_url ? T.replace : T.upload}
            </button>
            {user.profile_image_url && (
              <button type="button" className="btn btn-outline" onClick={onRemove}>
                {T.remove}
              </button>
            )}
          </div>
        )}
        <p className="hint">{fill(T.hint, { maxMb })}</p>
      </div>
    </div>
  )
}
