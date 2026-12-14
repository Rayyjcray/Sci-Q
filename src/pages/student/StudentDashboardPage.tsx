import { Link } from 'react-router-dom'
import { PixelIcon } from '../../components/pixel/sprites'
import { ProfilePicture } from '../../features/profile/ProfilePicture'
import { Meter } from '../../components/ui/Meter'
import { AppVersion } from '../../components/ui/AppVersion'
import { ChapterControls } from '../../features/game/ChapterControls'
import { ArmoryBackground } from '../../features/game/ArmoryBackground'
import { IdleCharacter } from '../../features/game/IdleCharacter'
import { CharacterIdleSprite } from '../../features/game/characters/CharacterIdleSprite'
import { getCharacter } from '../../features/game/characters/character'
import { useAuth } from '../../features/auth/hooks/useAuth'
import {
  expToNext,
  fmt,
  levelOf,
  levelPct,
  QUEST_TITLES,
} from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { isSupabaseConfigured } from '../../lib/env'
import './StudentDashboardPage.css'

export function StudentDashboardPage() {
  const { session } = useAuth()
  const character = getCharacter(session?.user.user_metadata.character)
  const { profile, dashboard, play, openQuest, busy, toggleMute, logout } =
    useGame()
  const online = isSupabaseConfigured()
  const chapter = dashboard?.chapters.find(
    (item) => item.id === dashboard.chapterId,
  )
  const total = dashboard?.quests.length ?? (online ? 0 : QUEST_TITLES.length)
  const completed =
    dashboard?.quests.filter((q) => q.status === 'done').length ?? profile.done
  const nextIndex = dashboard
    ? dashboard.quests.findIndex(
        (q) => q.status === 'now' && q.supported && q.attempts < q.maxAttempts,
      )
    : profile.done
  const next = dashboard?.quests[nextIndex]
  const nextTitle =
    next?.title ?? (!online ? QUEST_TITLES[nextIndex] : undefined)
  const rank = dashboard?.leaderboard.find((row) => row.you)?.rank
  const unlocked =
    dashboard?.inventory.filter((item) => item.owned).length ??
    Math.min(3, levelOf(profile.exp))
  const resume = play && !play.end

  return (
    <div className="student-lobby" aria-label="Game dashboard">
      <ArmoryBackground />
      <div className="lobby-hud">
        <div className="lobby-profile">
          <Link to="/settings" aria-label="Profile picture settings">
            <ProfilePicture size={60} />
          </Link>
          <div className="grow">
            <h1>{profile.name || 'Explorer'}</h1>
            <span className="lobby-level">LV {levelOf(profile.exp)}</span>
            <Meter value={levelPct(profile.exp)} />
            <small>{fmt(expToNext(profile.exp))} EXP to next level</small>
          </div>
        </div>
        <div className="lobby-stats">
          <div className="lobby-currency" title="Coins are coming soon">
            <span aria-hidden="true">◉</span> COINS <b>—</b>
            <button type="button" disabled aria-label="Buy coins (coming soon)">
              +
            </button>
          </div>
          <div className="lobby-currency" title="Bunnies are coming soon">
            <span aria-hidden="true">◆</span> BUNNIES <b>—</b>
            <button
              type="button"
              disabled
              aria-label="Buy Bunnies (coming soon)"
            >
              +
            </button>
          </div>
          <Link to="/leaderboard" className="lobby-rank">
            <PixelIcon name="podium" size={26} />
            <span>
              Chapter rank <b>{rank ? `#${rank}` : '—'}</b>
            </span>
          </Link>
          <div className="lobby-actions">
            <button
              type="button"
              onClick={toggleMute}
              aria-label="Mute sound"
              aria-pressed={profile.mute}
              title={profile.mute ? 'Turn sound on' : 'Mute sound'}
            >
              {profile.mute ? '♪̸' : '♪'}
            </button>
            <Link to="/settings" aria-label="Settings" title="Settings">
              ⚙
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Log out"
              title="Log out"
            >
              ⇥
            </button>
          </div>
        </div>
      </div>

      <div className="lobby-stage">
        <section
          className="lobby-panel lobby-chapter"
          aria-labelledby="lobby-chapter-title"
        >
          <span className="lobby-eyebrow lobby-ribbon">CHAPTER</span>
          <h2 id="lobby-chapter-title">
            {chapter?.title ??
              (online ? 'Join your chapter' : 'Chapter 1: Matter')}
          </h2>
          <ChapterControls />
          <div className="lobby-progress">
            <PixelIcon name="check" size={20} />
            <span>
              {completed} of {total} quests cleared
            </span>
          </div>
          <Meter value={total ? (completed / total) * 100 : 0} />
        </section>

        <section className="lobby-avatar" aria-label="Your character">
          {character ? (
            <CharacterIdleSprite
              character={character}
              className="lobby-character-sprite"
              label={`${character.label} character`}
            />
          ) : (
            <IdleCharacter label={`${profile.name || 'Your'} character`} />
          )}
        </section>

        <nav className="lobby-shortcuts" aria-label="Game features">
          <Link className="lobby-panel" to="/quests">
            <PixelIcon name="flask" size={28} />
            <div>
              <h2>Quests</h2>
              <p>
                {chapter?.title ?? 'Your quest map'} · {completed}/{total}
              </p>
            </div>
            <span aria-hidden="true">›</span>
          </Link>
          <Link className="lobby-panel" to="/leaderboard">
            <PixelIcon name="podium" size={28} />
            <div>
              <h2>Leaderboard</h2>
              <p>
                {rank
                  ? `Rank #${rank} this chapter`
                  : 'Play a chapter to build your rank'}
              </p>
            </div>
            <span aria-hidden="true">›</span>
          </Link>
          <Link className="lobby-panel" to="/inventory">
            <PixelIcon name="star" size={28} />
            <div>
              <h2>Avatar & inventory</h2>
              <p>
                {unlocked} of {dashboard?.inventory.length ?? 3} accessories
                unlocked
              </p>
            </div>
            <span aria-hidden="true">›</span>
          </Link>
        </nav>
      </div>

      <div className="lobby-bottom">
        <div className="lobby-next">
          <span className="lobby-eyebrow">
            {resume ? 'QUEST IN PROGRESS' : 'NEXT QUEST'}
          </span>
          <h2>
            {resume
              ? (play.title ?? QUEST_TITLES[play.n - 1])
              : (nextTitle ??
                (total && completed === total
                  ? 'Chapter cleared!'
                  : 'Your next adventure awaits'))}
          </h2>
          {!resume && !nextTitle && (
            <p>
              {total
                ? 'Check the quest map or ask your Quest Master for support.'
                : 'Enter an enrollment code to begin.'}
            </p>
          )}
        </div>
        <AppVersion placement="dashboard" />
      </div>
      <footer className="lobby-footer">
        <nav className="lobby-nav" aria-label="Main">
          <Link to="/dashboard" aria-current="page">
            <span aria-hidden="true">⌂</span> Home
          </Link>
          <Link to="/quests">
            <span aria-hidden="true">▤</span> Quests
          </Link>
          <Link to="/inventory">
            <span aria-hidden="true">♙</span> Inventory
          </Link>
          <Link to="/settings">
            <span aria-hidden="true">⚙</span> Settings
          </Link>
        </nav>
        {resume ? (
          <Link className="lobby-play btn gold" to="/play">
            Resume quest <span aria-hidden="true">▶</span>
          </Link>
        ) : (
          <button
            className="lobby-play btn gold"
            type="button"
            disabled={busy || !nextTitle}
            onClick={() => openQuest(nextIndex + 1)}
          >
            Play <span aria-hidden="true">▶</span>
          </button>
        )}
      </footer>
    </div>
  )
}
