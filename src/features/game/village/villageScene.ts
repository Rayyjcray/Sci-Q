import terrainUrl from './assets/terrain.png'
import buildingsUrl from './assets/buildings.png'
import natureUrl from './assets/nature.png'
import waterUrl from './assets/water-animation.png'
import {
  CLIFF_EDGES,
  CROSSINGS,
  FOREST,
  GARDENS,
  MAP_HEIGHT,
  MAP_WIDTH,
  ORCHARD,
  ROADS,
  SPRITES,
  STRUCTURES,
  UPPER_TERRACE,
  WATERWAYS,
  type Placement,
} from './villageLayout'

export const WATER_FRAMES = 6
export const WATER_FRAME_MS = 150
const TILE = 16
const WATER_TILE = 32

async function loadImage(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

function layer(width = MAP_WIDTH, height = MAP_HEIGHT) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('A 2D canvas is required to draw the village.')
  context.imageSmoothingEnabled = false
  return context
}

function stroke(
  context: CanvasRenderingContext2D,
  path: Path2D,
  color: string | CanvasPattern,
  width: number,
) {
  context.strokeStyle = color
  context.lineWidth = width
  context.stroke(path)
}

function noise(x: number, y: number) {
  return ((x * 374761393) ^ (y * 668265263)) >>> 0
}

function paintCliffs(context: CanvasRenderingContext2D) {
  const rockColors = ['#967951', '#9e8057', '#a78b60', '#886e4e']
  for (const [ledge, points] of CLIFF_EDGES.entries()) {
    const depth = ledge === 0 ? 14 : 10
    const rim = new Path2D()
    const [startX, startY] = points[0]
    rim.moveTo(startX, startY)
    for (let segment = 1; segment < points.length; segment++) {
      const [x1, y1] = points[segment - 1]
      const [x2, y2] = points[segment]
      rim.lineTo(x2, y2)
      const blocks = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 9)
      for (let block = 0; block < blocks; block++) {
        const left = block / blocks
        const right = (block + 1) / blocks
        const x = Math.round(x1 + (x2 - x1) * left)
        const y = Math.round(y1 + (y2 - y1) * left)
        const nextX = Math.round(x1 + (x2 - x1) * right)
        const nextY = Math.round(y1 + (y2 - y1) * right)
        const stone = new Path2D()
        stone.moveTo(x, y)
        stone.lineTo(nextX, nextY)
        stone.lineTo(nextX - 1, nextY + depth)
        stone.lineTo(x - 1, y + depth)
        stone.closePath()
        context.fillStyle =
          rockColors[noise(segment, block + ledge) % rockColors.length]
        context.fill(stone)
        stroke(context, stone, '#6f593f', 1)
        context.fillStyle = '#c2a17488'
        context.fillRect(Math.round((x + nextX) / 2), y + 4, 2, 2)
      }
    }
    stroke(context, rim, '#61754a', 3)
  }
}

function paintTerrain(
  context: CanvasRenderingContext2D,
  terrain: HTMLImageElement,
  waterways: readonly Path2D[],
) {
  for (let y = 0; y < MAP_HEIGHT; y += TILE) {
    for (let x = 0; x < MAP_WIDTH; x += TILE) {
      const seed = noise(x / TILE, y / TILE) % 23
      const variant = seed < 19 ? 16 : 32 + (seed - 19) * TILE
      context.drawImage(terrain, variant, 208, TILE, TILE, x, y, TILE, TILE)
    }
  }
  context.fillStyle = '#d1d78d33'
  context.fill(new Path2D(UPPER_TERRACE))

  context.lineCap = 'round'
  context.lineJoin = 'round'
  paintCliffs(context)

  const sample = layer(TILE, TILE)
  sample.drawImage(terrain, 96, 192, TILE, TILE, 0, 0, TILE, TILE)
  const dirt = context.createPattern(sample.canvas, 'repeat') ?? '#906d4e'
  const paths = ROADS.map((road) => new Path2D(road))
  for (const path of paths) stroke(context, path, '#68784b', 21)
  for (const path of paths) stroke(context, path, '#896c4d', 18)
  for (const path of paths) stroke(context, path, dirt, 15)

  context.fillStyle = '#a0977d'
  context.fillRect(304, 162, 48, 41)
  for (let y = 164; y < 202; y += 7) {
    for (let x = 306 + (y % 2) * 3; x < 350; x += 8) {
      context.fillStyle = noise(x, y) % 2 ? '#b2ad91' : '#bbb498'
      context.fillRect(x, y, Math.min(7, 350 - x), 6)
    }
  }

  for (const path of waterways) {
    stroke(context, path, '#647549', 13)
    stroke(context, path, '#ac8c62', 9)
    stroke(context, path, '#bdac82', 4)
  }
}

