import { useGame } from '../../features/game/useGame'
import { DashboardIcon } from '../../pages/student/DashboardIcon'
import './ThemeControls.css'

export function ThemeControls() {
  const { busy, toggleMute, profile, toggleTheme, theme } = useGame()
  return (
    <div className="dashboard-tools">
      <button
        type="button"
        className="lobby-balance"
        disabled={busy}
        onClick={toggleMute}
        aria-label="Sound effects"
        aria-pressed={!profile.mute}
        title={profile.mute ? 'Sound off' : 'Sound on'}
      >
        <DashboardIcon name="speaker" />
        <span>Sound {profile.mute ? 'off' : 'on'}</span>
      </button>
      <button
        type="button"
        className="lobby-tool"
        disabled={busy}
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to day' : 'Switch to night'}
      >
        <DashboardIcon name={theme === 'dark' ? 'moon' : 'sun'} />
      </button>
    </div>
  )
}
