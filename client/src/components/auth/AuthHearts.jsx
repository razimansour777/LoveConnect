// Soft decorative hearts behind the auth page. Positions and sizes are in theme.css (.auth-heart-N).
const COUNT = 8

export default function AuthHearts() {
  return (
    <div className="auth-hearts" aria-hidden="true">
      {Array.from({ length: COUNT }, (_, i) => (
        <svg key={i} className={`auth-heart auth-heart-${i + 1}`} viewBox="0 0 24 24" focusable="false">
          <path d="M12 21s-8.5-5.2-8.5-11.2A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 8.5 2.8C20.5 15.8 12 21 12 21Z" />
        </svg>
      ))}
    </div>
  )
}
