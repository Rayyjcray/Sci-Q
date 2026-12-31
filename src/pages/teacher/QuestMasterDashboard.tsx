import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { DashboardSky } from '../../components/layout/DashboardSky'
import { ThemeControls } from '../../components/ui/ThemeControls'
import { masterRoutes } from '../../features/game/lobbyRoutes'
import { useGame } from '../../features/game/useGame'
import { DashboardIcon } from '../student/DashboardIcon'
import books from '../admin/art/books.svg'
import key from '../admin/art/key.svg'
import { MasterPortrait } from './MasterPortrait'
import '../student/StudentDashboardPage.css'
import '../student/LobbyPanels.css'
import './QuestMasterDashboard.css'

const tabs = {
  '/class': <DashboardIcon name="hero" />,
  '/class/chapters': <img src={key} alt="" />,
  '/class/new': <img src={books} alt="" />,
  '/class/settings': <DashboardIcon name="gear" />,
} satisfies Record<keyof typeof masterRoutes, React.ReactNode>

export function QuestMasterDashboard() {
  const { profile, busy, logout } = useGame()
  const { pathname, search } = useLocation()
  const admin = profile.role === 'super_admin'
  return (
    <div className="student-lobby master-lobby">
      <DashboardSky />
      <div className="master-scroll" key={pathname}>
        <header className="master-header" data-admin={admin}>
          <Link
            to="/class/settings"
            className="lobby-player"
            aria-label="Profile picture settings"
          >
            <MasterPortrait />
            <span className="master-name">
              <strong>{profile.name || 'Quest Master'}</strong>
              {admin ? 'Super Admin' : 'Quest Master'}
            </span>
          </Link>
          <Link to="/" className="master-crest">
            <img src="/landing/crest.webp" alt="Sci-Q" />
          </Link>
          <div className="master-actions">
            {admin && (
              <Link className="lobby-balance" to="/admin">
                Admin
              </Link>
            )}
            <ThemeControls />
            <button
              className="lobby-balance"
              disabled={busy}
              onClick={() => void logout()}
            >
              Log out
            </button>
          </div>
        </header>
        <main id="main" className="master-body">
          <Outlet />
        </main>
      </div>
      <nav className="lobby-nav" aria-label="Main">
        {(Object.keys(tabs) as (keyof typeof masterRoutes)[]).map((path) => (
          <NavLink key={path} to={{ pathname: path, search }} end>
            {tabs[path]}
            <span>{masterRoutes[path]}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