function deck(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  horizontal = false,
) {
  context.save()
  context.translate(x, y)
  if (horizontal) {
    context.translate(0, width)
    context.rotate(-Math.PI / 2)
  }

  context.fillStyle = '#1b3b4266'
  context.fillRect(3, 4, width, length)
  context.fillStyle = '#563d34'
  context.fillRect(0, 0, width, length)
  for (let i = 1; i < length - 2; i += 5) {
    context.fillStyle = i % 2 ? '#a46f49' : '#b27e50'
    context.fillRect(1, i, width - 2, 4)
    context.fillStyle = '#cb9962'
    context.fillRect(2, i, width - 4, 1)
    context.fillStyle = '#6e4a36'
    context.fillRect(3, i + 2, 1, 1)
    context.fillRect(width - 4, i + 2, 1, 1)
  }
  for (const post of [1, width - 5]) {
    context.fillStyle = '#775036'
    context.fillRect(post, 0, 3, length)
    context.fillStyle = '#c8996a'
    for (let i = 0; i < length; i += 16) context.fillRect(post, i, 4, 4)
  }
  context.restore()
}

function steps(context: CanvasRenderingContext2D, x: number, y: number) {
  context.fillStyle = '#706951'
  context.fillRect(x, y, 20, 26)
  for (let index = 0; index < 6; index++) {
    const step = y + 1 + index * 4
    context.fillStyle = '#aca187'
    context.fillRect(x + 2, step, 16, 3)
    context.fillStyle = '#c4b79a'
    context.fillRect(x + 2, step, 16, 1)
  }
}

