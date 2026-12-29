import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { levelOf } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { PixelIcon } from '../pixel/sprites'
import { Brand } from '../ui/Brand'
import { ThemeControls } from '../ui/ThemeControls'
import { ProfilePicture } from '../../features/profile/ProfilePicture'

const STUDENT_TABS = [
  { to: '/dashboard', label: 'Home' },
  { to: '/quests', label: 'Quests' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/inventory', label: 'Inventory' },
  { to: '/settings', label: 'Settings' },
]
const MASTER_TABS = [
  { to: '/class', label: 'Students' },
  { to: '/class/chapters', label: 'Chapter access' },
  { to: '/class/new', label: 'Create quest' },
  { to: '/class/settings', label: 'Settings' },
]

export function AppShell() {
  const { profile, logout } = useGame()
  const location = useLocation()
  const tabs =
    profile.role === 'super_admin'
      ? [{ to: '/admin', label: 'Admin' }, ...MASTER_TABS]
      : profile.role === 'master'
        ? MASTER_TABS
        : STUDENT_TABS
  if (profile.role === 'student' && location.pathname === '/dashboard') {
    return (
      <main id="main">
        <Outlet />
      </main>
    )
  }
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Brand />
          <nav className="tabs" aria-label="Main">
            {tabs.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end
                className={({ isActive }) => (isActive ? 'on' : undefined)}
              >
                {tab.label}
              </NavLink>
            ))}
          </nav>
          <span className="grow" />
          {profile.role === 'student' && (
            <span className="chip g">
              <PixelIcon name="star" size={12} /> Lv {levelOf(profile.exp)}
            </span>
          )}
          <ThemeControls />
          <NavLink
            to={profile.role !== 'student' ? '/class/settings' : '/settings'}
            aria-label="Profile picture settings"
          >
            <ProfilePicture size={36} />
          </NavLink>
          <button
            className="btn sm"
            type="button"
            onClick={() => void logout()}
          >
            Log out
          </button>
        </div>
      </header>
      <main id="main" className="main">
        <Outlet />
      </main>
      <nav className="bn" aria-label="Main">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end
            className={({ isActive }) => (isActive ? 'on' : undefined)}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </>
  )
}
