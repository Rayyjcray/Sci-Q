import { CharacterIdleSprite } from '../../features/game/characters/CharacterIdleSprite'
import type { Character } from '../../features/game/characters/character'
import { questNpcs, type QuestNpc } from '../../features/game/questNpcs'
import { ACCESSORIES } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { accessoryArt } from '../../features/landing/art/accessories'

const scenes = [
  ['matter', /matter|chemic|mixture|atom|element|density/i],
  ['motion', /motion|force|speed|gravity|mechanic/i],
  ['ecosystems', /ecosystem|life|plant|animal|cell|biolog/i],
  ['earth', /earth|volcan|climate|weather|rock|geolog/i],
  ['waves', /light|sound|wave|space|astronom/i],
] as const

// Teachers can name chapters freely. Give other subjects a scene by position.
function sceneFor(title: string, index: number) {
  return (scenes.find(([, topic]) => topic.test(title)) ??
    scenes[index % scenes.length])[0]
}

function Explorer({ character }: { character: Character }) {
  const { profile } = useGame()
  return (
    <span className="lobby-sprite">
      <CharacterIdleSprite
        character={character}
        className="lobby-character"
        label={`${character.label} character`}
      />
      {ACCESSORIES.map(({ key }) =>
        profile.eq[key] ? (
          <img
            key={key}
            data-item={key}
            className="lobby-overlay"
            alt=""
            src={accessoryArt[key]}
          />
        ) : null,
      )}
    </span>
  )
}

export function ChapterScene({
  title,
  index,
  character,
  boss = false,
  npc,
}: {
  title: string
  index: number
  character?: Character
  boss?: boolean
  npc?: QuestNpc | null
}) {
  return (
    <div
      className="lobby-scene"
      data-scene={boss ? 'boss' : sceneFor(title, index)}
      data-npc={npc}
    >
      {character && <Explorer character={character} />}
      {(boss || npc) && (
        <img
          className="quest-boss"
          src={questNpcs[npc ?? 'Golem']}
          alt={npc ?? 'Crystal golem'}
        />
      )}
    </div>
  )
}
