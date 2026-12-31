// Run with node scripts/generate-battle-art.mjs after editing the pixel art.
import { mkdirSync, writeFileSync } from 'node:fs'

;('use strict')
function raster(width, height, paint) {
  const rects = []
  for (let y = 0; y < height; y++) {
    let x = 0
    while (x < width) {
      const color = paint(x, y)
      let end = x + 1
      if (color) {
        while (end < width && paint(end, y) === color) end++
        rects.push({ x, y, w: end - x, fill: color })
      }
      x = end
    }
  }
  return rects
}
const SKY = ['#69b0e6', '#7fbdea', '#95caee', '#abd7f2', '#c3e4f6', '#d9eff9']
const CLOUDS = [
  [7, 4],
  [48, 9],
  [70, 3],
  [27, 12],
]
const CLOUD_BANDS = [
  [3, 8],
  [1, 10],
  [0, 11],
  [1, 10],
]
function cloud(x, y) {
  for (const [cx, cy] of CLOUDS) {
    const band = CLOUD_BANDS[y - cy]
    if (band && x - cx >= band[0] && x - cx <= band[1]) {
      if (y - cy === 3) return '#d4e4f2'
      if (y - cy) return '#f4f9fd'
      return '#fff'
    }
  }
  return null
}
const FIELD = raster(90, 66, (x, y) => {
  if (y >= 23) {
    const stripe = (Math.floor(y / 4) % 2) ^ Number(y % 4 === 3 && (x + y) % 2)
    if ((x * 13 + y * 7) % 29 === 0) return '#5b9142'
    if ((x * 11 + y * 5) % 31 === 1) return '#9ed06c'
    return stripe ? '#7db85a' : '#74ad52'
  }
  const hill = Math.round(18 + 2 * Math.sin(x / 9) + 1.5 * Math.sin(x / 4.3))
  const ridge = Math.round(21 + 1.5 * Math.sin(x / 7 + 2))
  if (y >= ridge) return y === ridge ? '#86b87a' : '#6c9f62'
  if (y >= hill) return y === hill ? '#a3cc9a' : '#8bb682'
  const puff = cloud(x, y)
  if (puff) return puff
  const band = Math.min(5, Math.floor(y / 4))
  return y % 4 === 3 && (x + y) % 2 && band < 5 ? SKY[band + 1] : SKY[band]
})
function platformRects(width) {
  const center = (width - 1) / 2
  const inside = (x, y) =>
    x >= 0 &&
    x < width &&
    y >= 0 &&
    y < 9 &&
    ((x - center) / (width / 2)) ** 2 + ((y - 4) / 4.5) ** 2 <= 1
  return raster(width, 9, (x, y) => {
    if (!inside(x, y)) return null
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y + 1))
      return '#6d5238'
    if (!inside(x, y - 1)) return '#fff4d0'
    if (y <= 5) return (x + y) % 2 ? '#ead9a6' : '#e0cd96'
    return '#b99d68'
  })
}
const PLATFORMS = {
  30: platformRects(30),
  36: platformRects(36),
}
const SLIME = raster(24, 18, (x, y) => {
  const inside = (px, py) =>
    py >= 0 &&
    py <= 16 &&
    ((px - 11.5) / 11.5) ** 2 + ((py - 16) / 15) ** 2 <= 1
  if (!inside(x, y)) return null
  if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || y === 16)
    return '#2f4a22'
  if (
    (y === 4 && x >= 6 && x <= 9) ||
    (y === 5 && x >= 7 && x <= 8) ||
    (y === 6 && x === 6)
  )
    return '#fff'
  if (
    x >= 5 &&
    x <= 11 &&
    y >= 3 &&
    y <= 6 &&
    ((x - 8) / 3.6) ** 2 + ((y - 4.5) / 2) ** 2 <= 1
  )
    return '#b9dc92'
  for (const eye of [7, 14]) {
    if (x >= eye && x < eye + 3 && y >= 8 && y <= 11)
      return x <= eye + 1 && y >= 9 ? '#2f2218' : '#fff'
  }
  if ((y === 13 && x >= 10 && x <= 13) || (y === 12 && (x === 9 || x === 14)))
    return '#2f4a22'
  if (y >= 15) return '#4d7239'
  if (y >= 13 || (x >= 16 && y >= 9)) return '#5f8748'
  return '#7fa65a'
})
const HERO_ROWS = [
  '....OOOOOOOO....',
  '...ORRRRRRRRO...',
  '..ORRRRRRRRRRO..',
  '..ORRRRRRRRRRO..',
  '..ORrrrrrrrrRO..',
  '..OHHHHHHHHHHO..',
  '..OHhHHHHHHhHO..',
  '..OHHHHHHHHHHO..',
  '..OsSSSSSSSSsO..',
  '...OSSSSSSSSO...',
  '....OOSSSSOO....',
  '..OOBBBBBBBBOO..',
  '.OBBBBBBBBBBBBO.',
  '.OBBLBBBBBBLBBO.',
  '.OBBBGGGGGGBBBO.',
  '.OSSBGgggGBBSSO.',
  '.OsSOBGGGGBOSsO.',
  '..OOPPPPPPPPOO..',
  '...OPPPppPPPO...',
  '...OPPOOOOPPO...',
  '..OKKKO..OKKKO..',
  '..OOOOO..OOOOO..',
]
const HERO_COLORS = {
  O: '#2f2218',
  R: '#c8604a',
  r: '#96412f',
  H: '#5f4632',
  h: '#7a5a43',
  S: '#f2d8b0',
  s: '#d8b28a',
  B: '#4f83b8',
  L: '#86b0de',
  G: '#e0af3c',
  g: '#b98f2e',
  P: '#4a5878',
  p: '#36405a',
  K: '#2f2218',
}
const HERO = raster(16, 22, (x, y) => HERO_COLORS[HERO_ROWS[y][x]] ?? null)

const output = new URL('../src/features/landing/art/', import.meta.url)
mkdirSync(output, { recursive: true })

function save(name, width, height, rects, folder = output) {
  // One path per color preserves every pixel without thousands of DOM nodes.
  const colors = new Map()
  for (const { x, y, w, fill } of rects) {
    colors.set(fill, (colors.get(fill) ?? '') + `M${x} ${y}h${w}v1h-${w}z`)
  }
  const paths = [...colors]
    .map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`)
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">${paths}</svg>\n`
  writeFileSync(new URL(name + '.svg', folder), svg)
  console.log(
    `${name}: ${rects.length} rectangles -> 1 image (${colors.size} paths)`,
  )
}

save('battle-field', 90, 66, FIELD)
save('battle-platform-30', 30, 9, PLATFORMS[30])
save('battle-platform-36', 36, 9, PLATFORMS[36])
save('slime', 24, 18, SLIME, new URL('../public/dashboard/', import.meta.url))
save('battle-hero', 16, 22, HERO)
