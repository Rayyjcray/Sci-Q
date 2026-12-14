import { useEffect, useState, type RefObject } from 'react'
import type { Character } from '../character'
import boyAtlas from './boy-movement.png'
import girlAtlas from './girl-movement.png'

const FRAME_SIZE = 64
const SPRITE_SIZE = 38
const JUMP_MS = 560
const JUMP_HEIGHT = 16
const WALK_SPEED = 24.6
const RUN_SPEED = WALK_SPEED * 1.2

// The atlas has one row per direction, grouped in idle, walk, run, jump order.
const DIRECTIONS = ['front', 'back', 'left', 'right'] as const
const ANIMATIONS = {
  idle: { row: 0, frames: 2, frameMs: 800 },
  walk: { row: 4, frames: 9, frameMs: 90 },
  run: { row: 8, frames: 8, frameMs: 65 },
  jump: { row: 12, frames: 5, frameMs: JUMP_MS / 5 },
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
  width,
  height,
  startX,
  startY,
  terrain,
}: {
  character: Character
  canvasRef: RefObject<HTMLCanvasElement | null>
  width: number
  height: number
  startX: number
  startY: number
  terrain: {
    canWalk: (x: number, y: number) => boolean
    maskCharacter: (
      context: CanvasRenderingContext2D,
      x: number,
      y: number,
      size: number,
      lift: number,
    ) => void
  }
}) {
  const [assetError, setAssetError] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const atlas = new Image()
    atlas.onerror = () => setAssetError(true)
    atlas.src = character.id === 'girl' ? girlAtlas : boyAtlas
    context.imageSmoothingEnabled = false
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const pressed = new Set<string>()
    let x = startX
    let y = startY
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
      let moving = false
      if (distance) {
        const speed = running ? RUN_SPEED : WALK_SPEED
        const nextX = Math.min(
          width - 10,
          Math.max(10, x + (dx / distance) * speed * dt),
        )
        const nextY = Math.min(
          height - 8,
          Math.max(SPRITE_SIZE, y + (dy / distance) * speed * dt),
        )
        if (nextX !== x && terrain.canWalk(nextX, y)) {
          x = nextX
          moving = true
        }
        if (nextY !== y && terrain.canWalk(x, nextY)) {
          y = nextY
          moving = true
        }
      }

      if (jumpStarted !== null && now - jumpStarted >= JUMP_MS)
        jumpStarted = null
      const nextAction =
        jumpStarted !== null
          ? 'jump'
          : moving
            ? running
              ? 'run'
              : 'walk'
            : 'idle'
      if (nextAction !== action) actionStarted = now
      action = nextAction
      direction = facing

      const jumpProgress =
        jumpStarted === null ? 0 : Math.max(0, (now - jumpStarted) / JUMP_MS)
      const lift = JUMP_HEIGHT * 4 * jumpProgress * (1 - jumpProgress)
      context.clearRect(0, 0, width, height)
      if (atlas.naturalWidth) {
        const animation = ANIMATIONS[action]
        const frameCount =
          character.id === 'girl' && action === 'walk' && direction === 'left'
            ? 8
            : animation.frames
        const frame =
          action === 'jump'
            ? Math.min(frameCount - 1, Math.floor(jumpProgress * frameCount))
            : action === 'idle' && reducedMotion.matches
              ? 0
              : Math.floor((now - actionStarted) / animation.frameMs) %
                frameCount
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
        terrain.maskCharacter(context, x, y, SPRITE_SIZE, lift)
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
  }, [canvasRef, character.id, width, height, startX, startY, terrain])

  return (
    <>
      <canvas
        className="village-character-canvas"
        ref={canvasRef}
        width={width}
        height={height}
        tabIndex={0}
        aria-label={`Control the ${character.label.toLowerCase()} character`}
        aria-describedby="village-controls"
        onPointerDown={(event) => event.currentTarget.focus()}
      />
      {assetError && (
        <p className="village-map-message" role="alert">
          Could not load character sprites.
        </p>
      )}
    </>
  )
}
