import {
  expToNext,
  fmt,
  levelOf,
  levelPct,
  QUEST_TITLES,
} from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { cx } from '../../lib/cx'
import { PixelIcon } from '../../components/pixel/sprites'
import { ProfilePicture } from '../../features/profile/ProfilePicture'
import { Meter } from '../../components/ui/Meter'
import { ChapterControls } from '../../features/game/ChapterControls'
import { Link } from 'react-router-dom'

export function QuestMapPage() {
  const { profile, glow, openQuest, dashboard, busy, play } = useGame()
  const next = profile.done + 1
  const left = 100 - Math.round(profile.exp)
  const level = levelOf(profile.exp)
  if (dashboard) {
    const chapter = dashboard.chapters.find(
      (item) => item.id === dashboard.chapterId,
    )
    return (
      <div className="grid2">
        <section className="gap">
          <h1>{chapter?.title ?? 'Your quests'}</h1>
          {play && !play.end && (
            <Link className="btn gold" to="/play">
              Resume {play.title}
            </Link>
          )}
          {dashboard.quests.length === 0 && (
            <p className="muted">
              {chapter
                ? 'Your Quest Master has not published quests in this chapter yet.'
                : 'Join a chapter to unlock your quest map.'}
            </p>
          )}
          <div className="trail">
            {dashboard.quests.map((quest, index) => (
              <button
                key={quest.id}
                type="button"
                className={cx('node', quest.status, quest.boss && 'boss')}
                disabled={busy || quest.status === 'lock' || !quest.supported}
                onClick={() => openQuest(index + 1)}
              >
                <span className="dot">
                  <PixelIcon
                    name={
                      quest.status === 'done'
                        ? 'check'
                        : quest.status === 'lock'
                          ? 'lock'
                          : quest.boss
                            ? 'skull'
                            : 'flask'
                    }
                    size={24}
                  />
                </span>
                <span className="grow">
                  <b>{quest.title}</b>
                  <span className="muted" style={{ display: 'block' }}>
                    {quest.boss ? 'Boss · ' : ''}
                    {fmt(quest.xp)} EXP · {quest.attempts}/{quest.maxAttempts}{' '}
                    attempts used
                  </span>
                </span>
                <span className="chip">
                  {!quest.supported
                    ? 'Teacher activity'
                    : quest.status === 'done'
                      ? 'Cleared'
                      : quest.status === 'lock'
                        ? 'Locked'
                        : 'Play'}
                </span>
              </button>
            ))}
          </div>
        </section>
        <aside className="gap">
          <section className="card gap">
            <h2>Chapter</h2>
            <ChapterControls />
          </section>
          <section className="card gap">
            <h2>Chapter progress</h2>
            <Meter
              value={
                chapter ? (dashboard.chapterXp / chapter.totalXp) * 100 : 0
              }
              tone="b"
            />
            <p>
              {fmt(dashboard.chapterXp)} of {fmt(chapter?.totalXp ?? 0)} EXP
            </p>
            <p className="muted">
              {profile.done} of {dashboard.quests.length} quests cleared
            </p>
          </section>
        </aside>
      </div>
    )
  }
  return (
    <div className="grid2">
      <section aria-labelledby="h">
        <h1 id="h" style={{ fontSize: '1.6rem', marginBottom: '.2rem' }}>
          Chapter 1: Matter
        </h1>
        <p className="muted" style={{ marginBottom: '.8rem' }}>
          {profile.done >= 11
            ? 'Chapter cleared. Great work.'
            : profile.done === 10
              ? 'The Boss is ready. Finish it to clear the chapter.'
              : `Quest ${next} is next. Clear quests in order to unlock the Boss.`}
        </p>
        <div className="trail">
          {QUEST_TITLES.map((title, index) => {
            const n = index + 1
            const status =
              n <= profile.done ? 'done' : n === next ? 'now' : 'lock'
            const boss = n === 11
            const label =
              status === 'done'
                ? 'cleared'
                : status === 'now'
                  ? 'ready'
                  : 'locked'
            return (
              <button
                key={title}
                type="button"
                style={{ animationDelay: `${index * 45}ms` }}
                className={cx(
                  'node',
                  status,
                  boss && 'boss',
                  n === glow && 'glow',
                )}
                onClick={() => openQuest(n)}
                aria-label={`${boss ? 'Boss' : `Quest ${n}`}: ${title}, ${label}`}
              >
                <span className="dot">
                  {status === 'done' ? (
                    <PixelIcon name="check" size={24} />
                  ) : status === 'lock' ? (
                    <PixelIcon name="lock" size={22} />
                  ) : boss ? (
                    <PixelIcon name="skull" size={26} />
                  ) : (
                    n
                  )}
                </span>
                <span className="grow">
                  <b>{title}</b>
                  <div className="muted">
                    {boss ? 'Boss · 25 EXP' : `Quest ${n} · 7.5 EXP`}
                  </div>
                </span>
                {status === 'now' && <span className="chip g">Play</span>}
                {status === 'done' && <span className="chip ok">Cleared</span>}
              </button>
            )
          })}
        </div>
      </section>
      <aside className="gap">
        <div className="card" style={{ textAlign: 'center' }}>
          <ProfilePicture size={84} />
          <h2 style={{ marginTop: '.5rem' }}>{profile.name}</h2>
          <div className="muted">
            Level {level} · {fmt(profile.exp)} EXP
          </div>
          <div style={{ marginTop: '.6rem' }}>
            <Meter value={levelPct(profile.exp)} />
          </div>
          <div className="muted" style={{ fontSize: '.8rem' }}>
            {fmt(expToNext(profile.exp))} EXP to Level {level + 1}
          </div>
        </div>
        <div className="card">
          <h2>Chapter progress</h2>
          <Meter value={profile.exp} tone="b" />
          <div className="muted" style={{ marginTop: '.4rem' }}>
            {fmt(profile.exp)} of 100 EXP · {left} left
          </div>
        </div>
      </aside>
    </div>
  )
}
