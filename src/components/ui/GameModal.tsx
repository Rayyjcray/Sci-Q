import { useEffect, useRef, useState, type ReactNode } from 'react'
import { QUEST_TITLES, fmt } from '../../features/game/content'
import type { ModalState } from '../../features/game/types'
import { Hearts } from '../pixel/sprites'
import { AppVersion } from './AppVersion'
import { DashboardIcon } from '../../pages/student/DashboardIcon'
import type { Quest } from '../../features/game/backend'

function ExpCount({ to }: { to: number }) {
  const [value, setValue] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? to : 0,
  )
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 700)
      setValue(Math.round(to * progress * 10) / 10)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to])
  return <span>{fmt(value)}</span>
}

function Sparks() {
  const [bits] = useState(() =>
    Array.from({ length: 14 }, (_, index) => ({
      id: index,
      left: 10 + Math.random() * 80,
      y: 60 + Math.random() * 80,
      delay: Math.random() * 0.4,
      color: index % 2 ? 'var(--g2)' : 'var(--b)',
    })),
  )
  return bits.map((bit) => (
    <i
      key={bit.id}
      className="sp"
      style={{
        left: `${bit.left}%`,
        ['--y' as string]: `${bit.y}px`,
        animationDelay: `${bit.delay}s`,
        background: bit.color,
      }}
    />
  ))
}

export function GameModal({
  modal,
  attempts,
  onClose,
  onStart,
  onDone,
  quests,
  busy = false,
  resultBoss,
  blade,
}: {
  modal: ModalState
  attempts: Record<string, number>
  onClose: () => void
  onStart: (n: number) => void
  onDone: () => void
  quests?: Quest[]
  busy?: boolean
  resultBoss?: boolean
  blade?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!modal) return
    const frame = requestAnimationFrame(() =>
      ref.current?.querySelector('button')?.focus(),
    )
    return () => cancelAnimationFrame(frame)
  }, [modal])

  if (!modal) return null

  let body: ReactNode
  if (modal.kind === 'forgot') {
    body = (
      <>
        <h2 id="game-modal-title">Reset your password</h2>
        <p className="muted">
          Ask your Quest Master or school administrator to reset it for you.
          Self-service reset is not part of this version.
        </p>
        <button className="btn pri" type="button" onClick={onClose}>
          Got it
        </button>
      </>
    )
  } else if (modal.kind === 'leave') {
    body = (
      <>
        <h2 id="game-modal-title">Leave this quest?</h2>
        <p className="muted">
          Your attempt is already used. Leaving now counts as a failed attempt.
        </p>
        <div className="row">
          <button className="btn" type="button" onClick={onClose}>
            Keep playing
          </button>
          <button
            className="btn pri"
            type="button"
            disabled={busy}
            onClick={onDone}
          >
            Leave quest
          </button>
        </div>
        <AppVersion placement="dashboard" />
      </>
    )
  } else if (modal.kind === 'quest') {
    const quest = quests?.[modal.n - 1]
    const boss = quest?.boss ?? modal.n === 11
    const hearts = boss && blade ? 4 : 3
    const maximum = quest?.maxAttempts ?? 3
    const left = Math.max(0, maximum - (attempts[modal.n] ?? 0))
    const replay = modal.replay
    body = (
      <>
        <h2 id="game-modal-title">
          {quest?.title ?? QUEST_TITLES[modal.n - 1]}
        </h2>
        <div className="row">
          <span className="chip">{boss ? 'Boss' : `Quest ${modal.n}`}</span>
          <span className="chip">
            {quest?.questionCount ?? (boss ? 5 : 3)} questions
          </span>
          <span className="chip g">
            {replay
              ? 'Replay: no EXP'
              : `${quest?.xp ?? (boss ? 25 : 7.5)} EXP`}
          </span>
        </div>
        <p className="muted">
          You get {hearts} hearts{hearts === 4 ? ' with the Azure blade' : ''}.
          A wrong answer costs one. Answer 2 in a row to earn a Power-Up.
        </p>
        <div className="quest-hearts">
          <Hearts filled={hearts} maximum={hearts} />
        </div>
        <div className="muted">
          Attempts left: <b>{left}</b> of {maximum}
        </div>
        {left <= 0 && (
          <div className="fb bad">
            No attempts left. Ask your Quest Master for a remedial quest.
          </div>
        )}
        <div className="row">
          <button className="btn" type="button" onClick={onClose}>
            Not now
          </button>
          <button
            className="btn gold"
            type="button"
            disabled={busy || left <= 0}
            onClick={() => onStart(modal.n)}
          >
            {busy ? 'Starting...' : 'Start quest'}
          </button>
        </div>
      </>
    )
  } else {
    const { win, n, gain, first, leveled, level, accessory, attemptsLeft } =
      modal
    const boss = resultBoss ?? quests?.[n - 1]?.boss ?? n === 11
    body = (
      <>
        <h2 id="game-modal-title">
          {win
            ? boss
              ? 'Boss defeated!'
              : 'Quest cleared!'
            : 'Quest not cleared'}
        </h2>
        {win ? (
          <>
            <span className="chip g">
              +<ExpCount to={gain} /> EXP
            </span>
            {Boolean(modal.gold) && (
              <strong>
                +{modal.gold} gold
                {modal.gems ? ' · +' + modal.gems + ' gems' : ''}
              </strong>
            )}
            <p className="muted">
              {quests
                ? first
                  ? 'Your progress is saved. Return to the quest map to continue.'
                  : 'You already cleared this quest, so no EXP this time.'
                : first
                  ? n < 10
                    ? `Quest ${n + 1} is now unlocked.`
                    : n === 10
                      ? 'The Boss is now unlocked.'
                      : 'You cleared Chapter 1.'
                  : 'You already cleared this quest, so no EXP this time.'}
            </p>
          </>
        ) : (
          <p className="muted">
            Review the lesson and try again. Attempts left:{' '}
            <b>{attemptsLeft}</b>.
          </p>
        )}
        {leveled && (
          <div className="fb ok">
            Level up! You are Level {level}.{' '}
            {accessory ? `New accessory: ${accessory}.` : ''}
          </div>
        )}
        <div className="row">
          <button
            className="btn gold"
            type="button"
            disabled={busy}
            onClick={onDone}
          >
            Back to quest map
          </button>
        </div>
        {leveled && <Sparks />}
      </>
    )
  }

  return (
    <div
      id="m"
      className={modal.kind === 'forgot' ? 'open' : 'open lobby-confirm'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-modal-title"
    >
      <div className="gp gold" style={{ width: 'min(430px, 100%)' }}>
        <div
          className="gp-in mod"
          ref={ref}
          style={{ border: 0, width: '100%' }}
        >
          {(modal.kind === 'quest' || modal.kind === 'result') && (
            <div className="lobby-banner lobby-emblem" aria-hidden="true">
              <span className="lobby-portrait">
                <DashboardIcon
                  name={
                    modal.kind === 'result' && modal.win ? 'ranks' : 'journey'
                  }
                />
              </span>
            </div>
          )}
          {body}
        </div>
      </div>
    </div>
  )
}
