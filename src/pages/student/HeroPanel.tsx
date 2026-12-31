import type { useHero } from './useHero'
import { Link } from 'react-router-dom'
import {
  CHARACTERS,
  type Character,
} from '../../features/game/characters/character'
import { CharacterIdleSprite } from '../../features/game/characters/CharacterIdleSprite'
import {
  expToNext,
  fmt,
  levelOf,
  QUEST_TITLES,
} from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { ProfilePicture } from '../../features/profile/ProfilePicture'
import { DashboardIcon } from './DashboardIcon'

export function Portrait({ character }: { character: Character }) {
  const girl = character.id === 'girl'
  return (
    <span className="lobby-portrait">
      <ProfilePicture
        size={82}
        fallback={
          <img
            alt=""
            className={girl ? 'girl-portrait' : 'boy-portrait'}
            src={girl ? character.idleFrames[0] : '/landing/student.webp'}
          />
        }
      />
    </span>
  )
}

export function HeroPanel({
  hero,
  blade,
}: {
  hero: ReturnType<typeof useHero>
  blade: boolean
}) {
  const { profile, dashboard, setBoardTab } = useGame()
  const level = levelOf(profile.exp)
  const rank = dashboard?.leaderboard.find((row) => row.you)?.rank
  const total = dashboard?.quests.length ?? QUEST_TITLES.length
  return (
    <>
      <div className="lobby-row">
        <Portrait character={hero.character} />
        <div>
          <h3>{profile.name || 'Explorer'}</h3>
          <p>
            Level {level} · {fmt(profile.exp)} total XP
          </p>
        </div>
      </div>
      <div className="lobby-line">
        <span>Experience</span>
        <strong>{fmt(20 - expToNext(profile.exp))} / 20 XP</strong>
      </div>
      <div className="lobby-line">
        <span>Attack</span>
        <strong>{level * 4 + (blade ? 12 : 0)}</strong>
      </div>
      <div className="lobby-line">
        <span>Weapon</span>
        <strong>{blade ? 'Azure blade' : 'Iron sword'}</strong>
      </div>
      <div className="lobby-line">
        <span>Quests cleared</span>
        <strong>
          {profile.done} / {total}
        </strong>
      </div>
      <strong>Choose your character</strong>
      <div className="lobby-choices" aria-busy={hero.saving}>
        {[...CHARACTERS].reverse().map((character) => (
          <button
            key={character.id}
            className="lobby-picker"
            type="button"
            aria-pressed={hero.character.id === character.id}
            disabled={hero.saving}
            onClick={() => void hero.choose(character)}
          >
            <CharacterIdleSprite
              className="lobby-choice-sprite"
              character={character}
            />
            {character.label}
          </button>
        ))}
      </div>
      {hero.error && <p role="alert">{hero.error}</p>}
      <Link className="lobby-button" replace to="/inventory">
        View inventory
      </Link>
      <Link
        className="lobby-button lobby-rank-link"
        to="/leaderboard"
        onClick={() => setBoardTab('c')}
      >
        <DashboardIcon name="ranks" /> Leaderboard
        <small>Chapter rank {rank ? '#' + rank : '—'}</small>
      </Link>
      <div className="lobby-links">
        <Link to="/settings">Profile picture settings</Link>
      </div>
    </>
  )
}
