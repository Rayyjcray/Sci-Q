const LEAVES = [
  [30, 0, 13, 0],
  [40, -4, 15, 1],
  [48, -8, 12, 0],
  [55, -2, 17, 1],
  [62, -10, 14, 0],
  [70, -6, 16, 1],
  [36, -12, 18, 0],
  [76, -3, 13, 1],
  [22, -9, 15, 0],
]
const GUSTS = [
  [18, 5, 0, 90],
  [34, 7, -3, 60],
  [52, 6, -5, 120],
  [66, 8, -1, 70],
  [78, 5, -4, 100],
  [26, 9, -6, 50],
]
const BIRDS = [
  [10, 19, -6, 4],
  [22, 24, -15, 3],
  [17, 28, -2, 3],
]
const LEAF = ['.HH.', 'HGGH', 'GGDG', '.GG.']
const PALETTES: Record<string, string>[] = [
  { H: '#d7f25a', G: '#8fcf3c', D: '#4f9f58' },
  { H: '#8fe0a0', G: '#3f9a78', D: '#245a78' },
]
const WINGS = [
  ['O.......O', 'OO.....OO', '.OO.O.OO.', '..OOOOO..', '....O....'],
  ['....O....', '..OOOOO..', '.OO.O.OO.', 'OO.....OO', 'O.......O'],
]

function Sprite({
  rows,
  palette,
  scale,
}: {
  rows: string[]
  palette: Record<string, string>
  scale: number
}) {
  return (
    <svg
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      width={rows[0].length * scale}
      height={rows.length * scale}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rows.flatMap((row, y) =>
        [...row].map((cell, x) =>
          palette[cell] ? (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1"
              height="1"
              fill={palette[cell]}
            />
          ) : null,
        ),
      )}
    </svg>
  )
}

export function AuthScenery() {
  return (
    <aside className="art" aria-label="Sci-Q pixel-art quest bridge landscape">
      <img src="/login/quest-bridge.png" alt="" />
      <div className="fxl" aria-hidden="true">
        {LEAVES.map(([left, delay, duration, palette], index) => (
          <i
            key={index}
            className="lf"
            style={{
              left: `${left}%`,
              top: `${8 + index * 3}%`,
              animationDuration: `${duration}s`,
              animationDelay: `${delay}s`,
            }}
          >
            <span style={{ animationDelay: `${-index}s` }}>
              <Sprite rows={LEAF} palette={PALETTES[palette]} scale={3} />
            </span>
          </i>
        ))}
        {GUSTS.map(([top, duration, delay, width], index) => (
          <i
            key={index}
            className="gu"
            style={{
              top: `${top}%`,
              width,
              animationDuration: `${duration}s`,
              animationDelay: `${delay}s`,
            }}
          />
        ))}
        {BIRDS.map(([top, duration, delay, scale], index) => (
          <span
            key={index}
            className="bd"
            style={{
              top: `${top}%`,
              animationDuration: `${duration}s`,
              animationDelay: `${delay}s`,
            }}
          >
            {WINGS.map((rows, wing) => (
              <Sprite
                key={wing}
                rows={rows}
                palette={{ O: '#17354d' }}
                scale={scale}
              />
            ))}
          </span>
        ))}
      </div>
    </aside>
  )
}
