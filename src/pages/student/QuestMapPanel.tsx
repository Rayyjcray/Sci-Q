import { Price } from './BackpackPanel'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Quest } from '../../features/game/backend'
import { ChapterControls } from '../../features/game/ChapterControls'
import { fmt, QUEST_TITLES } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import books from '../admin/art/books.svg'
import keyIcon from '../admin/art/key.svg'

const points = [
  [10, 78],
  [25, 62],
  [40, 79],
  [56, 64],
  [75, 77],
  [90, 48],
  [73, 23],
  [50, 21],
]

export function RouteMap({
  steps,
  active,
  boss,
}: {
  steps: Quest['status'][]
  active: number
  boss: boolean
}) {
  if (boss)
    return (
      <div className="lobby-route boss">
        <img alt="Crystal golem" src="/landing/golem.webp" />
      </div>
    )
  // Show a window around the next objective for longer teacher-created chapters.
  const start = Math.max(0, Math.min(active - 4, steps.length - points.length))
  const visible = steps.slice(start, start + points.length)
  const path = visible.map(
    (_, i) => points[Math.floor((i * points.length) / visible.length)],
  )
  return (
    <div className="lobby-route" role="group" aria-label="Quest route">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline
          points={path.map((point) => point.join(',')).join(' ')}
          stroke="#fff4cd"
          strokeWidth="1.4"
          strokeDasharray="2"
          fill="none"
        />
      </svg>
      {visible.map((status, i) => (
        <span
          key={start + i}
          className="lobby-step"
          data-status={status}
          style={{ left: path[i][0] + '%', top: path[i][1] + '%' }}
        >
          <span className="sr-only">
            Quest {start + i + 1}{' '}
            {status === 'done'
              ? 'cleared'
              : status === 'now'
                ? 'active'
                : 'locked'}
          </span>
          <span aria-hidden="true">
            {status === 'done' ? '✓' : start + i + 1}
          </span>
        </span>
      ))}
    </div>
  )
}

function statusText(quest: Quest) {
  if (!quest.supported) return 'Teacher activity'
  if (quest.status === 'lock') return 'Locked'
  if (quest.status === 'done') return 'Cleared'
  if (quest.attempts >= quest.maxAttempts) return 'No attempts left'
  return 'Play'
}

export function QuestMapPanel({ dismiss }: { dismiss: () => void }) {
  const { dashboard, profile, busy, play, openQuest } = useGame()
  const index =
    dashboard?.chapters.findIndex((c) => c.id === dashboard.chapterId) ?? 0
  const chapter = dashboard?.chapters[index]
  const quests: Quest[] =
    dashboard?.quests ??
    QUEST_TITLES.map((title, i) => {
      const boss = i === QUEST_TITLES.length - 1
      return {
        title,
        id: title,
        boss,
        xp: boss ? 25 : 7.5,
        supported: true,
        status: i < profile.done ? 'done' : i === profile.done ? 'now' : 'lock',
        attempts: profile.att[i + 1] ?? 0,
        maxAttempts: 3,
        questionCount: boss ? 5 : 3,
      }
    })
  const total = quests.length
  const next = quests.findIndex((q) => q.status === 'now')
  const objective = quests[next]
  const complete = total > 0 && total === profile.done
  const resume = play && !play.end
  const [review, setReview] = useState(false)
  function launch(i: number) {
    dismiss()
    openQuest(i + 1)
  }
  function canStart(q: Quest) {
    return (
      !busy &&
      !resume &&
      q.supported &&
      q.status !== 'lock' &&
      q.attempts < q.maxAttempts
    )
  }
  return (
    <>
      <div className="lobby-row">
        <img src={books} alt="" />
        <div>
          {index >= 0 && (
            <small>
              Chapter {String(index + 1).padStart(2, '0')} · {profile.done} of{' '}
              {total} quests
            </small>
          )}
          <h3>
            {dashboard ? (chapter?.title ?? 'Start your journey') : 'Matter'}
          </h3>
        </div>
      </div>
      {total > 0 && (
        <RouteMap
          steps={quests.map((q) => q.status)}
          active={next < 0 ? profile.done : next}
          boss={Boolean(objective?.boss)}
        />
      )}
      {resume ? (
        <>
          <div>
            <small>Quest in progress</small>
            <h3>{play.title ?? QUEST_TITLES[play.n - 1]}</h3>
          </div>
          <Link to="/play" className="lobby-button primary">
            Resume quest
          </Link>
        </>
      ) : objective ? (
        <>
          <div>
            <small>
              {objective.boss ? 'Boss quest' : 'Quest'} {next + 1} of {total}
            </small>
            <h3>{objective.title}</h3>
            <small>
              {objective.attempts} / {objective.maxAttempts} attempts used
            </small>
          </div>
          <div className="lobby-funds">
            <b>+{fmt(objective.xp)} XP</b>
            {dashboard?.bag && <Price currency="gold" amount={250} />}
            {dashboard?.bag && objective.boss && (
              <Price currency="gems" amount={30} />
            )}
          </div>
          <div className="lobby-row">
            <img src={keyIcon} alt="" />
            <p>
              {!objective.supported
                ? 'Ask your Quest Master about this activity.'
                : objective.attempts >= objective.maxAttempts
                  ? 'No attempts left. Ask your Quest Master for support.'
                  : objective.boss
                    ? 'Defeat the boss to complete the chapter.'
                    : next + 1 < total
                      ? 'Clear this quest to advance along the trail.'
                      : 'Clear this quest to finish the chapter.'}
            </p>
          </div>
          <button
            type="button"
            className="lobby-button primary"
            disabled={!canStart(objective)}
            onClick={() => launch(next)}
          >
            Continue quest
          </button>
        </>
      ) : complete ? (
        <h3>Chapter cleared!</h3>
      ) : (
        <p>
          {!chapter
            ? 'Join a chapter to unlock your quest map.'
            : total
              ? 'Check prerequisites with your Quest Master.'
              : 'Your Quest Master has not published quests in this chapter yet.'}
        </p>
      )}
      {total > 0 && (
        <>
          <button
            className="lobby-button"
            type="button"
            aria-expanded={review}
            onClick={() => setReview(!review)}
          >
            {review
              ? 'Hide quest list'
              : complete
                ? 'Review quests'
                : 'All quests'}
          </button>
          {review && (
            <div className="lobby-list">
              <strong>
                Chapter progress · {fmt(dashboard?.chapterXp ?? profile.exp)} /{' '}
                {fmt(chapter?.totalXp ?? 100)} XP
              </strong>
              {quests.map((q, i) => (
                <button
                  type="button"
                  className="lobby-row"
                  disabled={!canStart(q)}
                  key={q.id}
                  onClick={() => launch(i)}
                >
                  <span>{i + 1}</span>
                  <span>
                    <b>{q.title}</b>
                    <small>
                      {q.boss ? 'Boss · ' : ''}
                      {fmt(q.xp)} XP · {q.attempts}/{q.maxAttempts} attempts
                      used
                    </small>
                  </span>
                  <small>{statusText(q)}</small>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {dashboard && !chapter && <ChapterControls onSuccess={dismiss} />}
      <div className="lobby-links">
        <button type="button" onClick={dismiss}>
          Back to chapters
        </button>
        <Link replace to="/inventory">
          View inventory
        </Link>
      </div>
    </>
  )
}
