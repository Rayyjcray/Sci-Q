import { GLYPHS, type Eq, type GlyphName } from '../../features/game/content'

function glyphPath(rows: readonly string[]) {
  let path = ''
  rows.forEach((row, y) => {
    ;[...row].forEach((cell, x) => {
      if (cell === '1') path += `M${x} ${y}h1v1h-1z`
    })
  })
  return path
}

const PATHS = Object.fromEntries(
  (Object.keys(GLYPHS) as GlyphName[]).map((name) => [name, glyphPath(GLYPHS[name])]),
) as Record<GlyphName, string>

export function PixelIcon({ name, size = 16 }: { name: GlyphName; size?: number }) {
  return (
    <svg viewBox="0 0 8 8" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">
      <path fill="currentColor" d={PATHS[name]} />
    </svg>
  )
}

const AVATAR_COLORS: Record<string, string> = {
  H: '#5f4632',
  T: '#bf5b45',
  F: '#f2d8b0',
  E: '#3d3226',
  G: '#3d3226',
  B: '#4f83b8',
  K: '#e0af3c',
}

export function Avatar({ size, eq, label = 'Your avatar' }: { size: number; eq: Eq; label?: string }) {
  const rows = [
    eq.hat ? '..TTTTTT..' : '...HHHH...',
    eq.hat ? '.TTTTTTTT.' : '..HHHHHH..',
    '.HHHHHHHH.',
    '.FFFFFFFF.',
    eq.gl ? '.GGFFFFGG.' : '.FEFFFFEF.',
    '.FFFFFFFF.',
    '..BBBBBB..',
    eq.cape ? 'KBBBBBBBBK' : '.BBBBBBBB.',
    'BBBBBBBBBB',
  ]
  const rects: { x: number; y: number; fill: string }[] = []
  rows.forEach((row, y) => {
    ;[...row].forEach((cell, x) => {
      if (AVATAR_COLORS[cell]) rects.push({ x, y, fill: AVATAR_COLORS[cell] })
    })
  })
  return (
    <svg viewBox="0 0 10 9" width={size} height={size * 0.9} shapeRendering="crispEdges" role="img" aria-label={label}>
      {rects.map((rect) => (
        <rect key={`${rect.x}-${rect.y}`} x={rect.x} y={rect.y} width="1" height="1" fill={rect.fill} />
      ))}
    </svg>
  )
}

const SLIME = ['....GGGG....', '..GGGGGGGG..', '.GGhhGGGGGG.', '.GWEGGGGWEG.', 'GGGGGGGGGGGG', 'GGGGGDDGGGGG', 'GGGGGGGGGGGG', '.DDDDDDDDDD.']
const SLIME_COLORS: Record<string, string> = { G: '#7fa65a', h: '#a8cc86', D: '#4f7f3a', W: '#fff', E: '#3d3226' }

export function Slime() {
  const rects: { x: number; y: number; fill: string }[] = []
  SLIME.forEach((row, y) => {
    ;[...row].forEach((cell, x) => {
      if (SLIME_COLORS[cell]) rects.push({ x, y, fill: SLIME_COLORS[cell] })
    })
  })
  return (
    <svg viewBox="0 0 12 8" width="96" height="64" shapeRendering="crispEdges" role="img" aria-label="Slime enemy">
      {rects.map((rect) => (
        <rect key={`${rect.x}-${rect.y}`} x={rect.x} y={rect.y} width="1" height="1" fill={rect.fill} />
      ))}
    </svg>
  )
}

function sceneRects() {
  const width = 48
  const height = 27
  const rects: { x: number; y: number; w: number; h: number; fill: string }[] = []
  const add = (x: number, y: number, w: number, h: number, fill: string) => rects.push({ x, y, w, h, fill })
  for (let y = 0; y < 16; y++) add(0, y, width, 1, Math.floor(y / 3) % 2 ? '#a9cbe3' : '#bcd7ea')
  add(38, 3, 3, 3, '#f6d96b')
  ;[
    [5, 4],
    [25, 7],
  ].forEach(([x, y]) => {
    add(x, y, 7, 2, '#fff')
    add(x + 1, y - 1, 5, 1, '#fff')
  })
  for (let x = 0; x < width; x++) {
    const top = 15 + Math.round(2 * Math.abs(Math.sin(x / 6)))
    add(x, top, 1, height - top, '#7fa65a')
    add(x, top, 1, 1, '#9dc07b')
  }
  for (let y = 19; y < height; y++) {
    const center = 24 + Math.round(3 * Math.sin(y / 2.5))
    const span = (y - 17) * 2
    add(center - (span >> 1), y, span, 1, '#e9ddc0')
  }
  add(8, 12, 1, 5, '#7a5a43')
  add(6, 9, 5, 4, '#4f7f3a')
  add(40, 13, 1, 4, '#7a5a43')
  add(38, 10, 5, 4, '#4f7f3a')
  return rects
}

const SCENE = sceneRects()

export function PixelScene() {
  return (
    <>
      <svg viewBox="0 0 48 27" preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true" style={{ width: '100%', height: '100%' }}>
        {SCENE.map((rect, index) => (
          <rect key={index} x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill={rect.fill} />
        ))}
      </svg>
      <i className="cl" />
      <i className="cl" style={{ top: '34%', animationDelay: '-22s', opacity: 0.7 }} />
    </>
  )
}

export function Hearts({ filled, shake = false, size = 20, maximum = 3 }: { filled: number; shake?: boolean; size?: number; maximum?: number }) {
  return (
    <span aria-label={`${filled} hearts left`}>
      {Array.from({ length: maximum }, (_, index) => (
        <span key={index} className={shake && index === filled ? 'hit' : undefined} style={{ color: index < filled ? 'var(--bad)' : 'var(--ln2)' }}>
          <PixelIcon name="heart" size={size} />
        </span>
      ))}
    </span>
  )
}
