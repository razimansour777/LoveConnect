// My profile exactly as others see it: the same public endpoint and the same card as /users/:id.
import { Link } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import PageLoader from '../components/PageLoader.jsx'
import ProfileCard from '../components/profile/ProfileCard.jsx'
import { PREVIEW_TEXTS as T } from '../config/profile.js'
import { useAuth } from '../hooks/useAuth.js'
import { useProfile } from '../hooks/useProfile.js'

export default function ProfilePreviewPage() {
  const { user } = useAuth()
  // Re-fetch whenever my own data changes (after a save or upload).
  const { loading, profile, error } = useProfile(user.user_id, JSON.stringify(user))

  return (
    <div className="page-narrow">
      <div className="preview-banner">
        <span>{T.banner}</span>
        <Link to="/profile" className="btn btn-small">
          {T.edit}
        </Link>
      </div>
      {loading ? (
        <PageLoader />
      ) : error ? (
        <div className="card">
          <Alert>{error.message}</Alert>
        </div>
      ) : (
        <ProfileCard profile={profile} />
      )}
    </div>
  )
}
