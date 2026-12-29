// The link in the welcome email (UC-001). Opening it writes verify_email in Activity_Logs (server side).
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { errorInfo } from '../api/client.js'
import Alert from '../components/Alert.jsx'
import { VERIFY_TEXTS as T } from '../config/auth.js'
import { COMMON_TEXTS } from '../config/common.js'
import Logo from '../components/Logo.jsx'
import PageLoader from '../components/PageLoader.jsx'
import { errorText, useMeta } from '../hooks/useMeta.js'

// One POST per token for the page's lifetime: React StrictMode runs the effect twice in development,
// and a second POST would answer "already verified" on the first open.
const requests = new Map()
function verifyOnce(token) {
  if (!requests.has(token)) requests.set(token, api.post('/auth/verify-email', { token }))
  return requests.get(token)
}

export default function VerifyEmailPage() {
  const meta = useMeta()
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [result, setResult] = useState(null) // { type: 'success' | 'error', message }

  useEffect(() => {
    if (!token) return
    let alive = true
    verifyOnce(token)
      .then(({ data }) => alive && setResult({ type: 'success', message: data.message }))
      .catch((err) => alive && setResult({ type: 'error', message: errorInfo(err).message }))
    return () => {
      alive = false
    }
  }, [token])

  const shown = token ? result : { type: 'error', message: errorText(meta, 'INVALID_VERIFY_TOKEN') }

  return (
    <main className="page center-page">
      <Logo tagline={null} small />
      <section className="card narrow-card auth-card" aria-labelledby="verify-title">
        <h2 id="verify-title">{T.title}</h2>
        {shown ? <Alert type={shown.type}>{shown.message}</Alert> : <PageLoader />}
        {shown && (
          <Link className="btn" to="/auth">
            {COMMON_TEXTS.toLogin}
          </Link>
        )}
      </section>
    </main>
  )
}
