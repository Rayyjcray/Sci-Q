export const MAP_WIDTH = 640
export const MAP_HEIGHT = 368

export const CROSSINGS = [
  { x: 183, y: 44, length: 55, width: 18, horizontal: true },
  { x: 444, y: 267, length: 63, width: 25, horizontal: false },
] as const

export const WATERWAYS = [
  {
    current: true,
    outline:
      'M204 -12H231L228 12 235 30 231 43 218 57 203 66 192 81 188 103 193 115 178 126 167 111 170 88 173 76 182 63 199 52 212 38 211 26 204 13Z',
  },
  {
    current: true,
    outline:
      'M536 -12H548L548 37 560 59 557 80 567 104 563 130 571 148 567 170 572 191 569 217 557 237 555 256 530 278 520 267 541 248 543 231 555 215 557 193 552 173 557 150 550 131 555 104 545 82 548 61 536 41Z',
  },
  {
    current: false,
    outline:
      'M314 383V353L326 339 330 324 346 313 350 299 367 290 386 291 401 280 423 282 441 271 464 273 481 263 507 264 532 252 557 257 575 248 594 258 612 256 627 269 649 273V383Z',
  },
] as const

export const ROADS = [
  'M166 378L168 305 171 264 159 236 168 206 174 166 181 128',
  'M140 54L190 53 221 55Q245 84 289 89L355 89 417 83 494 79',
  'M317 90L319 130Q317 154 328 180',
  'M68 220L101 213 140 214 174 205 226 202 276 196 334 195 385 192 448 194 491 180',
  'M233 206L234 240 226 269 253 283 262 326',
  'M404 197L404 225 435 244 453 265 455 281',
  'M453 246L506 244 538 251',
  'M173 306L123 305 78 304 48 325',
]

export const UPPER_TERRACE =
  'M225 -8L516 -8 532 46 524 68 534 96 507 109 472 109 449 119 417 118 378 128 348 128 318 119 284 121 261 113 234 110 216 85 225 62Z'
export const CLIFF_EDGES = [
  [
    [222, 78],
    [235, 99],
    [260, 101],
    [285, 110],
    [318, 109],
    [350, 117],
    [377, 117],
    [414, 106],
    [448, 108],
    [472, 99],
    [506, 98],
    [530, 85],
    [532, 74],
    [524, 60],
  ],
  [
    [291, 219],
    [325, 221],
    [357, 218],
    [382, 223],
  ],
  [
    [429, 220],
    [462, 215],
    [498, 214],
    [518, 199],
    [530, 178],
  ],
] as const

type Crop = readonly [x: number, y: number, width: number, height: number]
type Texture = 'nature' | 'buildings'
type Sprite = readonly [Texture, ...Crop]

export const SPRITES = {
  pine: ['nature', 0, 16, 64, 48],
  roundTree: ['nature', 0, 64, 48, 48],
  autumnTree: ['nature', 0, 192, 64, 48],
  autumnRound: ['nature', 0, 240, 48, 48],
  pinkTree: ['nature', 64, 64, 48, 48],
  grayRocks: ['nature', 160, 176, 64, 48],
  smallRocks: ['nature', 160, 224, 48, 16],
  ochreRocks: ['nature', 160, 64, 64, 48],
  stump: ['nature', 304, 256, 32, 32],
  sprigs: ['nature', 48, 336, 16, 16],
  flowers: ['nature', 64, 336, 16, 16],
  whiteFlowers: ['nature', 96, 352, 16, 16],
  stoneScatter: ['nature', 0, 352, 16, 16],
  leaves: ['nature', 80, 352, 16, 16],
  yellowHouse: ['buildings', 320, 16, 64, 96],
  peachHouse: ['buildings', 384, 16, 64, 96],
  timberHouse: ['buildings', 512, 16, 64, 96],
  redShop: ['buildings', 192, 16, 64, 64],
  blueShop: ['buildings', 0, 80, 48, 64],
  greenShop: ['buildings', 48, 80, 64, 64],
  cottage: ['buildings', 160, 80, 48, 64],
  redHouse: ['buildings', 0, 16, 48, 64],
  cave: ['buildings', 448, 112, 48, 48],
  lodge: ['buildings', 624, 64, 48, 112],
  fountain: ['buildings', 592, 256, 32, 32],
  barrel: ['buildings', 464, 352, 16, 32],
  fence: ['buildings', 240, 256, 16, 16],
  crate: ['buildings', 208, 272, 32, 32],
  bench: ['buildings', 192, 432, 32, 16],
  canopy: ['buildings', 496, 208, 48, 48],
  plants: ['buildings', 16, 432, 48, 32],
} as const satisfies Record<string, Sprite>

