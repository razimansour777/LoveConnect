// The /auth page: login and register side by side; logged-in users are sent on to their home.
import { useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import { LOGIN_TEXTS } from '../config/auth.js'
import Logo from '../components/Logo.jsx'
import PageLoader from '../components/PageLoader.jsx'
import AuthFeatures from '../components/auth/AuthFeatures.jsx'
import AuthHearts from '../components/auth/AuthHearts.jsx'
import LoginCard from '../components/auth/LoginCard.jsx'
import RegisterCard from '../components/auth/RegisterCard.jsx'
import { useAuth } from '../hooks/useAuth.js'

// Where to go after login: admins to /admin, incomplete profiles to the profile form (soft redirect).
function homeFor(user) {
  if (user.account_type === 'admin') return '/admin'
  if (!user.profile_complete) return '/profile?welcome=1'
  return '/'
}

export default function AuthPage() {
  const { user, loading, notice } = useAuth()
  const [loginEmail, setLoginEmail] = useState('')
  const [loginSuccess, setLoginSuccess] = useState(null)
  const loginCardRef = useRef(null)
  const passwordRef = useRef(null)

  if (loading) return <PageLoader />
  if (user) return <Navigate to={homeFor(user)} replace />

  // After registering: show the success text in the login card, prefill the email and move to it.
  function onRegistered(newUser, message) {
    setLoginEmail(newUser.email)
    setLoginSuccess(message)
    loginCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    passwordRef.current?.focus({ preventScroll: true })
  }

  return (
    <main className="page auth-page">
      <AuthHearts />
      <Logo />
      {notice && (
        <div className="auth-notice">
          <Alert>{notice}</Alert>
        </div>
      )}
      {/* RTL: login on the right, register in the middle, the image on the left (wide screens only) */}
      <div className="auth-shell">
        <div className="auth-grid">
          <LoginCard
            email={loginEmail}
            setEmail={setLoginEmail}
            success={loginSuccess}
            clearSuccess={() => setLoginSuccess(null)}
            cardRef={loginCardRef}
            passwordRef={passwordRef}
          />
          <RegisterCard onRegistered={onRegistered} />
        </div>
        <div className="auth-hero" aria-hidden="true" />
      </div>
      <AuthFeatures />
      <footer className="page-footer">
        <Link to="/status">{LOGIN_TEXTS.statusLink}</Link>
      </footer>
    </main>
  )
}
