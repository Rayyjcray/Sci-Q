import { ThemeControls } from '../../components/ui/ThemeControls'
import { useGame } from '../../features/game/useGame'
import { ProfilePictureSettings } from '../../features/profile/ProfilePictureSettings'

export function SettingsPage() {
  const { profile, dashboard, busy, logout } = useGame()
  return (
    <div className="gap" style={{ maxWidth: 640 }}>
      <h1>Settings</h1>
      <ProfilePictureSettings />
      <section className="card gap">
        <h2>Sound & appearance</h2>
        <p className="muted">
          {dashboard
            ? 'Your preferences are saved to your account.'
            : 'Your preferences are saved on this device.'}
        </p>
        <div className="row" aria-busy={busy}>
          <ThemeControls />
        </div>
      </section>
      <section className="card gap">
        <h2>School account</h2>
        <p>{profile.name}</p>
        <p className="muted">{profile.email}</p>
        <button
          className="btn"
          type="button"
          disabled={busy}
          onClick={() => void logout()}
        >
          Log out
        </button>
      </section>
    </div>
  )
}
