// Top navigation of regular users: links with live badges (new likes, unread messages), my name and logout.
// Below 1024px the links fold into a menu button.
import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.js'
import { useSocket } from '../../hooks/useSocket.js'
import Avatar from '../Avatar.jsx'
import { fill } from '../../config/common.js'
import { NAV_LINKS, NAV_TEXTS as T } from '../../config/nav.js'

export default function NavBar() {
  const { user, logout } = useAuth()
  const { receivedCount, unreadCount } = useSocket()
  const badges = {
    likes: { count: receivedCount, label: (n) => fill(T.likesBadge, { n }) },
    chat: { count: unreadCount, label: (n) => fill(T.chatBadge, { n }) },
  }
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onLogout() {
    setBusy(true)
    await logout('user')
    navigate('/auth', { replace: true })
  }

  const close = () => setOpen(false)

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-logo" onClick={close}>
          LoveConnect <span className="heart">♥</span>
        </Link>

        <button
          type="button"
          className="navbar-toggle"
          aria-expanded={open}
          aria-controls="navbar-menu"
          aria-label={open ? T.closeMenu : T.openMenu}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? '✕' : '☰'}
          {!open && (receivedCount > 0 || unreadCount > 0) && <span className="badge badge-dot" aria-hidden="true" />}
        </button>

        <div id="navbar-menu" className={open ? 'navbar-menu open' : 'navbar-menu'}>
          <nav className="navbar-links" aria-label={T.mainNav}>
            {NAV_LINKS.map((l) => {
              const b = l.badge && badges[l.badge]
              return (
                <NavLink key={l.to} to={l.to} end={l.end} onClick={close}>
                  {l.label}
                  {b && b.count > 0 && (
                    <span className="badge" data-badge={l.badge} aria-label={b.label(b.count)}>
                      {b.count}
                    </span>
                  )}
                </NavLink>
              )
            })}
          </nav>
          <div className="navbar-user">
            <Link to="/profile" className="navbar-me" onClick={close}>
              <Avatar user={user} size={34} />
              <span>{user.full_name || user.username}</span>
            </Link>
            <button type="button" className="btn btn-small btn-outline" onClick={onLogout} disabled={busy}>
              {busy ? T.loggingOut : T.logout}
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
