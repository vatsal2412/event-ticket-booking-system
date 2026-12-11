import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function signOut() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell min-h-screen">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className="site-header">
        <NavLink aria-label="Eventide home" className="brand" to="/events">
          <span aria-hidden="true" className="brand-mark">
            E
          </span>
          <span>eventide</span>
        </NavLink>
        <nav aria-label="Main navigation" className="main-nav">
          <NavLink to="/events">Explore</NavLink>
          <NavLink to="/bookings">My bookings</NavLink>
          {user?.role === 'ADMIN' && <NavLink to="/admin">Manage events</NavLink>}
        </nav>
        <div className="account-actions">
          <span className="account-name">{user?.name}</span>
          <button className="button button-quiet" onClick={signOut} type="button">
            Sign out
          </button>
        </div>
      </header>
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
      <footer className="site-footer">
        <span>eventide</span>
        <span>Make room for live.</span>
      </footer>
    </div>
  )
}
