import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useSafeMode } from '../context/SafeModeContext.jsx'
import SafeModeToggle from './SafeModeToggle.jsx'

export default function Navbar() {
  const { safeMode } = useSafeMode()
  const { user, logout } = useAuth()

  return (
    <nav className={`navbar ${safeMode ? 'navbar-safe' : 'navbar-unsafe'}`}>
      <span className="brand">📚 BSIUI Library</span>
      <NavLink to="/books">Katalog</NavLink>
      {!user && <NavLink to="/login">Logowanie</NavLink>}
      <span className="spacer" />
      {user && (
        <span className="user">
          {user.username} ({user.role})
          <button type="button" className="link-button" onClick={logout}>
            Wyloguj
          </button>
        </span>
      )}
      <SafeModeToggle />
    </nav>
  )
}
