// The strip of features under the auth cards (texts in config/auth.js).
// A plain list with <strong> titles, not headings or a <section>, so the smoke test's card lookup stays unique.
import { AUTH_FEATURES, AUTH_PAGE_TEXTS } from '../../config/auth.js'
import FieldIcon from './FieldIcon.jsx'

export default function AuthFeatures() {
  return (
    <ul className="auth-features" aria-label={AUTH_PAGE_TEXTS.featuresLabel}>
      {AUTH_FEATURES.map((f) => (
        <li key={f.title} className="auth-feature">
          <span className="auth-feature-icon">
            <FieldIcon name={f.icon} className="" />
          </span>
          <div>
            <strong>{f.title}</strong>
            <p>{f.text}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