function paintScenery(
  context: CanvasRenderingContext2D,
  nature: HTMLImageElement,
  buildings: HTMLImageElement,
  waterways: readonly Path2D[],
) {
  const sources = { nature, buildings }
  function sprite([id, x, y, scale = 1]: Placement, target = context) {
    const [sheet, sx, sy, sw, sh] = SPRITES[id]
    const width = Math.round(sw * scale)
    const height = Math.round(sh * scale)
    target.drawImage(
      sources[sheet],
      sx,
      sy,
      sw,
      sh,
      Math.round(x - width / 2),
      y - height,
      width,
      height,
    )
  }

  const paths = ROADS.map((road) => new Path2D(road))
  context.lineWidth = 23
  for (let index = 0; index < 260; index++) {
    const x = 5 + (noise(index, 67) % (MAP_WIDTH - 10))
    const y = 5 + (noise(91, index) % (MAP_HEIGHT - 10))
    if (waterways.some((path) => context.isPointInPath(path, x, y))) continue
    if (paths.some((path) => context.isPointInStroke(path, x, y))) continue
    const details = [
      'sprigs',
      'flowers',
      'leaves',
      'stoneScatter',
      'whiteFlowers',
    ] as const
    sprite([details[index % details.length], x, y, 0.58 + (index % 3) * 0.09])
  }

  // Crossings and planting beds sit under the height-sorted scenery.
  for (const { x, y, length, width, horizontal } of CROSSINGS)
    deck(context, x, y, length, width, horizontal)
  steps(context, 307, 111)
  steps(context, 394, 214)
  steps(context, 171, 113)
  for (const [x, y, width, height] of GARDENS) {
    context.fillStyle = '#566746'
    context.fillRect(x - 1, y - 1, width + 2, height + 2)
    context.fillStyle = '#795c41'
    context.fillRect(x, y, width, height)
    for (let row = y + 3; row < y + height - 2; row += 5) {
      context.fillStyle = '#95734c'
      context.fillRect(x + 2, row, width - 4, 1)
      for (let col = x + 5; col < x + width - 3; col += 7) {
        context.fillStyle = '#52613f'
        context.fillRect(col - 1, row + 1, 4, 2)
        context.fillStyle = ['#c1a564', '#b9ac72', '#899951'][
          noise(col, row) % 3
        ]
        context.fillRect(col, row - 1, 2, 3)
      }
    }
  }

  const objects: Placement[] = [...STRUCTURES]
  const trees = [
    'pine',
    'roundTree',
    'roundTree',
    'pine',
    'autumnRound',
    'roundTree',
  ] as const
  FOREST.forEach(([x, y, scale], index) => {
    objects.push([trees[noise(index, 2) % trees.length], x, y, scale ?? 1])
  })
  ORCHARD.forEach(([x, y]) => objects.push(['roundTree', x, y, 0.57]))
  for (let x = 57; x <= 146; x += 12) objects.push(['fence', x, 132, 0.86])
  for (let x = 58; x <= 122; x += 12) objects.push(['fence', x, 314, 0.86])
  for (let x = 257; x <= 297; x += 12) objects.push(['fence', x, 140, 0.85])
  for (let x = 598; x <= 640; x += 12) objects.push(['fence', x, 255, 0.86])
  const reeds = [
    [351, 310],
    [367, 297],
    [382, 293],
    [420, 287],
    [478, 271],
    [531, 265],
    [561, 273],
    [612, 266],
  ]
  reeds.forEach(([x, y]) => objects.push(['sprigs', x, y, 1.17]))
  objects.sort((a, b) => a[2] - b[2]).forEach((object) => sprite(object))

  // Fruit accents and lily pads connect the orchard and the water's edge to the palette.
  for (const [x, y] of ORCHARD) {
    context.fillStyle = '#d9ab69'
    context.fillRect(x - 6, y - 15, 2, 2)
    context.fillRect(x + 4, y - 19, 2, 2)
    context.fillStyle = '#bd8b59'
    context.fillRect(x + 2, y - 12, 2, 2)
  }
  for (const [x, y] of [
    [350, 332],
    [367, 313],
    [371, 322],
    [405, 304],
    [526, 294],
    [541, 283],
    [621, 292],
    [614, 305],
  ]) {
    context.fillStyle = '#315f57'
    context.fillRect(x - 4, y - 1, 9, 4)
    context.fillRect(x - 2, y - 3, 5, 7)
    context.fillStyle = '#79a270'
    context.fillRect(x - 3, y - 1, 7, 3)
    context.fillRect(x - 1, y - 2, 4, 1)
    context.fillStyle = '#cad6a2'
    context.fillRect(x, y - 1, 2, 1)
  }

  context.save()
  context.translate(499, 321)
  context.rotate(0.56)
  const boat = new Path2D('M0 -14L8 -7V7L4 12H-4L-8 7V-7Z')
  context.fillStyle = '#573e37'
  context.fill(boat)
  context.fillStyle = '#ac784e'
  context.fill(new Path2D('M0 -11L6 -6V6L3 10H-3L-6 6V-6Z'))
  context.fillStyle = '#ddac74'
  context.fillRect(-6, -4, 12, 2)
  context.fillRect(-6, 4, 12, 2)
  context.restore()

  const solidDepths: Partial<Record<keyof typeof SPRITES, number>> = {
    timberHouse: 24,
    yellowHouse: 24,
    peachHouse: 24,
    redHouse: 22,
    redShop: 20,
    blueShop: 20,
    greenShop: 20,
    fountain: 18,
    cave: 15,
    roundTree: 7,
    pine: 7,
    autumnRound: 7,
    pinkTree: 7,
  }
  const footprints = objects.flatMap(([id, x, y, scale = 1]) => {
    const depth = solidDepths[id]
    if (!depth) return []
    const halfWidth = depth <= 7 ? 6 * scale : SPRITES[id][3] * scale * 0.36
    return [
      {
        left: x - halfWidth,
        right: x + halfWidth,
        top: y - depth * scale,
        bottom: y,
      },
    ]
  })

  return {
    blocksFootstep: (x: number, y: number) =>
      footprints.some(
        ({ left, right, top, bottom }) =>
          x >= left && x <= right && y >= top && y <= bottom,
      ),
    maskCharacter(
      actor: CanvasRenderingContext2D,
      x: number,
      y: number,
      spriteSize: number,
      lift: number,
    ) {
      const top = y - spriteSize - lift
      actor.save()
      actor.globalCompositeOperation = 'destination-out'
      for (const object of objects) {
        const [id, objectX, baseline, scale = 1] = object
        const [, , , width, height] = SPRITES[id]
        if (
          baseline > y &&
          baseline - height * scale < top + spriteSize &&
          Math.abs(objectX - x) < (width * scale + spriteSize) / 2
        )
          sprite(object, actor)
      }
      actor.restore()
    },
  }
}

