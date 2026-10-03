import { NavLink, Outlet } from 'react-router-dom'
import { levelOf } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { PixelIcon } from '../pixel/sprites'
import { Brand } from '../ui/Brand'
import { ThemeControls } from '../ui/ThemeControls'

const STUDENT_TABS = [
  { to: '/quests', label: 'Quests' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/avatar', label: 'Avatar' },
]
const MASTER_TABS = [
  { to: '/class', label: 'Students' },
  { to: '/class/new', label: 'Create quest' },
]

export function AppShell() {
  const { profile, logout } = useGame()
  const tabs = profile.role === 'master' ? MASTER_TABS : STUDENT_TABS
  return (
    <>
      <header className="top">
        <div className="wrap">
          <Brand />
          <nav className="tabs" aria-label="Main">
            {tabs.map((tab) => (
              <NavLink key={tab.to} to={tab.to} end className={({ isActive }) => (isActive ? 'on' : undefined)}>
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
          <button className="btn sm" type="button" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </header>
      <main id="main" className="main">
        <Outlet />
      </main>
      <nav className="bn" aria-label="Main">
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end className={({ isActive }) => (isActive ? 'on' : undefined)}>
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </>
  )
}
