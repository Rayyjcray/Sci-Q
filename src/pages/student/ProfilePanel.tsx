import type { Character } from '../../features/game/characters/character'
import { levelOf } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { ProfilePictureSettings } from '../../features/profile/ProfilePictureSettings'
import { DashboardIcon } from './DashboardIcon'
import { Portrait } from './HeroPanel'
import './ProfilePanel.css'

export function ProfilePanel({ character }: { character: Character }) {
  const { profile, theme, toggleMute, toggleTheme, dashboard, busy, logout } =
    useGame()

  return (
    <div className="lobby-profile">
      <ProfilePictureSettings
        preview={
          <header className="lobby-banner profile-identity">
            <Portrait character={character} />
            <h3>
              {profile.name || 'Explorer'}{' '}
              <span>Lv. {levelOf(profile.exp)}</span>
            </h3>
            <p>{profile.email}</p>
          </header>
        }
      />
      <section
        className="profile-preferences"
        aria-label="Sound and appearance"
      >
        <h3>Sound &amp; appearance</h3>
        <button
          type="button"
          disabled={busy}
          aria-pressed={!profile.mute}
          onClick={toggleMute}
        >
          <DashboardIcon name="speaker" />
          Sound effects
        </button>
        <button
          type="button"
          disabled={busy}
          aria-pressed={theme === 'dark'}
          onClick={toggleTheme}
        >
          <DashboardIcon name="night" />
          Night mode
        </button>
        <small>
          {dashboard
            ? 'Preferences are saved to your account.'
            : 'Preferences are saved on this device.'}
        </small>
      </section>
      <button
        className="lobby-button"
        type="button"
        disabled={busy}
        onClick={() => void logout()}
      >
        Log out
      </button>
    </div>
  )
}
