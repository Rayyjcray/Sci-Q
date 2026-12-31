import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { PixelIcon } from '../../components/pixel/sprites'
import {
  POWERS,
  QUEST_TITLES,
  QUESTION_LABEL,
  type PowerName,
  type Question,
} from '../../features/game/content'
import type { PlayState } from '../../features/game/types'
import { useGame } from '../../features/game/useGame'
import { cx } from '../../lib/cx'
import { ItemIcon } from './BackpackPanel'
import { DashboardIcon } from './DashboardIcon'
import { DashboardSky } from './StudentDashboardPage'
import { QuestScene } from './QuestScene'
import './PlayPage.css'

function QuestTimer({ deadline }: { deadline: string }) {
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.ceil((Date.parse(deadline) - Date.now()) / 1000)),
  )
  useEffect(() => {
    const timer = window.setInterval(
      () =>
        setSeconds(
          Math.max(0, Math.ceil((Date.parse(deadline) - Date.now()) / 1000)),
        ),
      1000,
    )
    return () => window.clearInterval(timer)
  }, [deadline])
  return (
    <span className="quest-timer" role="timer" data-urgent={seconds <= 10}>
      {seconds > 0
        ? `Time left ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
        : 'Time is up'}
    </span>
  )
}

function QuestHeader({ play, boss }: { play: PlayState; boss: boolean }) {
  const { busy, requestLeave, toggleMute, profile, toggleTheme, theme } =
    useGame()
  return (
    <header className="quest-header">
      <button
        type="button"
        className="lobby-balance"
        disabled={busy}
        onClick={requestLeave}
      >
        <DashboardIcon name="arrow" /> Leave quest
      </button>
      <div className="quest-title">
        <span className="lobby-number">
          {boss ? 'Boss quest' : 'Quest'} {String(play.n).padStart(2, '0')}
        </span>
        <h2>{play.title ?? QUEST_TITLES[play.n - 1]}</h2>
      </div>
      <div className="quest-tools">
        <button
          type="button"
          className="lobby-balance"
          disabled={busy}
          onClick={toggleMute}
          aria-label="Sound effects"
          aria-pressed={!profile.mute}
          title={profile.mute ? 'Sound off' : 'Sound on'}
        >
          <DashboardIcon name="speaker" />
          <span>Sound {profile.mute ? 'off' : 'on'}</span>
        </button>
        <button
          type="button"
          className="lobby-tool"
          disabled={busy}
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to day' : 'Switch to night'}
        >
          <DashboardIcon name={theme === 'dark' ? 'moon' : 'sun'} />
        </button>
      </div>
    </header>
  )
}

function ShortAnswer({
  play,
  question,
}: {
  play: PlayState
  question: Extract<Question, { t: 'sa' }>
}) {
  const { answer, busy } = useGame()
  const [text, setText] = useState('')
  const answered = play.ans !== null
  return (
    <form
      className="quest-short"
      onSubmit={(event) => {
        event.preventDefault()
        answer(text)
      }}
    >
      <label htmlFor="sa">Your answer</label>
      <div>
        <input
          id="sa"
          className="in"
          autoComplete="off"
          disabled={answered || busy}
          value={answered ? String(play.ans) : text}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          className="lobby-button primary"
          type="submit"
          disabled={answered || busy}
        >
          Check
        </button>
      </div>
      {play.hint && !answered && (
        <strong role="status">
          Starts with "{(play.hintLetter ?? question.a[0] ?? '').toUpperCase()}"
        </strong>
      )}
    </form>
  )
}

function AnswerChoices({
  play,
  question,
}: {
  play: PlayState
  question: Question
}) {
  const { answer, busy } = useGame()
  if (question.t === 'sa')
    return <ShortAnswer play={play} question={question} />
  const answered = play.ans !== null
  const wrongIndexes = play.sessionId
    ? (play.hiddenOptions ?? [])
    : question.o
        .map((_, index) => index)
        .filter((index) => index !== question.a)
        .slice(0, 2)

  return (
    <div
      className={cx(
        'quest-options',
        question.o.length === 4 &&
          question.o.every((o) => o.length <= 14) &&
          'compact',
      )}
    >
      {question.o.map((option, index) => {
        const hidden =
          play.hint &&
          !answered &&
          question.o.length > 2 &&
          wrongIndexes.includes(index)
        const right = answered && index === question.a
        const wrong = answered && index === play.ans && !play.ok
        return (
          <button
            key={index}
            className={cx(
              'lobby-answer',
              right && 'right',
              wrong && 'wrong',
              hidden && 'gone',
            )}
            type="button"
            data-answer-key={index + 1}
            disabled={answered || hidden || busy}
            onClick={() => answer(index)}
          >
            <kbd>{index + 1}</kbd>
            <span>{option}</span>
            {(right || wrong) && (
              <span>
                <span className="sr-only">
                  {right ? 'Correct answer' : 'Your incorrect answer'}
                </span>
                {right ? (
                  <PixelIcon name="check" />
                ) : (
                  <DashboardIcon name="cross" />
                )}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function AnswerFeedback({
  play,
  question,
}: {
  play: PlayState
  question: Question
}) {
  const { busy, pickPower, nextQuestion, fx } = useGame()
  const feedback = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (busy || play.end) return
    const area = feedback.current
    area?.querySelector('button')?.focus({ preventScroll: true })
    area?.scrollIntoView({ block: 'nearest' })
  }, [busy, play.pick, play.end])
  return (
    <div ref={feedback} className="quest-response">
      <div
        className={cx('quest-feedback', play.ok ? 'ok' : 'bad')}
        role="status"
      >
        <b>{play.ok ? 'Correct!' : 'Not quite.'}</b>{' '}
        {!play.ok && question.t === 'sa' ? `The answer is ${question.a}. ` : ''}
        {question.f}
      </div>
      {play.pick ? (
        <section className="quest-powers">
          <h3>Choose a Power-Up</h3>
          <small>Two correct in a row. Pick one to save for later.</small>
          {(Object.keys(POWERS) as PowerName[]).map((key) => (
            <button
              key={key}
              className="lobby-picker"
              type="button"
              aria-label={POWERS[key][0]}
              aria-describedby={'power-' + key}
              disabled={busy}
              onClick={() => pickPower(key)}
            >
              <PixelIcon
                name={
                  key === 'heal' ? 'heart' : key === 'hint' ? 'star' : 'shield'
                }
              />
              {POWERS[key][0]}
              <small id={'power-' + key}>{POWERS[key][1]}</small>
            </button>
          ))}
        </section>
      ) : (
        <button
          className="lobby-button primary"
          type="button"
          disabled={busy}
          onClick={() => {
            fx('tap')
            nextQuestion()
          }}
        >
          {play.h <= 0 || play.i + 1 >= play.qs.length
            ? 'See results'
            : 'Next question'}
          <kbd>Enter</kbd>
        </button>
      )}
    </div>
  )
}

export function PlayPage() {
  const { play, consumeItem, dashboard, busy, backendLoading } = useGame()
  const location = useLocation()
  const pending = Boolean(
    (location.state as { started?: boolean } | null)?.started,
  )
  const scroll = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    scroll.current?.scrollTo(0, 0)
  }, [play?.i])

  if (!play && pending && backendLoading)
    return (
      <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">
        Loading quest...
      </main>
    )
  if (!play) return <Navigate to="/quests" replace />

  const question = play.qs[play.i]
  const boss = play.boss ?? play.n === 11
  const bag = dashboard?.bag
  const canHint =
    !play.hint &&
    (question.t === 'sa' || (question.t === 'mc' && question.o.length > 2))
  return (
    <main id="main" className="student-lobby lobby-playing">
      <DashboardSky />
      <div className="quest-scroll" ref={scroll}>
        <div className="quest-page">
          <QuestHeader play={play} boss={boss} />
          <section className="lobby-panel lobby-quiz">
            <QuestScene play={play} boss={boss} canHint={canHint} />
            <div className="quest-question">
              <div className="quest-meta">
                <strong>
                  Question {play.i + 1} of {play.qs.length}
                </strong>
                <span>{QUESTION_LABEL[question.t]}</span>
                {play.deadline && (
                  <QuestTimer key={play.sessionId} deadline={play.deadline} />
                )}
              </div>
              <h1 aria-live="polite">{question.q}</h1>
              <AnswerChoices key={play.i} play={play} question={question} />
              {play.ans !== null ? (
                <AnswerFeedback play={play} question={question} />
              ) : (
                bag && (
                  <div className="lobby-choices quest-items">
                    <button
                      type="button"
                      className="lobby-button"
                      disabled={
                        busy || play.h >= (play.maxHearts ?? 3) || !bag.potion
                      }
                      onClick={() => consumeItem('potion')}
                    >
                      <ItemIcon id="potion" /> Heal ({bag.potion})
                    </button>
                    <button
                      type="button"
                      className="lobby-button"
                      disabled={busy || !canHint || !bag.leaf}
                      onClick={() => consumeItem('leaf')}
                    >
                      <ItemIcon id="leaf" /> Clue ({bag.leaf})
                    </button>
                  </div>
                )
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
