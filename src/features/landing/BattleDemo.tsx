import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Link } from 'react-router-dom'
import { PixelIcon } from '../../components/pixel/sprites'
import { useGame } from '../../features/game/useGame'
import type { SoundName } from '../../features/game/sound'
import { cx } from '../../lib/cx'
import { BattleBackground, BattleHero, BattlePlatform, BattleSlime } from './battleScene'

const OPTIONS = ['Solid', 'Liquid', 'Gas']
const MOVES = ['Punch', 'Scratch', 'Ignite', 'Zap']
const MOVE_SOUND: SoundName[] = ['tap', 'tap', 'pu', 'up']
const MOVE_FX = ['punch', 'scratch', 'fire', 'zap']

type Phase = 'pick' | 'win' | 'lose' | null

export function BattleDemo({ dashboardPath, authPending = false }: { dashboardPath?: string; authPending?: boolean }) {
  const { fx } = useGame()
  const [wrong, setWrong] = useState<number[]>([])
  const [phase, setPhase] = useState<Phase>(null)
  const [hearts, setHearts] = useState(2)
  const [line, setLine] = useState('A wild Slime appeared! Answer to attack.')
  const [enemyClass, setEnemyClass] = useState('')
  const [playerClass, setPlayerClass] = useState('')
  const [shot, setShot] = useState(false)
  const [shotFire, setShotFire] = useState(false)
  const [fxClass, setFxClass] = useState('')
  const [hp, setHp] = useState(100)
  const timers = useRef<number[]>([])
  const lock = useRef({ phase: null as Phase, wrong: [] as number[], hearts: 2 })
  const chooseRef = useRef<(value: number | 'reset') => void>(() => {})
  const attackRef = useRef<(index: number) => void>(() => {})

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
    lock.current = { phase: null, wrong: [], hearts: 2 }
    setWrong([])
    setPhase(null)
    setHearts(2)
    setLine('A wild Slime appeared! Answer to attack.')
    setEnemyClass('')
    setPlayerClass('')
    setShot(false)
    setShotFire(false)
    setFxClass('')
    setHp(100)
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
      setHp(0)
    })
    later(impact + 700, () => {
      setEnemyClass('die')
      setLine('The wild Slime was defeated! +7.5 EXP')
      fx('win')
    })
  }

  function choose(value: number | 'reset') {
    if (value === 'reset') {
      reset()
      return
    }
    if (lock.current.phase || lock.current.wrong.includes(value)) return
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
    setLine('Wrong answer! The Slime attacks!')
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
      } else later(1000, () => setLine('Pick another answer.'))
    })
  }

  useEffect(() => {
    chooseRef.current = choose
    attackRef.current = attack
  })

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.matches('input, select, textarea')) return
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

  const answered = phase === 'pick' || phase === 'win'

  return (
    <>
      <div id="try-b">
        <div className="gp blue">
          <div className="gp-in btl">
            <BattleBackground />
            <div className="eb gp">
              <div className="gp-in ib">
                <b>
                  WILD SLIME <span className="lv">Lv1</span>
                </b>
                <div className="hpr">
                  <span className="hpl">HP</span>
                  <div className="bar grow" style={{ height: 10 }}>
                    <i id="ehp" style={{ width: `${hp}%` }} />
                  </div>
                </div>
              </div>
            </div>
            <div className="pf" style={{ top: 100, right: 10 }}>
              <BattlePlatform cells={30} />
            </div>
            <div className={cx('spr', enemyClass)} id="es" style={{ top: 32, right: 25 }}>
              <BattleSlime />
            </div>
            <div className={cx('fx', fxClass)} id="fx" style={{ top: 45, right: 37 }}>
              <i />
              <i />
              <i />
              <b className="f-bst" />
              <b className="f-fire" />
              <b className="f-zap" />
            </div>
            <div className="pf" style={{ bottom: 100, left: 6 }}>
              <BattlePlatform cells={36} />
            </div>
            <div className={cx('spr', playerClass)} id="ps" style={{ bottom: 122, left: 56 }}>
              <BattleHero />
            </div>
            <i className={cx('pj', shotFire && 'fire', shot && 'go')} id="pj" />
            <div className="pb gp">
              <div className="gp-in ib">
                <b>YOU</b>
                <div id="hr">
                  {[0, 1].map((index) => (
                    <span key={index} style={{ color: index < hearts ? 'var(--bad)' : '#b7a488' }}>
                      <PixelIcon name="heart" size={16} />
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className={cx('dlg', phase === 'pick' && 'pick')} id="dlg">
              {phase === 'pick' ? (
                <>
                  <span>Correct! Choose your attack.</span>
                  <div className="mv">
                    {MOVES.map((move, index) => (
                      <button key={move} className="mb" type="button" onClick={() => attack(index)}>
                        <kbd>{index + 1}</kbd>
                        {move}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                line
              )}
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
              className={cx('opt', answered && index === 1 && 'right', wrong.includes(index) && 'wrong')}
              type="button"
              disabled={Boolean(phase) || wrong.includes(index)}
              onClick={() => choose(index)}
            >
              <kbd>{index + 1}</kbd>
              {option}
            </button>
          ))}
          {!phase ? (
            <div className="muted">Pick an answer. A wrong answer costs a heart. Nothing is saved.</div>
          ) : phase === 'pick' ? (
            <div className="fb ok pop" role="status">
              <b>Correct!</b> Now choose an attack in the battle box. You can also press 1 to 4.
            </div>
          ) : (
            <>
              <div className={cx('fb pop', phase === 'win' ? 'ok' : 'bad')} role="status">
                <b>{phase === 'win' ? 'Correct! +7.5 EXP' : 'Out of hearts.'}</b> Liquids keep their volume but flow into the shape of their container.
              </div>
              <div className="row">
                {phase === 'win' && !authPending && (
                  <Link className="btn gold" to={dashboardPath ?? '/login?role=student&mode=signup'}>
                    {dashboardPath ? 'Go to dashboard' : 'Start your real quests'}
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