// Object coordinates are their bottom center so they can be sorted by depth.
export type Placement = readonly [
  sprite: keyof typeof SPRITES,
  x: number,
  y: number,
  scale?: number,
]

export const STRUCTURES: readonly Placement[] = [
  ['timberHouse', 326, 84, 0.9],
  ['cave', 487, 73, 0.86],
  ['yellowHouse', 101, 207, 0.82],
  ['redShop', 245, 183, 1.1],
  ['blueShop', 474, 177, 1.04],
  ['fountain', 328, 187, 1.05],
  ['peachHouse', 249, 318, 0.9],
  ['redHouse', 90, 296, 1.13],
  ['greenShop', 373, 265],
  ['canopy', 505, 240, 0.85],
  ['lodge', 586, 310, 0.87],
  ['bench', 292, 177, 0.7],
  ['bench', 370, 187, 0.7],
  ['bench', 429, 96, 0.75],
  ['crate', 212, 183, 0.6],
  ['barrel', 273, 185, 0.64],
  ['barrel', 62, 293, 0.62],
  ['barrel', 407, 266, 0.6],
  ['crate', 585, 259, 0.62],
  ['roundTree', 405, 177, 1.64],
  ['pinkTree', 280, 113, 0.63],
  ['roundTree', 296, 280, 0.85],
  ['pine', 300, 344, 0.79],
  ['grayRocks', 525, 67, 0.55],
  ['ochreRocks', 472, 106, 0.43],
  ['smallRocks', 278, 142, 0.66],
  ['smallRocks', 217, 225, 0.83],
  ['stump', 508, 196, 0.72],
]

export const FOREST: readonly [x: number, y: number, scale?: number][] = [
  [-1, 44],
  [28, 36, 1.22],
  [67, 34],
  [102, 28],
  [137, 31],
  [178, 32, 0.9],
  [253, 28, 0.94],
  [283, 23],
  [370, 29],
  [402, 25],
  [445, 28],
  [479, 33],
  [517, 27, 0.85],
  [568, 26],
  [604, 29],
  [635, 42, 1.18],
  [611, 60],
  [573, 65, 0.85],
  [622, 94],
  [596, 106, 1.26],
  [641, 133],
  [607, 144, 0.96],
  [584, 159, 0.9],
  [627, 176, 1.2],
  [600, 195, 0.95],
  [639, 225],
  [612, 231, 0.91],
  [584, 212, 0.78],
  [-5, 88],
  [18, 105, 1.1],
  [10, 148],
  [43, 157, 0.83],
  [-5, 184, 1.12],
  [27, 206],
  [3, 240, 1.22],
  [33, 253, 0.89],
  [12, 285, 1.13],
  [1, 320, 1.02],
  [28, 342, 1.1],
  [60, 367, 1.23],
  [95, 372],
  [128, 357, 0.88],
  [35, 371],
  [207, 372],
  [276, 372],
]

export const ORCHARD = [
  [73, 65],
  [101, 65],
  [131, 67],
  [70, 89],
  [99, 90],
  [129, 92],
  [72, 113],
  [102, 117],
  [132, 115],
] as const

export const GARDENS = [
  [109, 242, 39, 29],
  [490, 163, 34, 23],
  [273, 288, 26, 27],
  [469, 218, 25, 20],
] as const
