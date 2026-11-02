import { ProfilePictureSettings } from '../../features/profile/ProfilePictureSettings'
import { useGame } from '../../features/game/useGame'

export function SettingsPage() {
  const { profile, theme, toggleMute, toggleTheme } = useGame()
  return (
    <div className="gap">
      <h1>Settings</h1>
      <ProfilePictureSettings />
      <section className="card gap" aria-labelledby="preferences-title">
        <h2 id="preferences-title">Preferences</h2>
        <div className="picture-actions">
          <button
            className="btn"
            type="button"
            aria-pressed={!profile.mute}
            aria-label="Sound effects"
            onClick={toggleMute}
          >
            Sound effects: {profile.mute ? 'Off' : 'On'}
          </button>
          <button className="btn" type="button" onClick={toggleTheme}>
            Theme: {theme}
          </button>
        </div>
      </section>
    </div>
  )
}
