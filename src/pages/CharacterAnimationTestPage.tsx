import { useRef, useState } from 'react'
import { Brand } from '../components/ui/Brand'
import { CHARACTERS } from '../features/game/characters/character'
import { CharacterMovementStage } from '../features/game/characters/movement/CharacterMovementStage'
import './CharacterAnimationTestPage.css'

export function Component() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [character, setCharacter] = useState<(typeof CHARACTERS)[number]>(
    CHARACTERS[0],
  )

  return (
    <main id="main" className="movement-page">
      <header className="movement-header">
        <Brand />
        <div
          className="movement-characters"
          role="group"
          aria-label="Character"
        >
          {CHARACTERS.map((option) => (
            <button
              className="btn sm"
              type="button"
              key={option.id}
              aria-pressed={character.id === option.id}
              onClick={() => {
                if (character.id === option.id) canvasRef.current?.focus()
                setCharacter(option)
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>
      <h1>Character animation test</h1>
      <CharacterMovementStage
        key={character.id}
        character={character}
        canvasRef={canvasRef}
      />
      <ul id="movement-controls" className="movement-controls">
        <li>
          <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> Walk
        </li>
        <li>
          <kbd>Shift</kbd> + move to run
        </li>
        <li>
          <kbd>Space</kbd> Jump
        </li>
      </ul>
    </main>
  )
}
