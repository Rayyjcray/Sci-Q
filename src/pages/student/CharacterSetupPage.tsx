import { useState, type FormEvent } from 'react'
import { Brand } from '../../components/ui/Brand'
import { CharacterIdleSprite } from '../../features/game/characters/CharacterIdleSprite'
import {
  CHARACTERS,
  type Character,
} from '../../features/game/characters/character'
import { useGame } from '../../features/game/useGame'
import { supabase } from '../../lib/supabase'
import './CharacterSetupPage.css'

export function CharacterSetupPage() {
  const { logout } = useGame()
  const [selected, setSelected] = useState<Character['id']>()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || !supabase || saving) return
    setSaving(true)
    setError('')
    try {
      const { error } = await supabase.auth.updateUser({
        data: { character: selected },
      })
      if (error) throw error
    } catch {
      setError('Could not save your character. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main id="main" className="character-setup">
      <header className="character-setup-header">
        <Brand />
        <button
          className="btn ghost sm"
          type="button"
          disabled={saving}
          onClick={() => void logout()}
        >
          Log out
        </button>
      </header>
      <form
        className="character-setup-panel"
        onSubmit={(event) => void save(event)}
      >
        <h1>Choose your character</h1>
        <fieldset className="character-options" disabled={saving}>
          <legend className="sr-only">Character</legend>
          {CHARACTERS.map((character) => (
            <label className="character-option" key={character.id}>
              <input
                className="sr-only"
                type="radio"
                name="character"
                value={character.id}
                checked={selected === character.id}
                onChange={() => setSelected(character.id)}
              />
              <span className="character-option-card">
                <span className="character-option-backdrop">
                  <CharacterIdleSprite
                    character={character}
                    className="character-option-sprite"
                  />
                </span>
                <span>{character.label}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {error && (
          <p className="fb bad" role="alert">
            {error}
          </p>
        )}
        <button
          className="btn pri"
          type="submit"
          disabled={!selected || saving}
        >
          {saving ? 'Saving…' : 'Continue'}
        </button>
      </form>
    </main>
  )
}
