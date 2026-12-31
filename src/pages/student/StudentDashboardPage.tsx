import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppVersion } from '../../components/ui/AppVersion'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { ChapterControls } from '../../features/game/ChapterControls'
import { getCharacter } from '../../features/game/characters/character'
import { expToNext, fmt, levelOf, levelPct } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { SkyClouds } from '../../features/landing/Sky'
import { ProfilePicture } from '../../features/profile/ProfilePicture'
import books from '../admin/art/books.svg'
import { ChapterCarousel } from './ChapterCarousel'
import { DashboardIcon } from './DashboardIcon'
import './StudentDashboardPage.css'

const titles = { hero: 'Hero', settings: 'Settings', chapters: 'My chapters' }
type Panel = keyof typeof titles

function DashboardSky() {
  return (
    <div className="lobby-sky" aria-hidden="true">
      <div className="lobby-stars">
        {Array.from({ length: 70 }, (_, i) => (
          <i
            key={i}
            style={{
              top: ((i * 17.583 + 1) % 68) + '%',
              left: ((i * 37.787 + 2) % 100) + '%',
              animationDelay: -(i % 7) * 0.93 + 's',
            }}
          />
        ))}
      </div>
      <SkyClouds />
      <div className="lobby-trees" />
      <div className="lobby-leaves">
        {[0.6, 1.1, 5.5, 8, 12.6, 13.2, 14.8, 15.5].map((delay, i) => (
          <i
            key={delay}
            style={{
              top: (i % 3) * 17,
              animationDelay: -delay + 's',
              scale: 0.78 + (i % 4) * 0.1,
            }}
          />
        ))}
      </div>
    </div>
  )
}

function PlayerBar({ open }: { open: (panel: Panel) => void }) {
  const { profile, theme, toggleTheme, busy } = useGame()
  const { session } = useAuth()
  const character = getCharacter(session?.user.user_metadata.character)
  const name = profile.name || 'Explorer'
  const level = levelOf(profile.exp)
  const xp = fmt(expToNext(profile.exp)) + ' EXP to next level'
  return (
    <header className="lobby-hud">
      <button
        className="lobby-player"
        onClick={() => open('hero')}
        title={xp}
        aria-label={`${name}, level ${level}, ${xp}. Hero details`}
      >
        <span className="lobby-portrait">
          <ProfilePicture
            size={82}
            fallback={
              <img
                alt=""
                className={
                  character?.id === 'girl' ? 'girl-portrait' : 'boy-portrait'
                }
                src={
                  character?.id === 'girl'
                    ? character.idleFrames[0]
                    : '/landing/student.webp'
                }
              />
            }
          />
        </span>
        <span className="lobby-info">
          <span className="lobby-byline">
            <strong>{name}</strong>
            <b>Lv. {level}</b>
          </span>
          <span className="lobby-xp">
            <i style={{ width: levelPct(profile.exp) + '%' }} />
          </span>
        </span>
      </button>
      <div className="lobby-wallet">
        <button
          className="lobby-balance"
          title="Coins are coming soon"
          disabled
          aria-label="Buy coins (coming soon)"
        >
          <DashboardIcon name="coin" /> — <span>+</span>
        </button>
        <button
          className="lobby-balance"
          title="Bunnies are coming soon"
          disabled
          aria-label="Buy Bunnies (coming soon)"
        >
          <DashboardIcon name="gem" /> — <span>+</span>
        </button>
        <button
          className="lobby-tool"
          onClick={toggleTheme}
          disabled={busy}
          aria-label={theme === 'dark' ? 'Switch to day' : 'Switch to night'}
        >
          <DashboardIcon name={theme === 'dark' ? 'moon' : 'sun'} />
        </button>
        <button
          className="lobby-tool"
          onClick={() => open('settings')}
          aria-label="Settings"
        >
          <DashboardIcon name="gear" />
        </button>
      </div>
    </header>
  )
}

function DashboardPanel({
  panel,
  dismiss,
}: {
  panel: Panel
  dismiss: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { profile, dashboard, busy, toggleMute, logout } = useGame()
  const rank = dashboard?.leaderboard.find((row) => row.you)?.rank
  const unlocked =
    dashboard?.inventory.filter((item) => item.owned).length ??
    Math.min(3, levelOf(profile.exp))
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const close = () => ref.current?.close()
  return (
    <dialog
      className="lobby-panel"
      ref={ref}
      onClose={dismiss}
      aria-labelledby="panel-title"
    >
      <h2 id="panel-title">{titles[panel]}</h2>
      <button className="lobby-close" aria-label="Close" onClick={close}>
        <DashboardIcon name="cross" />
      </button>
      {panel === 'chapters' && (
        <>
          {dashboard && (
            <p>
              Enter the enrollment code from your Quest Master to join a
              chapter.
            </p>
          )}
          <ChapterControls onSuccess={close} />
        </>
      )}
      {panel === 'hero' && (
        <>
          <strong>
            {profile.name || 'Explorer'} · Level {levelOf(profile.exp)}
          </strong>
          <p>{fmt(expToNext(profile.exp))} EXP to next level</p>
          <Link className="lobby-button" to="/leaderboard">
            Chapter rank {rank ? '#' + rank : '—'}
          </Link>
          <Link className="lobby-button" to="/inventory">
            {unlocked} of {dashboard?.inventory.length ?? 3} accessories
            unlocked
          </Link>
          <Link className="lobby-button" to="/settings">
            Profile picture settings
          </Link>
        </>
      )}
      {panel === 'settings' && (
        <>
          <button
            className="lobby-button"
            onClick={toggleMute}
            aria-pressed={profile.mute}
            aria-label="Mute sound"
            disabled={busy}
          >
            Sound {profile.mute ? 'off' : 'on'}
          </button>
          <Link className="lobby-button" to="/settings">
            Profile and settings
          </Link>
          <button
            className="lobby-button"
            disabled={busy}
            onClick={() => void logout()}
          >
            Log out
          </button>
          <AppVersion placement="dashboard" />
        </>
      )}
    </dialog>
  )
}

export function StudentDashboardPage() {
  const [panel, setPanel] = useState<Panel | null>(null)
  const showChapters = () => setPanel('chapters')
  return (
    <div className="student-lobby" aria-label="Game dashboard">
      <DashboardSky />
      <PlayerBar open={setPanel} />
      <div className="lobby-stage">
        <div className="lobby-intro">
          <img alt="Sci-Q" src="/landing/crest.webp" />
          <h1>Choose a chapter</h1>
        </div>
        <ChapterCarousel showChapters={showChapters} />
      </div>
      <nav className="lobby-nav" aria-label="Main">
        <button onClick={() => setPanel('hero')}>
          <DashboardIcon name="hero" />
          Hero
        </button>
        <Link to="/inventory">
          <DashboardIcon name="inventory" />
          Inventory
        </Link>
        <button aria-current="page" onClick={showChapters}>
          <DashboardIcon name="journey" />
          Journey
        </button>
        <Link to="/quests">
          <img src={books} alt="" />
          Quests
        </Link>
        <Link to="/leaderboard" aria-label="Ranks – Leaderboard">
          <DashboardIcon name="ranks" />
          Ranks
        </Link>
      </nav>
      {panel && <DashboardPanel panel={panel} dismiss={() => setPanel(null)} />}
    </div>
  )
}