function paintWater(
  context: CanvasRenderingContext2D,
  atlas: HTMLImageElement,
  waterways: readonly Path2D[],
  frame: number,
) {
  for (const [index, path] of waterways.entries()) {
    context.save()
    context.clip(path)
    const row = WATERWAYS[index].current ? 2 : 0
    for (let y = 0; y < MAP_HEIGHT; y += WATER_TILE) {
      for (let x = 0; x < MAP_WIDTH; x += WATER_TILE) {
        const phase = (frame + (noise(x, y) % WATER_FRAMES)) % WATER_FRAMES
        context.drawImage(
          atlas,
          phase * WATER_TILE,
          row * WATER_TILE,
          WATER_TILE,
          WATER_TILE,
          x,
          y,
          WATER_TILE,
          WATER_TILE,
        )
      }
    }
    // Reveal a thin band of the shallow-water row inside the shoreline.
    const margin = layer(WATER_TILE, WATER_TILE)
    margin.drawImage(
      atlas,
      frame * WATER_TILE,
      WATER_TILE,
      WATER_TILE,
      WATER_TILE,
      0,
      0,
      WATER_TILE,
      WATER_TILE,
    )
    const shallow = context.createPattern(margin.canvas, 'repeat')
    if (shallow) stroke(context, path, shallow, row === 0 ? 12 : 7)
    stroke(context, path, '#c4ded296', 1.5)
    context.restore()
  }
}

export async function createVillageRenderer(canvas: HTMLCanvasElement) {
  const [terrain, nature, buildings, water] = await Promise.all([
    loadImage(terrainUrl),
    loadImage(natureUrl),
    loadImage(buildingsUrl),
    loadImage(waterUrl),
  ])
  const context = canvas.getContext('2d')
  if (!context) throw new Error('A 2D canvas is required to draw the village.')
  context.imageSmoothingEnabled = false
  const ground = layer()
  const scenery = layer()
  const waterways = WATERWAYS.map(({ outline }) => new Path2D(outline))
  paintTerrain(ground, terrain, waterways)
  const { blocksFootstep, maskCharacter } = paintScenery(
    scenery,
    nature,
    buildings,
    waterways,
  )
  const frames = Array.from({ length: WATER_FRAMES }, (_, index) => {
    const waterLayer = layer()
    paintWater(waterLayer, water, waterways, index)
    return waterLayer.canvas
  })

  return {
    draw(frame: number) {
      context.drawImage(ground.canvas, 0, 0)
      context.drawImage(frames[frame], 0, 0)
      context.drawImage(scenery.canvas, 0, 0)
    },
    canWalk(x: number, y: number) {
      if (blocksFootstep(x, y)) return false
      const crossing = CROSSINGS.some(
        ({ x: left, y: top, horizontal, length, width }) =>
          x >= left &&
          x < left + (horizontal ? length : width) &&
          y >= top &&
          y < top + (horizontal ? width : length),
      )
      return (
        crossing || !waterways.some((path) => context.isPointInPath(path, x, y))
      )
    },
    maskCharacter,
  }
}
