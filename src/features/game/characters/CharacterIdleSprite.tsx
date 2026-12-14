import type { Character } from './character'
import './CharacterIdleSprite.css'

export function CharacterIdleSprite({
  character,
  className,
  label,
}: {
  character: Character
  className: string
  label?: string
}) {
  return (
    <span
      className={`character-idle-sprite ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={!label}
    >
      {character.idleFrames.map((src) => (
        <img
          key={src}
          src={src}
          width={64}
          height={64}
          alt=""
          draggable={false}
        />
      ))}
    </span>
  )
}
