// Another user's public profile (/users/:id) with the like and report buttons.
import { Link, useParams } from 'react-router-dom'
import Alert from '../components/Alert.jsx'
import PageLoader from '../components/PageLoader.jsx'
import LikeButton from '../components/likes/LikeButton.jsx'
import ProfileCard from '../components/profile/ProfileCard.jsx'
import ReportButton from '../components/reports/ReportButton.jsx'
import { PREVIEW_TEXTS } from '../config/profile.js'
import { useAuth } from '../hooks/useAuth.js'
import { useLikeStatuses } from '../hooks/useLikeStatuses.js'
import { useProfile } from '../hooks/useProfile.js'
import { useReportStatuses } from '../hooks/useReportStatuses.js'
import { displayName } from '../utils/format.js'

export default function PublicProfilePage() {
  const { id } = useParams()
  const { user } = useAuth()
  const { loading, profile, error } = useProfile(id)

  // The like button lives OUTSIDE ProfileCard, so /profile/preview stays exactly what others see.
  const canLike = user?.account_type === 'user' && !!profile && profile.user_id !== user.user_id
  const [statuses, setStatus] = useLikeStatuses(profile ? [profile.user_id] : [], canLike)
  // Same rule for reporting: a regular user, not on their own profile.
  const [reported, markReported] = useReportStatuses(profile ? [profile.user_id] : [], canLike)

  if (loading) return <PageLoader />
  return (
    <div className="page-narrow">
      {error ? (
        <div className="card">
          <Alert>{error.message}</Alert>
          <Link to="/">{PREVIEW_TEXTS.backHome}</Link>
        </div>
      ) : (
        <>
          <ProfileCard profile={profile} />
          {canLike && (
            <div className="card like-card">
              <LikeButton
                userId={profile.user_id}
                status={statuses[profile.user_id]}
                onStatus={(s) => setStatus(profile.user_id, s)}
              />
            </div>
          )}
          {canLike && (
            <div className="report-row">
              <ReportButton
                userId={profile.user_id}
                name={displayName(profile)}
                reported={reported[profile.user_id]}
                onReported={() => markReported(profile.user_id)}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
