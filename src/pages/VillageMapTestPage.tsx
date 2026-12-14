import { useEffect, useRef, useState } from 'react'
import { Brand } from '../components/ui/Brand'
import { MAP_HEIGHT, MAP_WIDTH } from '../features/game/village/villageLayout'
import {
  createVillageRenderer,
  WATER_FRAME_MS,
  WATER_FRAMES,
} from '../features/game/village/villageScene'
import './VillageMapTestPage.css'

export function Component() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frame = useRef(0)
  const [scene, setScene] = useState<{ draw: (frame: number) => void }>()
  const [error, setError] = useState(false)
  const [animated, setAnimated] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let active = true
    void createVillageRenderer(canvas).then(
      (draw) => {
        if (active) setScene({ draw })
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
        <button
          className="btn sm"
          type="button"
          disabled={!scene}
          onClick={() => setAnimated((current) => !current)}
        >
          {animated ? 'Pause water' : 'Play water'}
        </button>
      </div>
      <div className="village-map-frame" aria-busy={!scene && !error}>
        <canvas
          ref={canvasRef}
          width={MAP_WIDTH}
          height={MAP_HEIGHT}
          role="img"
          aria-label="Pixel-art village with wooded paths, an orchard, a fountain square, and a river leading to the lakeside dock"
        />
        {!scene && (
          <p className="village-map-message" role={error ? 'alert' : 'status'}>
            {error ? 'Could not load the village map.' : 'Loading village…'}
          </p>
        )}
      </div>
    </main>
  )
}
