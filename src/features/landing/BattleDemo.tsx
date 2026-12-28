import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import { Link } from 'react-router-dom'
import { PixelIcon } from '../../components/pixel/sprites'
import { useGame } from '../../features/game/useGame'
import type { SoundName } from '../../features/game/sound'
import { cx } from '../../lib/cx'
import './battle.css'

const QUESTION =
  'Which state of matter keeps its volume but takes the shape of its container?'

const OPTIONS = ['Solid', 'Liquid', 'Gas']
const MOVES = ['Punch', 'Scratch', 'Ignite', 'Zap']
const MOVE_SOUND: SoundName[] = ['tap', 'tap', 'pu', 'up']
const MOVE_FX = ['punch', 'scratch', 'fire', 'zap']

type Phase = 'pick' | 'win' | 'lose' | null

export function BattleDemo({
  dashboardPath,
  authPending = false,
}: {
  dashboardPath?: string
  authPending?: boolean
}) {
  const { fx } = useGame()
  const [wrong, setWrong] = useState<number[]>([])
  const [phase, setPhase] = useState<Phase>(null)
  const [hearts, setHearts] = useState(2)
  const [line, setLine] = useState(QUESTION)
  const [enemyClass, setEnemyClass] = useState('')
  const [playerClass, setPlayerClass] = useState('')
  const [shot, setShot] = useState(false)
  const [shotFire, setShotFire] = useState(false)
  const [fxClass, setFxClass] = useState('')
  const timers = useRef<number[]>([])
  const lock = useRef({
    phase: null as Phase,
    wrong: [] as number[],
    hearts: 2,
  })
  const chooseRef = useRef<(value: number) => void>(() => {})
  const attackRef = useRef<(index: number) => void>(() => {})

  useEffect(
    () => () => timers.current.forEach((id) => window.clearTimeout(id)),
    [],
  )

  function later(ms: number, fn: () => void) {
    const id = window.setTimeout(fn, ms)
    timers.current.push(id)
  }

  function burst(
    set: Dispatch<SetStateAction<string>>,
    name: string,
    clearAfter?: number,
  ) {
    set('')
    later(30, () => {
      set(name)
      if (clearAfter)
        later(clearAfter, () =>
          set((current) => (current === name ? '' : current)),
        )
    })
  }

  function reset() {
    timers.current.forEach((id) => window.clearTimeout(id))
    timers.current = []
    lock.current = { phase: null, wrong: [], hearts: 2 }
    setWrong([])
    setPhase(null)
    setHearts(2)
    setLine(QUESTION)
    setEnemyClass('')
    setPlayerClass('')
    setShot(false)
    setShotFire(false)
    setFxClass('')
  }

  function attack(index: number) {
    if (lock.current.phase !== 'pick') return
    lock.current.phase = 'win'
    setPhase('win')
    setLine(`You used ${MOVES[index]}!`)
    fx(MOVE_SOUND[index])
    setFxClass('')
    setShot(false)
    if (index < 2) {
      burst(setPlayerClass, 'atk', 500)
    } else {
      setShotFire(index === 2)
      later(30, () => setShot(true))
    }
    const impact = [520, 520, 650, 380][index]
    later([300, 300, 420, 100][index], () => setFxClass(`k-${MOVE_FX[index]}`))
    later(impact, () => {
      burst(setEnemyClass, 'hit')
    })
    later(impact + 700, () => {
      setEnemyClass('die')
      setLine('The crystal golem was defeated! +7.5 EXP')
      fx('win')
    })
  }

  function choose(value: number) {
    if (
      lock.current.phase ||
      !lock.current.hearts ||
      lock.current.wrong.includes(value)
    )
      return
    if (value === 1) {
      lock.current.phase = 'pick'
      setPhase('pick')
      fx('ok')
      return
    }
    lock.current.wrong = [...lock.current.wrong, value]
    lock.current.hearts -= 1
    const nextHearts = lock.current.hearts
    setWrong(lock.current.wrong)
    fx('bad')
    setLine('The golem attacks! You lost a heart.')
    burst(setEnemyClass, 'atk', 500)
    later(300, () => {
      burst(setPlayerClass, 'hit', 600)
      setHearts(nextHearts)
      if (nextHearts <= 0) {
        lock.current.phase = 'lose'
        later(700, () => {
          setPlayerClass('die')
          setPhase('lose')
          setLine('You fainted... Try again!')
        })
      } else
        later(1000, () => {
          if (!lock.current.phase && lock.current.hearts) setLine(QUESTION)
        })
    })
  }

  useEffect(() => {
    chooseRef.current = choose
    attackRef.current = attack
  })

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      if (
        event.target instanceof Element &&
        event.target.matches('input, select, textarea, [contenteditable]')
      )
        return
      const bounds = document.getElementById('demo')?.getBoundingClientRect()
      if (!bounds || bounds.top > window.innerHeight || bounds.bottom < 0)
        return
      if (lock.current.phase === 'pick') {
        if (/^[1-4]$/.test(event.key)) attackRef.current(Number(event.key) - 1)
        return
      }
      if (lock.current.phase) return
      if (/^[1-3]$/.test(event.key)) chooseRef.current(Number(event.key) - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const finished = phase === 'win' || phase === 'lose'
  const moves = phase === 'pick'

  return (
    <div className="battleScene">
      <div className={cx('spr', enemyClass)} id="es">
        <img src="/landing/golem.webp" alt="Crystal golem" />
      </div>
      <div className={cx('fx', fxClass)} aria-hidden="true">
        <i />
        <i />
        <i />
        <b className="f-bst" />
        <b className="f-fire" />
        <b className="f-zap" />
      </div>
      <i className={cx('pj', shotFire && 'fire', shot && 'go')} />
      <div className="battlePrompt">
        <div className={cx('spr', playerClass)} id="ps">
          <img src="/landing/student.webp" alt="" />
        </div>
        <div className="dialogue">
          <div className="battleStats">
            <b>Student »</b>
            <span
              className="life"
              role="img"
              aria-label={hearts + ' of 2 hearts remaining'}
            >
              {[0, 1].map((i) => (
                <span
                  key={i}
                  style={{ color: i < hearts ? '#cd3737' : '#8e8267' }}
                >
                  <PixelIcon name="heart" size={24} />
                </span>
              ))}
            </span>
          </div>
          <div className="paper" role="status">
            <strong>{moves ? 'Correct! Choose your attack.' : line}</strong>
            {finished && (
              <p>
                {phase === 'lose' && <b>Out of hearts. </b>}Liquids keep their
                volume but flow into the shape of their container.
              </p>
            )}
          </div>
        </div>
      </div>
      <div id="demo">
        {finished ? (
          <div className="battleActions">
            {phase === 'win' && !authPending && (
              <Link
                className="btn gold"
                to={dashboardPath ?? '/login?role=student&mode=signup'}
              >
                {dashboardPath ? 'Go to dashboard' : 'Start your real quests'}
              </Link>
            )}
            <button className="btn" type="button" onClick={reset}>
              Try again
            </button>
          </div>
        ) : (
          <div className={moves ? 'mv' : 'answers'}>
            {(moves ? MOVES : OPTIONS).map((label, index) => (
              <button
                key={label}
                type="button"
                className={moves ? 'mb' : 'opt'}
                disabled={
                  !moves && (wrong.length >= 2 || wrong.includes(index))
                }
                aria-keyshortcuts={String(index + 1)}
                onClick={() => (moves ? attack(index) : choose(index))}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <p>
          {finished
            ? 'Practice battle · No progress saved'
            : moves
              ? 'Choose an attack or press 1 to 4.'
              : 'Pick an answer. A wrong answer costs a heart. Nothing is saved.'}
        </p>
      </div>
    </div>
  )
}
