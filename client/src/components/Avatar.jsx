// Round profile picture, or the first letter of the name when there is no image.
export default function Avatar({ user, size = 40 }) {
  const name = user?.full_name || user?.username || ''
  const style = { width: size, height: size, fontSize: size * 0.42 }
  if (user?.profile_image_url) {
    return <img className="avatar" style={style} src={user.profile_image_url} alt={name} />
  }
  return (
    <span className="avatar avatar-empty" style={style} aria-hidden="true">
      {name.trim().charAt(0) || '♥'}
    </span>
  )
}
