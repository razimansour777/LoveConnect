// How a profile looks to other users. Used by /users/:id AND /profile/preview,
// both fed by GET /api/users/:id, so "view my profile" is exactly what others see.
import { COMMON_TEXTS, FIELD_LABELS as F, fill } from '../../config/common.js'
import { PROFILE_CARD_TEXTS as T } from '../../config/profile.js'

export default function ProfileCard({ profile }) {
  const name = profile.full_name || profile.username
  return (
    <article className="card profile-card">
      <div className="profile-photo">
        {profile.profile_image_url ? (
          <img src={profile.profile_image_url} alt={fill(COMMON_TEXTS.photoAlt, { name })} />
        ) : (
          <div className="profile-photo-empty" aria-label={T.noPhoto}>
            <span className="heart">♥</span>
          </div>
        )}
      </div>

      <div className="profile-body">
        <h2 className="profile-name">
          {name}
          {profile.age != null && <span className="profile-age">, {profile.age}</span>}
        </h2>
        <p className="profile-meta">
          <span dir="ltr">@{profile.username}</span>
          {profile.gender && <span>{profile.gender}</span>}
          {profile.location && <span>📍 {profile.location}</span>}
        </p>

        <section>
          <h3>{F.bio}</h3>
          <p className="profile-bio">{profile.bio || T.noBio}</p>
        </section>

        <section>
          <h3>{F.interests}</h3>
          {profile.interests.length ? (
            <ul className="chips">
              {profile.interests.map((i) => (
                <li key={i} className="chip chip-static">
                  {i}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{T.noInterests}</p>
          )}
        </section>
      </div>
    </article>
  )
}
