import { useState } from 'react'
import type { CSSProperties } from 'react'
import './IdleCharacter.css'

const FRAMES = Array.from(
  { length: 16 },
  (_, index) =>
    `/character/sample/Layer%201_sprite_${String(index + 1).padStart(2, '0')}.png`,
)

export function IdleCharacter({ label }: { label: string }) {
  const [loaded, setLoaded] = useState(0)

  return (
    <div
      className={`idle-character${loaded === FRAMES.length ? ' ready' : ''}`}
      role="img"
      aria-label={label}
    >
      {FRAMES.map((src, index) => (
        <img
          key={src}
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          onLoad={() => setLoaded((count) => count + 1)}
          style={{ '--frame-delay': `${index * 0.1}s` } as CSSProperties}
        />
      ))}
    </div>
  )
}
