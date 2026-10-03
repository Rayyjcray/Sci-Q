import { useGame } from '../../features/game/useGame'

export function SoundButton() {
  const { profile, toggleMute } = useGame()
  return (
    <button className="btn ghost sm" type="button" onClick={toggleMute} aria-pressed={!profile.mute} aria-label="Sound effects">
      {profile.mute ? 'Sound off' : 'Sound on'}
    </button>
  )
}

export function ThemeControls() {
  const { theme, toggleTheme } = useGame()
  return (
    <>
      <SoundButton />
      <button className="btn ghost sm" type="button" onClick={toggleTheme} aria-label="Switch light or dark theme">
        {theme === 'dark' ? 'Light' : 'Dark'}
      </button>
    </>
  )
}
