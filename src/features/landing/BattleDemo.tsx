import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, PixelIcon, Slime } from '../../components/pixel/sprites'
import { useGame } from '../../features/game/useGame'
import { cx } from '../../lib/cx'

const OPTIONS = ['Solid', 'Liquid', 'Gas']

export function BattleDemo() {
  const { fx } = useGame()
  const [wrong, setWrong] = useState<number[]>([])
  const [outcome, setOutcome] = useState<'win' | 'lose' | null>(null)
  const [hearts, setHearts] = useState(2)
  const [line, setLine] = useState('A wild Slime appeared! Answer to attack.')
  const [enemyClass, setEnemyClass] = useState('')
  const [playerClass, setPlayerClass] = useState('')
  const [shot, setShot] = useState(false)
  const [hp, setHp] = useState(100)
  const timers = useRef<number[]>([])
  const lock = useRef({ outcome: null as 'win' | 'lose' | null, wrong: [] as number[], hearts: 2 })
  const chooseRef = useRef<(value: number | 'reset') => void>(() => {})

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])

  function later(ms: number, fn: () => void) {
    const id = window.setTimeout(fn, ms)
    timers.current.push(id)
  }

  function burst(set: Dispatch<SetStateAction<string>>, name: string, clearAfter?: number) {
    set('')
    later(30, () => {
      set(name)
      if (clearAfter) later(clearAfter, () => set((current) => (current === name ? '' : current)))
    })
  }

  function reset() {
    timers.current.forEach((id) => window.clearTimeout(id))
    timers.current = []
    lock.current = { outcome: null, wrong: [], hearts: 2 }
    setWrong([])
    setOutcome(null)
    setHearts(2)
    setLine('A wild Slime appeared! Answer to attack.')
    setEnemyClass('')
    setPlayerClass('')
    setShot(false)
    setHp(100)
  }

  function choose(value: number | 'reset') {
    if (value === 'reset') {
      reset()
      return
    }
    if (lock.current.outcome || lock.current.wrong.includes(value)) return
    if (value === 1) {
      lock.current.outcome = 'win'
      setOutcome('win')
      fx('ok')
      setLine('Liquid! Super effective!')
      burst(setPlayerClass, 'atk', 500)
      setShot(false)
      later(30, () => setShot(true))
      later(400, () => {
        burst(setEnemyClass, 'hit')
        setHp(0)
      })
      later(1100, () => {
        setEnemyClass('die')
        setLine('The wild Slime was defeated! +7.5 EXP')
      })
      return
    }
    lock.current.wrong = [...lock.current.wrong, value]
    lock.current.hearts -= 1
    const nextHearts = lock.current.hearts
    setWrong(lock.current.wrong)
    fx('bad')
    setLine('Wrong answer! The Slime attacks!')
    burst(setEnemyClass, 'atk', 500)
    later(300, () => {
      burst(setPlayerClass, 'hit', 600)
      setHearts(nextHearts)
      if (nextHearts <= 0) {
        lock.current.outcome = 'lose'
        later(700, () => {
          setPlayerClass('die')
          setOutcome('lose')
          setLine('You fainted... Try again!')
        })
      } else later(1000, () => setLine('Pick another answer.'))
    })
  }

  useEffect(() => {
    chooseRef.current = choose
  })

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (lock.current.outcome) return
      if (event.target instanceof Element && event.target.matches('input, select, textarea')) return
      if (/^[1-3]$/.test(event.key)) chooseRef.current(Number(event.key) - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <div id="try-b">
        <div className="gp blue">
          <div className="gp-in btl">
            <div className="eb">
              <b>WILD SLIME</b>
              <div className="bar" style={{ height: 10 }}>
                <i id="ehp" style={{ width: `${hp}%` }} />
              </div>
            </div>
            <div className="pf" style={{ top: 96, right: 12 }} />
            <div className={cx('spr', enemyClass)} id="es" style={{ top: 44, right: 58 }}>
              <Slime />
            </div>
            <div className="pf" style={{ bottom: 72, left: 10 }} />
            <div className={cx('spr', playerClass)} id="ps" style={{ bottom: 100, left: 52 }}>
              <Avatar size={76} eq={{ hat: 1, gl: 0, cape: 1 }} label="Your battler" />
            </div>
            <i className={cx('pj', shot && 'go')} id="pj" />
            <div className="pb">
              <b>YOU</b>
              <div id="hr">
                {[0, 1].map((index) => (
                  <span key={index} style={{ color: index < hearts ? 'var(--bad)' : '#b7a488' }}>
                    <PixelIcon name="heart" size={16} />
                  </span>
                ))}
              </div>
            </div>
            <div className="dlg" id="dlg">
              {line}
            </div>
          </div>
        </div>
      </div>
      <div className="gp">
        <div className="gp-in card" id="demo">
          <h2 style={{ fontSize: '1.1rem' }}>Battle question</h2>
          <p style={{ margin: '.4rem 0 .7rem', fontWeight: 700 }}>Which state of matter keeps its volume but takes the shape of its container?</p>
          {OPTIONS.map((option, index) => (
            <button
              key={option}
              className={cx('opt', outcome === 'win' && index === 1 && 'right', wrong.includes(index) && 'wrong')}
              type="button"
              disabled={Boolean(outcome) || wrong.includes(index)}
              onClick={() => choose(index)}
            >
              <kbd>{index + 1}</kbd>
              {option}
            </button>
          ))}
          {!outcome ? (
            <div className="muted">Pick an answer. A wrong answer costs a heart. Nothing is saved.</div>
          ) : (
            <>
              <div className={cx('fb pop', outcome === 'win' ? 'ok' : 'bad')} role="status">
                <b>{outcome === 'win' ? 'Correct! +7.5 EXP' : 'Out of hearts.'}</b> Liquids keep their volume but flow into the shape of their container.
              </div>
              <div className="row">
                {outcome === 'win' && (
                  <Link className="btn gold" to="/login?role=student&mode=signup">
                    Start your real quests
                  </Link>
                )}
                <button className="btn ghost sm" type="button" onClick={() => choose('reset')}>
                  Try again
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
