// The LoveConnect wordmark with an optional tagline (tagline={null} hides it; small for the narrow pages).
import { LOGO_TAGLINE } from '../config/nav.js'

export default function Logo({ tagline = LOGO_TAGLINE, small = false }) {
  return (
    <header className={small ? 'brand brand-small' : 'brand'}>
      <h1 className="logo">
        LoveConnect <span className="heart">♥</span>
      </h1>
      {tagline && <p className="tagline">{tagline}</p>}
    </header>
  )
}
