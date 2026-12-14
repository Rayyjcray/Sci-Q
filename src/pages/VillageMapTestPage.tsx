import { useEffect, useRef, useState } from 'react'
import { Brand } from '../components/ui/Brand'
import {
  CHARACTERS,
  type Character,
} from '../features/game/characters/character'
import { CharacterMovementStage } from '../features/game/characters/movement/CharacterMovementStage'
import { MAP_HEIGHT, MAP_WIDTH } from '../features/game/village/villageLayout'
import {
  createVillageRenderer,
  WATER_FRAME_MS,
  WATER_FRAMES,
} from '../features/game/village/villageScene'
import './VillageMapTestPage.css'

export function Component() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const characterCanvasRef = useRef<HTMLCanvasElement>(null)
  const frame = useRef(0)
  const [character, setCharacter] = useState<Character>(CHARACTERS[0])
  const [scene, setScene] =
    useState<Awaited<ReturnType<typeof createVillageRenderer>>>()
  const [error, setError] = useState(false)
  const [animated, setAnimated] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let active = true
    void createVillageRenderer(canvas).then(
      (renderer) => {
        if (active) setScene(renderer)
      },
      () => {
        if (active) setError(true)
      },
    )
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const applyPreference = (event: MediaQueryListEvent) =>
      setAnimated(!event.matches)
    preference.addEventListener('change', applyPreference)
    return () => preference.removeEventListener('change', applyPreference)
  }, [])

  useEffect(() => {
    if (!scene) return
    scene.draw(frame.current)
    if (!animated) return
    const timer = window.setInterval(() => {
      frame.current = (frame.current + 1) % WATER_FRAMES
      scene.draw(frame.current)
    }, WATER_FRAME_MS)
    return () => window.clearInterval(timer)
  }, [scene, animated])

  return (
    <main id="main" className="village-map-page">
      <header className="village-map-bar">
        <Brand />
      </header>
      <div className="village-map-heading">
        <h1>Village map</h1>
        <div className="village-map-tools">
          <div
            className="village-map-tools"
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
                  if (character.id === option.id)
                    characterCanvasRef.current?.focus({ preventScroll: true })
                  setCharacter(option)
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <button
            className="btn sm"
            type="button"
            disabled={!scene}
            onClick={() => setAnimated((current) => !current)}
          >
            {animated ? 'Pause water' : 'Play water'}
          </button>
        </div>
      </div>
      <div className="village-map-frame" aria-busy={!scene && !error}>
        <canvas
          ref={canvasRef}
          width={MAP_WIDTH}
          height={MAP_HEIGHT}
          role="img"
          aria-label="Pixel-art village with wooded paths, an orchard, a fountain square, and a river leading to the lakeside dock"
        />
        {scene && (
          <CharacterMovementStage
            key={character.id}
            character={character}
            canvasRef={characterCanvasRef}
            width={MAP_WIDTH}
            height={MAP_HEIGHT}
            startX={355}
            startY={199}
            terrain={scene}
          />
        )}
        {!scene && (
          <p className="village-map-message" role={error ? 'alert' : 'status'}>
            {error ? 'Could not load the village map.' : 'Loading village…'}
          </p>
        )}
      </div>
      <ul className="village-controls" id="village-controls">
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
