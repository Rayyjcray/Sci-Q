import { useState } from 'react'
import { useAuth } from '../../features/auth/hooks/useAuth'
import {
  CHARACTERS,
  getCharacter,
  type Character,
} from '../../features/game/characters/character'
import { useGame } from '../../features/game/useGame'
import { supabase } from '../../lib/supabase'

export function useHero() {
  const { session } = useAuth()
  const { profile } = useGame()
  const key = 'sciq.character.' + profile.email
  const [local, setLocal] = useState(() => {
    try {
      return getCharacter(localStorage.getItem(key))
    } catch {
      return undefined
    }
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const character =
    (session ? getCharacter(session.user.user_metadata.character) : local) ??
    CHARACTERS[1]

  async function choose(next: Character) {
    if (saving || next.id === character.id) return
    setSaving(true)
    setError('')
    try {
      if (supabase) {
        const result = await supabase.auth.updateUser({
          data: { character: next.id },
        })
        if (result.error) throw result.error
      } else {
        localStorage.setItem(key, next.id)
        setLocal(next)
      }
    } catch {
      setError('Could not save your character. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return { character, choose, saving, error }
}
