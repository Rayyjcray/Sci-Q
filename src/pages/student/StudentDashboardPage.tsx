import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppVersion } from '../../components/ui/AppVersion'
import type { LobbyPanel } from '../../features/game/lobbyRoutes'
import { ChapterControls } from '../../features/game/ChapterControls'
import { HeroPanel, Portrait } from './HeroPanel'
import { LeaderboardPanel } from './LeaderboardPanel'
import { ProfilePanel } from './ProfilePanel'
import { useHero } from './useHero'
import { expToNext, fmt, levelOf, levelPct } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { SkyClouds } from '../../features/landing/Sky'
import { QuestMapPanel } from './QuestMapPanel'
import { BackpackPanel } from './BackpackPanel'
import books from '../admin/art/books.svg'
import { ChapterCarousel } from './ChapterCarousel'
import { DashboardIcon } from './DashboardIcon'
import './StudentDashboardPage.css'
import './LobbyPanels.css'

const titles = {
  hero: 'Hero',
  leaderboard: 'Leaderboard',
  settings: 'Settings',
  profile: 'Profile settings',
  chapters: 'My chapters',
  inventory: 'Inventory',
  quests: 'Quests',
  shop: 'Village shop',
}
type Panel = keyof typeof titles
type Hero = ReturnType<typeof useHero>

export function DashboardSky() {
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

function PlayerBar({ hero, settings }: { hero: Hero; settings: () => void }) {
  const { profile, theme, toggleTheme, busy, dashboard } = useGame()
  const navigate = useNavigate()
  const name = profile.name || 'Explorer'
  const level = levelOf(profile.exp)
  const xp = fmt(expToNext(profile.exp)) + ' EXP to next level'
  return (
    <header className="lobby-hud">
      <button
        className="lobby-player"
        onClick={() => navigate('/hero')}
        title={xp}
        aria-label={`${name}, level ${level}, ${xp}. Hero details`}
      >
        <Portrait character={hero.character} />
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
        {(['gold', 'gems'] as const).map((currency) => (
          <button
            key={currency}
            type="button"
            className="lobby-balance"
            aria-label={
              (dashboard?.bag?.[currency].toLocaleString('en-US') ?? '—') +
              ' ' +
              currency +
              '. Open shop'
            }
            onClick={() => navigate('/shop')}
          >
            <DashboardIcon name={currency === 'gold' ? 'coin' : 'gem'} />{' '}
            {dashboard?.bag?.[currency].toLocaleString('en-US') ?? '—'}{' '}
            <span>+</span>
          </button>
        ))}
        <button
          className="lobby-tool"
          onClick={toggleTheme}
          disabled={busy}
          aria-label={theme === 'dark' ? 'Switch to day' : 'Switch to night'}
        >
          <DashboardIcon name={theme === 'dark' ? 'moon' : 'sun'} />
        </button>
        <button className="lobby-tool" onClick={settings} aria-label="Settings">
          <DashboardIcon name="gear" />
        </button>
      </div>
    </header>
  )
}

function DashboardPanel({
  panel,
  dismiss,
  hero,
}: {
  panel: Panel
  dismiss: () => void
  hero: Hero
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { profile, dashboard, busy, toggleMute, logout } = useGame()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    dialog?.scrollTo(0, 0)
    dialog?.querySelector('button')?.focus({ preventScroll: true })
  }, [])
  const close = () => ref.current?.close()
  return (
    <dialog
      className="lobby-panel"
      ref={ref}
      onClose={dismiss}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          close()
      }}
      aria-labelledby="panel-title"
    >
      <h2 id="panel-title">{titles[panel]}</h2>
      <button className="lobby-close" aria-label="Close" onClick={close}>
        <DashboardIcon name="cross" />
      </button>
      {panel === 'hero' && (
        <HeroPanel hero={hero} blade={Boolean(dashboard?.bag?.equipped)} />
      )}
      {(panel === 'inventory' || panel === 'shop') && (
        <BackpackPanel shop={panel === 'shop'} />
      )}
      {panel === 'leaderboard' && <LeaderboardPanel />}
      {panel === 'quests' && <QuestMapPanel dismiss={dismiss} />}
      {panel === 'profile' && <ProfilePanel character={hero.character} />}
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
            Profile settings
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

export function StudentDashboardPage({ panel }: { panel: LobbyPanel }) {
  const { dashboard, profile } = useGame()
  const player = dashboard?.userId ?? 'demo.' + profile.email
  return <Lobby key={player} panel={panel} />
}

function Lobby({ panel }: { panel: LobbyPanel }) {
  const [utility, setUtility] = useState<'chapters' | 'settings' | null>(null)
  const active = panel ?? utility
  const navigate = useNavigate()
  const hero = useHero()
  const showChapters = () => setUtility('chapters')
  function dismiss() {
    setUtility(null)
    if (panel) navigate('/dashboard', { replace: true })
  }
  return (
    <main id="main" className="student-lobby" aria-label="Game dashboard">
      <DashboardSky />
      <PlayerBar hero={hero} settings={() => setUtility('settings')} />
      <div className="lobby-stage">
        <div className="lobby-intro">
          <img alt="Sci-Q" src="/landing/crest.webp" />
          <h1>Choose a chapter</h1>
        </div>
        <ChapterCarousel
          showChapters={showChapters}
          character={hero.character}
        />
      </div>
      <nav className="lobby-nav" aria-label="Main">
        <button
          onClick={() => navigate('/hero')}
          aria-current={panel === 'hero' ? 'page' : undefined}
        >
          <DashboardIcon name="hero" />
          Hero
        </button>
        <Link
          to="/inventory"
          aria-current={panel === 'inventory' ? 'page' : undefined}
        >
          <DashboardIcon name="inventory" />
          Inventory
        </Link>
        <button
          aria-current={!panel ? 'page' : undefined}
          onClick={showChapters}
        >
          <DashboardIcon name="journey" />
          Journey
        </button>
        <Link
          to="/quests"
          aria-current={panel === 'quests' ? 'page' : undefined}
        >
          <img src={books} alt="" />
          Quests
        </Link>
        <Link to="/shop" aria-current={panel === 'shop' ? 'page' : undefined}>
          <DashboardIcon name="shop" />
          Shop
        </Link>
      </nav>
      {active && (
        <DashboardPanel
          key={active}
          panel={active}
          hero={hero}
          dismiss={dismiss}
        />
      )}
    </main>
  )
}
