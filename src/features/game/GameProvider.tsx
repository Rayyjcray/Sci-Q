import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/hooks/useAuth'
import { GameModal } from '../../components/ui/GameModal'
import { cx } from '../../lib/cx'
import { ACCESSORIES, QUESTIONS, levelOf, type EqKey, type PowerName, type Role } from './content'
import { loadProfile, saveProfile, type Profile } from './profile'
import { playSound, type SoundName } from './sound'
import type { GameContextValue, MadeQuest, ModalState, PlayState, QuestDraft } from './types'
import { GameContext } from './useGame'

interface ToastItem {
  id: number
  message: string
  kind?: 'ok' | 'bad'
}

function preferredTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

const risenPaths = new Set<string>()
const entranceChoice = new Map<string, 'page-rise' | 'page-fade'>()

function pageEntrance(path: string) {
  const chosen = entranceChoice.get(path)
  if (chosen) return chosen
  const next = risenPaths.has(path) ? 'page-fade' : 'page-rise'
  entranceChoice.set(path, next)
  return next
}

export function GameProvider({ children }: { children: ReactNode }) {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const entrancePath = useRef(location.pathname)
  const entrance = pageEntrance(location.pathname)
  const [profile, setProfile] = useState(loadProfile)
  const [play, setPlay] = useState<PlayState | null>(null)
  const [modal, setModal] = useState<ModalState>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [glow, setGlow] = useState(0)
  const [boardTab, setBoardTab] = useState<'c' | 'o'>('c')
  const [made, setMade] = useState<MadeQuest[]>([
    { title: 'Meet the Matter', type: 'Multiple choice', difficulty: 'Easy' },
    { title: 'States of Matter', type: 'True or false', difficulty: 'Easy' },
  ])
  const [draft, setDraft] = useState<QuestDraft>({
    type: 'Multiple choice',
    diff: 'Easy',
    att: 3,
    time: '5 minutes',
    fb: true,
    npc: 'Slime',
  })
  const toastId = useRef(0)
  const profileRef = useRef(profile)
  const playRef = useRef(play)
  const modalRef = useRef(modal)
  const madeRef = useRef(made)
  const draftRef = useRef(draft)
  const answerRef = useRef<(value: number | string) => void>(() => {})
  const nextRef = useRef<() => void>(() => {})

  const meta = (session?.user.user_metadata ?? {}) as { role?: string; display_name?: string; full_name?: string; name?: string }
  const activeProfile: Profile = {
    ...profile,
    role: profile.role ?? (session ? (meta.role === 'master' ? 'master' : 'student') : null),
    name: profile.name || (session ? meta.display_name || meta.full_name || meta.name || session.user.email?.split('@')[0] || 'Explorer' : ''),
  }
  const theme = activeProfile.theme ?? preferredTheme()

  useEffect(() => {
    saveProfile(profile)
  }, [profile])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useLayoutEffect(() => {
    profileRef.current = activeProfile
    playRef.current = play
    modalRef.current = modal
    madeRef.current = made
    draftRef.current = draft
  })

  useLayoutEffect(() => {
    if (entrancePath.current !== location.pathname) {
      entranceChoice.delete(entrancePath.current)
      entrancePath.current = location.pathname
    }
    risenPaths.add(location.pathname)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [location.pathname])

  function fx(kind: SoundName) {
    playSound(kind, profileRef.current.mute)
  }

  function toast(message: string, kind?: 'ok' | 'bad') {
    const id = ++toastId.current
    setToasts((current) => [...current, { id, message, kind }])
    window.setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 4000)
  }

  function toggleTheme() {
    fx('tap')
    setProfile((current) => {
      const active = current.theme ?? preferredTheme()
      return { ...current, theme: active === 'dark' ? 'light' : 'dark' }
    })
  }

  function toggleMute() {
    setProfile((current) => {
      const mute = !current.mute
      if (!mute) playSound('tap', false)
      return { ...current, mute }
    })
  }

  function remember(role: Role, name: string, email = '') {
    setProfile((current) => ({ ...current, role, name, email }))
  }

  function enter(role: Role, name: string, email = '') {
    remember(role, name, email)
    toast(`Welcome, ${name}!`, 'ok')
  }

  async function logout() {
    fx('tap')
    try {
      await signOut()
    } finally {
      setPlay(null)
      setModal(null)
      setProfile((current) => ({ ...current, role: null }))
      toast('You are logged out.')
      navigate('/')
    }
  }

  function closeModal() {
    if (playRef.current?.end) return
    fx('tap')
    setModal(null)
  }

  function openForgot() {
    fx('tap')
    setModal({ kind: 'forgot' })
  }

  function openQuest(n: number) {
    fx('tap')
    const done = profileRef.current.done
    if (n > done + 1) {
      toast(n === 11 ? 'Clear all 10 quests to unlock the Boss.' : `Clear Quest ${n - 1} first to unlock this quest.`, 'bad')
      return
    }
    setModal({ kind: 'quest', n, replay: n <= done })
  }

  function startQuest(n: number) {
    const current = profileRef.current
    if ((current.att[n] ?? 0) >= 3) return
    fx('tap')
    const boss = n === 11
    setProfile((prev) => ({ ...prev, att: { ...prev.att, [n]: (prev.att[n] ?? 0) + 1 } }))
    setPlay({
      n,
      qs: Array.from({ length: boss ? 5 : 3 }, (_, index) => QUESTIONS[(n * 2 + index) % QUESTIONS.length]),
      i: 0,
      h: 3,
      st: 0,
      pu: null,
      sh: false,
      ans: null,
      ok: null,
      hint: false,
      pick: false,
      end: false,
      hit: false,
    })
    setModal(null)
    navigate('/play', { state: { started: true } })
  }

  function finish(win: boolean) {
    const currentPlay = playRef.current
    const currentProfile = profileRef.current
    if (!currentPlay) return
    const n = currentPlay.n
    const before = levelOf(currentProfile.exp)
    const first = win && n === currentProfile.done + 1
    const gain = first ? (n === 11 ? 25 : 7.5) : 0
    const exp = first ? Math.round((currentProfile.exp + gain) * 10) / 10 : currentProfile.exp
    const done = first ? n : currentProfile.done
    const level = levelOf(exp)
    const leveled = level > before
    const accessory = ACCESSORIES.find((item) => item.level === level)?.name ?? ''
    setProfile({ ...currentProfile, exp, done })
    setPlay({ ...currentPlay, end: true })
    setGlow(first && n < 11 ? n + 1 : 0)
    fx(leveled ? 'up' : win ? 'win' : 'lose')
    setModal({
      kind: 'result',
      win,
      gain,
      first,
      n,
      leveled,
      level,
      accessory: leveled ? accessory : '',
      attemptsLeft: 3 - (currentProfile.att[n] ?? 0),
    })
  }

  function answer(value: number | string) {
    const current = playRef.current
    if (!current || current.ans !== null) return
    const question = current.qs[current.i]
    if (question.t === 'sa' && !String(value).trim()) {
      toast('Type an answer first.', 'bad')
      return
    }
    const ok = question.t === 'sa' ? String(value).trim().toLowerCase() === question.a : value === question.a
    const next: PlayState = { ...current, ans: value, ok, pick: false, hit: false }
    if (ok) {
      fx('ok')
      next.st = current.st + 1
      if (next.st >= 2 && !current.pu) {
        next.pick = true
        next.st = 0
      }
    } else {
      fx('bad')
      next.st = 0
      if (current.sh) {
        next.sh = false
        toast('Shield absorbed the hit.', 'ok')
      } else {
        next.h = current.h - 1
        next.hit = true
      }
    }
    setPlay(next)
  }

  function nextQuestion() {
    const current = playRef.current
    if (!current) return
    if (current.h <= 0) return finish(false)
    if (current.i + 1 >= current.qs.length) return finish(true)
    setPlay({ ...current, i: current.i + 1, hit: false, ans: null, ok: null, hint: false })
  }

  function pickPower(key: PowerName) {
    fx('pu')
    setPlay((current) => (current ? { ...current, pu: key, pick: false } : current))
    toast(`${key === 'shield' ? 'Shield' : key === 'heal' ? 'Heal' : 'Hint'} saved. Use it any time.`, 'ok')
  }

  function usePower() {
    const current = playRef.current
    if (!current?.pu || current.ans !== null) return
    const key = current.pu
    const question = current.qs[current.i]
    if (key === 'hint' && question.t === 'tf') {
      toast('Hints do not work on true or false questions.', 'bad')
      return
    }
    if (key === 'heal' && current.h >= 3) {
      toast('Your hearts are already full.', 'bad')
      return
    }
    const next: PlayState = { ...current, pu: null }
    if (key === 'heal') {
      next.h = current.h + 1
      next.hit = false
    }
    if (key === 'shield') next.sh = true
    if (key === 'hint') next.hint = true
    fx('pu')
    setPlay(next)
  }

  function requestLeave() {
    fx('tap')
    setModal({ kind: 'leave' })
  }

  function finishToMap() {
    fx('tap')
    setModal(null)
    setPlay(null)
    navigate('/quests')
  }

  function toggleEquip(key: EqKey) {
    fx('tap')
    setProfile((current) => ({ ...current, eq: { ...current.eq, [key]: current.eq[key] ? 0 : 1 } }))
  }

  function updateDraft(patch: Partial<QuestDraft>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  function addQuest(title: string) {
    if (madeRef.current.length >= 10) {
      toast('Chapter 1 already has 10 quests.', 'bad')
      return false
    }
    const current = draftRef.current
    setMade((list) => [...list, { title, type: current.type, difficulty: current.diff }])
    toast(`Quest added: ${title}`, 'ok')
    return true
  }

  useLayoutEffect(() => {
    answerRef.current = answer
    nextRef.current = nextQuestion
  })

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const currentModal = modalRef.current
      const currentPlay = playRef.current
      if (event.key === 'Escape' && currentModal && !currentPlay?.end) {
        setModal(null)
        return
      }
      if (location.pathname !== '/play' || !currentPlay || currentModal) return
      if (event.target instanceof Element && event.target.matches('input, textarea, select')) return
      const question = currentPlay.qs[currentPlay.i]
      if (currentPlay.ans === null && question.t !== 'sa' && /^[1-4]$/.test(event.key) && Number(event.key) <= question.o.length) {
        answerRef.current(Number(event.key) - 1)
      } else if (currentPlay.ans !== null && !currentPlay.pick && event.key === 'Enter' && !(event.target instanceof Element && event.target.closest('button'))) {
        event.preventDefault()
        nextRef.current()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [location.pathname])

  const value: GameContextValue = {
    profile: activeProfile,
    theme,
    play,
    glow,
    boardTab,
    made,
    draft,
    fx,
    toast,
    toggleTheme,
    toggleMute,
    remember,
    enter,
    logout,
    openQuest,
    startQuest,
    answer,
    nextQuestion,
    pickPower,
    usePower,
    requestLeave,
    closeModal,
    finishToMap,
    openForgot,
    setBoardTab,
    toggleEquip,
    updateDraft,
    addQuest,
  }

  return (
    <GameContext.Provider value={value}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div key={location.pathname} className={entrance}>
        {children}
      </div>
      <div id="t" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className={cx('toast', item.kind)}>
            {item.message}
          </div>
        ))}
      </div>
      <GameModal modal={modal} attempts={profile.att} onClose={closeModal} onStart={startQuest} onDone={finishToMap} />
    </GameContext.Provider>
  )
}

