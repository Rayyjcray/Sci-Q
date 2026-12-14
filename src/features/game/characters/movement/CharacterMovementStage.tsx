import { useEffect, useState, type RefObject } from 'react'
import type { Character } from '../character'
import boyAtlas from './boy-movement.png'
import girlAtlas from './girl-movement.png'

const WIDTH = 640
const HEIGHT = 360
const FRAME_SIZE = 64
const SPRITE_SIZE = 112
const JUMP_MS = 560
const JUMP_HEIGHT = 62
const WALK_SPEED = 145
const RUN_SPEED = 260

// The atlas has one row per direction, grouped in idle, walk, run, jump order.
const DIRECTIONS = ['front', 'back', 'left', 'right'] as const
const ANIMATIONS = {
  idle: { row: 0, frames: 2, frameMs: 800, label: 'Idle' },
  walk: { row: 4, frames: 9, frameMs: 90, label: 'Walking' },
  run: { row: 8, frames: 8, frameMs: 65, label: 'Running' },
  jump: { row: 12, frames: 5, frameMs: JUMP_MS / 5, label: 'Jumping' },
} as const

type Direction = (typeof DIRECTIONS)[number]
type Action = keyof typeof ANIMATIONS
const KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  'Space',
])

export function CharacterMovementStage({
  character,
  canvasRef,
}: {
  character: Character
  canvasRef: RefObject<HTMLCanvasElement | null>
}) {
  const [motion, setMotion] = useState<{
    action: Action
    direction: Direction
  }>({
    action: 'idle',
    direction: 'front',
  })
  const [assetError, setAssetError] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const atlas = new Image()
    atlas.onerror = () => setAssetError(true)
    atlas.src = character.id === 'girl' ? girlAtlas : boyAtlas
    context.imageSmoothingEnabled = false

    const pressed = new Set<string>()
    let x = WIDTH / 2
    let y = HEIGHT * 0.62
    let direction: Direction = 'front'
    let action: Action = 'idle'
    let actionStarted = performance.now()
    let previousTime = actionStarted
    let jumpStarted: number | null = null
    let frameRequest = 0

    function press(event: KeyboardEvent) {
      if (
        !KEYS.has(event.code) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return
      event.preventDefault()
      pressed.add(event.code)
      if (event.code === 'Space' && !event.repeat && jumpStarted === null)
        jumpStarted = performance.now()
    }

    function release(event: KeyboardEvent) {
      if (pressed.delete(event.code)) event.preventDefault()
    }

    const clearKeys = () => pressed.clear()

    const draw = (now: number) => {
      const dt = Math.min((now - previousTime) / 1000, 0.05)
      previousTime = now
      const dx = Number(pressed.has('KeyD')) - Number(pressed.has('KeyA'))
      const dy = Number(pressed.has('KeyS')) - Number(pressed.has('KeyW'))
      const distance = Math.hypot(dx, dy)
      const running = pressed.has('ShiftLeft') || pressed.has('ShiftRight')
      const facing = dx
        ? dx > 0
          ? 'right'
          : 'left'
        : dy
          ? dy > 0
            ? 'front'
            : 'back'
          : direction
      if (distance) {
        const speed = running ? RUN_SPEED : WALK_SPEED
        x = Math.min(WIDTH - 38, Math.max(38, x + (dx / distance) * speed * dt))
        y = Math.min(
          HEIGHT - 24,
          Math.max(SPRITE_SIZE + JUMP_HEIGHT, y + (dy / distance) * speed * dt),
        )
      }

      if (jumpStarted !== null && now - jumpStarted >= JUMP_MS)
        jumpStarted = null
      const nextAction =
        jumpStarted !== null
          ? 'jump'
          : distance
            ? running
              ? 'run'
              : 'walk'
            : 'idle'
      if (nextAction !== action || facing !== direction) {
        if (nextAction !== action) actionStarted = now
        action = nextAction
        direction = facing
        setMotion({ action, direction })
      }

      const jumpProgress =
        jumpStarted === null ? 0 : Math.max(0, (now - jumpStarted) / JUMP_MS)
      const lift = JUMP_HEIGHT * 4 * jumpProgress * (1 - jumpProgress)
      context.clearRect(0, 0, WIDTH, HEIGHT)
      if (atlas.naturalWidth) {
        const animation = ANIMATIONS[action]
        const frameCount =
          character.id === 'girl' && action === 'walk' && direction === 'left'
            ? 8
            : animation.frames
        const frame =
          action === 'jump'
            ? Math.min(frameCount - 1, Math.floor(jumpProgress * frameCount))
            : Math.floor((now - actionStarted) / animation.frameMs) % frameCount
        const row = animation.row + DIRECTIONS.indexOf(direction)
        context.drawImage(
          atlas,
          frame * FRAME_SIZE,
          row * FRAME_SIZE,
          FRAME_SIZE,
          FRAME_SIZE,
          Math.round(x - SPRITE_SIZE / 2),
          Math.round(y - SPRITE_SIZE - lift),
          SPRITE_SIZE,
          SPRITE_SIZE,
        )
      }
      frameRequest = requestAnimationFrame(draw)
    }

    canvas.addEventListener('keydown', press)
    canvas.addEventListener('keyup', release)
    canvas.addEventListener('blur', clearKeys)
    window.addEventListener('blur', clearKeys)
    canvas.focus({ preventScroll: true })
    frameRequest = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frameRequest)
      canvas.removeEventListener('keydown', press)
      canvas.removeEventListener('keyup', release)
      canvas.removeEventListener('blur', clearKeys)
      window.removeEventListener('blur', clearKeys)
      atlas.onerror = null
    }
  }, [canvasRef, character.id])

  return (
    <>
      <div className="movement-stage">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          tabIndex={0}
          aria-label={`${character.label} movement arena`}
          aria-describedby="movement-controls"
          onPointerDown={(event) => event.currentTarget.focus()}
        />
      </div>
      <output className="movement-status" aria-live="off">
        {assetError
          ? 'Could not load character sprites.'
          : `${ANIMATIONS[motion.action].label} · ${motion.direction}`}
      </output>
    </>
  )
}
