import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Hearts } from '../../components/pixel/sprites'
import { SoundButton } from '../../components/ui/ThemeControls'
import {
  POWERS,
  QUEST_TITLES,
  QUESTION_LABEL,
  type PowerName,
  type Question,
} from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { cx } from '../../lib/cx'
import { ItemIcon } from './BackpackPanel'
import { DashboardSky } from './StudentDashboardPage'
import { RouteMap } from './QuestMapPanel'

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
    <span className="chip" role="timer">
      {seconds > 0
        ? `Time left ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
        : 'Time is up'}
    </span>
  )
}

function ShortAnswer({
  question,
  answered,
  saved,
  hint,
  onAnswer,
  hintLetter,
  busy,
}: {
  question: Extract<Question, { t: 'sa' }>
  answered: boolean
  saved: string
  hint: boolean
  onAnswer: (value: string) => void
  hintLetter?: string
  busy: boolean
}) {
  const [text, setText] = useState('')
  return (
    <form
      id="sf"
      onSubmit={(event) => {
        event.preventDefault()
        onAnswer(text)
      }}
    >
      <label htmlFor="sa">Your answer</label>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input
          id="sa"
          className="in"
          autoComplete="off"
          disabled={answered || busy}
          value={answered ? saved : text}
          onChange={(event) => setText(event.target.value)}
        />
        <button className="btn pri" type="submit" disabled={answered || busy}>
          Check
        </button>
      </div>
      {hint && !answered && (
        <div className="muted">
          Starts with "{(hintLetter ?? question.a[0] ?? '').toUpperCase()}"
        </div>
      )}
    </form>
  )
}

export function PlayPage() {
  const {
    play,
    answer,
    nextQuestion,
    pickPower,
    usePower,
    consumeItem,
    dashboard,
    requestLeave,
    fx,
    busy,
    backendLoading,
  } = useGame()
  const location = useLocation()
  const pending = Boolean(
    (location.state as { started?: boolean } | null)?.started,
  )

  useEffect(() => {
    if (play && play.ans !== null && !play.pick)
      document.getElementById('nx')?.focus()
  }, [play])

  if (!play && pending && backendLoading)
    return (
      <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">
        Loading quest...
      </main>
    )
  if (!play) return <Navigate to="/quests" replace />

  const question = play.qs[play.i]
  const answered = play.ans !== null
  const wrongIndexes = play.sessionId
    ? (play.hiddenOptions ?? [])
    : question.t === 'sa'
      ? []
      : question.o
          .map((_, index) => index)
          .filter((index) => index !== question.a)
          .slice(0, 2)

  const maxHearts = play.maxHearts ?? 3
  const bag = dashboard?.bag
  const canHint =
    !play.hint &&
    (question.t === 'sa' || (question.t === 'mc' && question.o.length > 2))
  return (
    <main id="main" className="student-lobby lobby-playing">
      <DashboardSky />
      <section className="lobby-panel lobby-quiz">
        <header className="lobby-links">
          <button type="button" disabled={busy} onClick={requestLeave}>
            Leave quest
          </button>
          <SoundButton />
        </header>
        <h2>{play.title ?? QUEST_TITLES[play.n - 1]}</h2>
        <RouteMap
          steps={play.qs.map((_, i) =>
            i < play.i ? 'done' : i === play.i ? 'now' : 'lock',
          )}
          active={play.i}
          boss={play.boss ?? play.n === 11}
        />
        <div className="lobby-quiz-stats">
          <span>
            Question {play.i + 1} of {play.qs.length} ·{' '}
            {QUESTION_LABEL[question.t]}
          </span>
          <Hearts filled={play.h} maximum={maxHearts} shake={play.hit} />
        </div>
        <div className="row">
          {play.sh && <span className="chip ok">Shield on</span>}
          {play.deadline && (
            <QuestTimer key={play.sessionId} deadline={play.deadline} />
          )}
          {play.pu ? (
            <button
              className="btn sm gold"
              type="button"
              disabled={
                answered ||
                busy ||
                (play.pu === 'hint' && !canHint) ||
                (play.pu === 'heal' && play.h >= maxHearts)
              }
              onClick={usePower}
            >
              Use {POWERS[play.pu][0]}
            </button>
          ) : (
            <span
              className="chip"
              aria-label={`${play.st} of 2 correct in a row`}
            >
              Power-Up: {'●'.repeat(play.st)}
              {'○'.repeat(2 - play.st)}
            </span>
          )}
        </div>
        <h1>{question.q}</h1>
        {question.t === 'sa' ? (
          <ShortAnswer
            key={play.i}
            question={question}
            busy={busy}
            answered={answered}
            saved={answered ? String(play.ans) : ''}
            hint={play.hint}
            hintLetter={play.sessionId ? play.hintLetter : undefined}
            onAnswer={answer}
          />
        ) : (
          question.o.map((option, index) => {
            const hidden =
              play.hint &&
              !answered &&
              question.o.length > 2 &&
              wrongIndexes.includes(index)
            return (
              <button
                key={option}
                className={cx(
                  'opt lobby-answer',
                  answered && index === question.a && 'right',
                  answered && index === play.ans && !play.ok && 'wrong',
                  hidden && 'gone',
                )}
                type="button"
                disabled={answered || hidden || busy}
                onClick={() => answer(index)}
              >
                <kbd>{index + 1}</kbd>
                {option}
              </button>
            )
          })
        )}
        {!answered && bag && (
          <div className="lobby-choices">
            <button
              type="button"
              className="lobby-button"
              disabled={busy || play.h >= maxHearts || !bag.potion}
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
        )}
        {answered && (
          <>
            <div className={cx('fb fi', play.ok ? 'ok' : 'bad')} role="status">
              <b>{play.ok ? 'Correct!' : 'Not quite.'}</b>{' '}
              {!play.ok && question.t === 'sa'
                ? `The answer is ${question.a}. `
                : ''}
              {question.f}
            </div>
            {play.pick ? (
              <div className="card">
                <h2>Choose a Power-Up</h2>
                <p className="muted" style={{ marginBottom: '.6rem' }}>
                  Two correct in a row. Pick one to save for later.
                </p>
                <div className="row">
                  {(Object.keys(POWERS) as PowerName[]).map((key) => (
                    <button
                      key={key}
                      className="btn sm"
                      type="button"
                      disabled={busy}
                      onClick={() => pickPower(key)}
                    >
                      <b>{POWERS[key][0]}</b>
                    </button>
                  ))}
                </div>
                <div className="muted" style={{ marginTop: '.5rem' }}>
                  {(Object.keys(POWERS) as PowerName[])
                    .map((key) => `${POWERS[key][0]}: ${POWERS[key][1]}`)
                    .join(' · ')}
                </div>
              </div>
            ) : (
              <button
                id="nx"
                className="btn gold"
                type="button"
                disabled={busy}
                onClick={() => {
                  fx('tap')
                  nextQuestion()
                }}
              >
                {play.h <= 0 || play.i + 1 >= play.qs.length
                  ? 'See results'
                  : 'Next question'}{' '}
                <kbd>Enter</kbd>
              </button>
            )}
          </>
        )}
      </section>
    </main>
  )
}
