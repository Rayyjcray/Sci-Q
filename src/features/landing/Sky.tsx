import { useGame } from '../game/useGame'
import { CanopyBreeze } from './CanopyBreeze'
import './sky.css'

export function SkyClouds() {
  return <div className="skyClouds" aria-hidden="true" />
}

export function SkyLandscape() {
  return (
    <div className="skyLandscape" aria-hidden="true">
      <SkyClouds />
      <CanopyBreeze />
    </div>
  )
}

export function SkyControls() {
  const { profile, toggleMute, theme, toggleTheme, busy } = useGame()
  return (
    <div className="skyControls">
      <button
        aria-label="Sound effects"
        title={profile.mute ? 'Enable sound' : 'Mute sound'}
        aria-pressed={!profile.mute}
        onClick={toggleMute}
        disabled={busy}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9h4l5-5v16l-5-5H3z" />
          <path
            d={
              profile.mute
                ? 'M16 10l5 5m0-5-5 5'
                : 'M16 8q4 4 0 8m3-11q7 7 0 14'
            }
          />
        </svg>
      </button>
      <button
        aria-label="Switch light or dark theme"
        title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        onClick={toggleTheme}
        disabled={busy}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {theme === 'dark' ? (
            <path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
            </>
          )}
        </svg>
      </button>
    </div>
  )
}
