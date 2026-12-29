// Shared layout of the admin area: its own top navigation (same look as the users' NavBar) + the page.
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ADMIN_NAV, ADMIN_TEXTS } from '../../config/admin.js'
import { useAuth } from '../../hooks/useAuth.js'

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onLogout() {
    setBusy(true)
    await logout('admin')
    navigate('/admin/login', { replace: true })
  }

  const close = () => setOpen(false)

  return (
    <>
      <header className="navbar admin-navbar">
        <div className="navbar-inner">
          <Link to="/admin" className="navbar-logo" onClick={close}>
            LoveConnect <span className="heart">♥</span> <span className="admin-tag">{ADMIN_TEXTS.areaTag}</span>
          </Link>
          <button
            type="button"
            className="navbar-toggle"
            aria-expanded={open}
            aria-controls="admin-menu"
            aria-label={open ? ADMIN_TEXTS.closeMenu : ADMIN_TEXTS.openMenu}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? '✕' : '☰'}
          </button>
          <div id="admin-menu" className={open ? 'navbar-menu open' : 'navbar-menu'}>
            <nav className="navbar-links" aria-label={ADMIN_TEXTS.navLabel}>
              {ADMIN_NAV.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} onClick={close}>
                  {l.label}
                </NavLink>
              ))}
            </nav>
            <div className="navbar-user">
              <span className="navbar-me">{user.full_name || user.username}</span>
              <button type="button" className="btn btn-small btn-outline" onClick={onLogout} disabled={busy}>
                {busy ? ADMIN_TEXTS.loggingOut : ADMIN_TEXTS.logout}
              </button>
            </div>
          </div>
        </div>
      </header>
      <main className="app-main admin-main">
        <Outlet />
      </main>
    </>
  )
}
