import { useGame } from '../../features/game/useGame'

export function SoundButton() {
  const { profile, toggleMute, busy } = useGame()
  return (
    <button
      className="btn ghost sm"
      type="button"
      disabled={busy}
      onClick={toggleMute}
      aria-pressed={!profile.mute}
      aria-label="Sound effects"
    >
      {profile.mute ? 'Sound off' : 'Sound on'}
    </button>
  )
}

export function ThemeControls() {
  const { theme, toggleTheme, busy } = useGame()
  return (
    <>
      <SoundButton />
      <button
        className="btn ghost sm"
        type="button"
        disabled={busy}
        onClick={toggleTheme}
        aria-label="Switch light or dark theme"
      >
        {theme === 'dark' ? 'Light' : 'Dark'}
      </button>
    </>
  )
}
