import { useEffect, useRef, useState, type ReactNode } from 'react'
import { QUEST_TITLES, fmt } from '../../features/game/content'
import type { ModalState } from '../../features/game/types'
import { Hearts } from '../pixel/sprites'

function ExpCount({ to }: { to: number }) {
  const [value, setValue] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? to : 0))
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
      style={{ left: `${bit.left}%`, ['--y' as string]: `${bit.y}px`, animationDelay: `${bit.delay}s`, background: bit.color }}
    />
  ))
}

export function GameModal({
  modal,
  attempts,
  onClose,
  onStart,
  onDone,
}: {
  modal: ModalState
  attempts: Record<string, number>
  onClose: () => void
  onStart: (n: number) => void
  onDone: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!modal) return
    const frame = requestAnimationFrame(() => ref.current?.querySelector('button')?.focus())
    return () => cancelAnimationFrame(frame)
  }, [modal])

  if (!modal) return null

  let body: ReactNode
  if (modal.kind === 'forgot') {
    body = (
      <>
        <h2>Reset your password</h2>
        <p className="muted">Ask your Quest Master or school administrator to reset it for you. Self-service reset is not part of this version.</p>
        <button className="btn pri" type="button" onClick={onClose}>
          Got it
        </button>
      </>
    )
  } else if (modal.kind === 'leave') {
    body = (
      <>
        <h2>Leave this quest?</h2>
        <p className="muted">Your attempt is already used. Leaving now counts as a failed attempt.</p>
        <div className="row">
          <button className="btn" type="button" onClick={onClose}>
            Keep playing
          </button>
          <button className="btn pri" type="button" onClick={onDone}>
            Leave quest
          </button>
        </div>
      </>
    )
  } else if (modal.kind === 'quest') {
    const boss = modal.n === 11
    const left = 3 - (attempts[modal.n] ?? 0)
    const replay = modal.replay
    body = (
      <>
        <h2>{QUEST_TITLES[modal.n - 1]}</h2>
        <div className="row">
          <span className="chip">{boss ? 'Boss' : `Quest ${modal.n}`}</span>
          <span className="chip">{boss ? 5 : 3} questions</span>
          <span className="chip g">{replay ? 'Replay: no EXP' : `${boss ? '25' : '7.5'} EXP`}</span>
        </div>
        <p className="muted">You get 3 hearts. A wrong answer costs one. Answer 2 in a row to earn a Power-Up.</p>
        <div>
          <Hearts filled={3} />
        </div>
        <div className="muted">
          Attempts left: <b>{left}</b> of 3
        </div>
        {left <= 0 && <div className="fb bad">No attempts left. Ask your Quest Master for a remedial quest.</div>}
        <div className="row">
          <button className="btn" type="button" onClick={onClose}>
            Not now
          </button>
          <button className="btn gold" type="button" disabled={left <= 0} onClick={() => onStart(modal.n)}>
            Start quest
          </button>
        </div>
      </>
    )
  } else {
    const { win, n, gain, first, leveled, level, accessory, attemptsLeft } = modal
    const boss = n === 11
    body = (
      <>
        <h2>{win ? (boss ? 'Boss defeated!' : 'Quest cleared!') : 'Out of hearts'}</h2>
        {win ? (
          <>
            <span className="chip g">
              +<ExpCount to={gain} /> EXP
            </span>
            <p className="muted">
              {first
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
            Review the lesson and try again. Attempts left: <b>{attemptsLeft}</b> of 3.
          </p>
        )}
        {leveled && (
          <div className="fb ok">
            Level up! You are Level {level}. {accessory ? `New accessory: ${accessory}.` : ''}
          </div>
        )}
        <div className="row">
          <button className="btn gold" type="button" onClick={onDone}>
            Back to quest map
          </button>
        </div>
        {leveled && <Sparks />}
      </>
    )
  }

  return (
    <div id="m" className="open" role="dialog" aria-modal="true">
      <div className="gp gold" style={{ width: 'min(430px, 100%)' }}>
        <div className="gp-in mod" ref={ref} style={{ border: 0, width: '100%' }}>
          {body}
        </div>
      </div>
    </div>
  )
}
