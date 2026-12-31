import type { ShopAction } from './shop'
import { isLobbyPath } from './lobbyRoutes'
import {
  useEffect,
  memo,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useNavigate, type NavigateFunction } from 'react-router-dom'
import { useAuth } from '../auth/hooks/useAuth'
import { GameModal } from '../../components/ui/GameModal'
import { cx } from '../../lib/cx'
import {
  ACCESSORIES,
  QUESTIONS,
  levelOf,
  type EqKey,
  type PowerName,
  type Role,
} from './content'
import { loadProfile, saveProfile, type Profile } from './profile'
import { playSound, type SoundName } from './sound'
import type {
  GameContextValue,
  MadeQuest,
  ModalState,
  PlayState,
} from './types'
import { GameContext } from './useGame'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchDashboard, gameRpc, type Dashboard } from './backend'
import { emptyProfile } from './profile'
import { isSupabaseConfigured } from '../../lib/env'

interface ToastItem {
  id: number
  message: string
  kind?: 'ok' | 'bad'
}

function preferredTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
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

interface GameProviderProps {
  children: ReactNode
  location: Pick<Location, 'pathname'>
}

export function GameProvider(props: GameProviderProps) {
  const navigate = useNavigate()
  return <GameSession {...props} navigate={navigate} />
}

const GameSession = memo(function GameSession({
  children,
  location,
  navigate,
}: GameProviderProps & { navigate: NavigateFunction }) {
  const { session, signOut } = useAuth()
  const entrancePath = useRef(location.pathname)
  const entrance =
    location.pathname === '/admin' ? undefined : pageEntrance(location.pathname)
  const [profile, setProfile] = useState(loadProfile)
  const configured = isSupabaseConfigured()
  const queryClient = useQueryClient()
  const userId = session?.user.id
  const serverQuery = useQuery({
    queryKey: ['game', userId],
    queryFn: () => fetchDashboard(),
    // The callback fetches and caches the dashboard after processing enrollment.
    enabled:
      configured && Boolean(userId) && location.pathname !== '/auth/callback',
    staleTime: 15_000,
    retry: 1,
  })
  const dashboard = configured && userId ? (serverQuery.data ?? null) : null
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const accountRef = useRef(userId)
  const [localPlay, setPlay] = useState<PlayState | null>(null)
  const [loadedAccount, setLoadedAccount] = useState(userId)
  const savedPlay = dashboard?.play
  const play =
    savedPlay &&
    (!localPlay ||
      (localPlay.sessionId === savedPlay.sessionId &&
        (localPlay.version ?? 0) < (savedPlay.version ?? 0)))
      ? savedPlay
      : localPlay
  const [modal, setModal] = useState<ModalState>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [glow, setGlow] = useState(0)
  const [boardTab, setBoardTab] = useState<'c' | 'o'>('c')
  const [made, setMade] = useState<MadeQuest[]>(
    configured
      ? []
      : [
          {
            title: 'Meet the Matter',
            type: 'Multiple choice',
            difficulty: 'Easy',
          },
          {
            title: 'States of Matter',
            type: 'True or false',
            difficulty: 'Easy',
          },
        ],
  )
  const toastId = useRef(0)
  const profileRef = useRef(profile)
  const playRef = useRef(play)
  const modalRef = useRef(modal)
  const madeRef = useRef(made)
  const nextRef = useRef<() => void>(() => {})

  const meta = (session?.user.user_metadata ?? {}) as {
    role?: string
    display_name?: string
    full_name?: string
    name?: string
  }
  const localProfile: Profile = {
    ...profile,
    role:
      profile.role ??
      (session ? (meta.role === 'master' ? 'master' : 'student') : null),
    name:
      profile.name ||
      (session
        ? meta.display_name ||
          meta.full_name ||
          meta.name ||
          session.user.email?.split('@')[0] ||
          'Explorer'
        : ''),
  }
  const activeProfile: Profile =
    configured && session
      ? {
          ...emptyProfile(),
          role: dashboard?.role ?? null,
          name: dashboard?.name ?? '',
          email: session.user.email ?? '',
          exp: dashboard?.exp ?? 0,
          done:
            dashboard?.quests.filter((q) => q.status === 'done').length ?? 0,
          att: Object.fromEntries(
            dashboard?.quests.map((q, i) => [i + 1, q.attempts]) ?? [],
          ),
          eq: Object.fromEntries(
            ['hat', 'gl', 'cape'].map((key) => [
              key,
              dashboard?.inventory.some(
                (item) => item.key === key && item.owned && item.equipped,
              )
                ? 1
                : 0,
            ]),
          ) as Profile['eq'],
          theme: dashboard?.theme ?? profile.theme,
          mute: dashboard?.mute ?? profile.mute,
        }
      : localProfile
  const theme = activeProfile.theme ?? preferredTheme()

  if (loadedAccount !== userId) {
    setLoadedAccount(userId)
    setPlay(null)
    setModal(null)
    setGlow(0)
  }

  useEffect(() => {
    saveProfile(
      configured
        ? { ...emptyProfile(), theme: profile.theme, mute: profile.mute }
        : profile,
    )
  }, [profile, configured])

  useLayoutEffect(() => {
    const previous = accountRef.current
    if (previous && previous !== userId) {
      queryClient.removeQueries({ queryKey: ['admin', previous] })
    }
    accountRef.current = userId
  }, [userId, queryClient])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useLayoutEffect(() => {
    profileRef.current = activeProfile
    playRef.current = play
    modalRef.current = modal
    madeRef.current = made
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
    window.setTimeout(
      () => setToasts((current) => current.filter((item) => item.id !== id)),
      4000,
    )
  }

  async function backendTask(task: () => Promise<void>) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      await task()
    } catch (error) {
      toast(
        error instanceof Error
          ? error.message
          : 'Unable to save your game. Please try again.',
        'bad',
      )
      throw error
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function updateDashboard(operation: () => Promise<Dashboard>) {
    const account = userId
    await queryClient.cancelQueries({ queryKey: ['game', account] })
    const next = await operation()
    if (accountRef.current !== account) return
    queryClient.setQueryData(['game', account], next)
  }

  async function joinChapter(code: string) {
    await backendTask(async () => {
      await updateDashboard(() =>
        gameRpc<Dashboard>('game_join_chapter', { p_code: code }),
      )
      toast('Chapter joined.', 'ok')
    })
  }

  async function selectChapter(id: string) {
    await backendTask(() => updateDashboard(() => fetchDashboard(id)))
  }

  async function shopAction(item: ShopAction) {
    if (!dashboard?.bag || busyRef.current)
      throw new Error('Shop unavailable. Please try again.')
    const version = dashboard.bag.version
    try {
      await backendTask(() =>
        updateDashboard(() =>
          gameRpc<Dashboard>('game_shop', { p_item: item, p_version: version }),
        ),
      )
      fx('tap')
    } catch (error) {
      // Another tab may have spent some of this balance, or the reply may
      // have been lost. Refresh the revision before allowing a new purchase.
      await queryClient.invalidateQueries({ queryKey: ['game', userId] })
      throw error
    }
  }

  async function remoteAction(
    action: string,
    value: number | string | null = null,
  ) {
    const current = playRef.current
    if (!current?.sessionId || busyRef.current) return
    const account = userId
    await backendTask(async () => {
      const next = await gameRpc<PlayState>('game_action', {
        p_run: current.sessionId,
        p_version: current.version,
        p_action: action,
        p_value: value,
      })
      if (accountRef.current !== account) return
      setPlay(next)
      playRef.current = next
      if (action === 'answer' && next.ans !== null) fx(next.ok ? 'ok' : 'bad')
      if (next.result) {
        if (action !== 'leave') {
          setModal(next.result)
          fx(next.result.win ? 'win' : 'lose')
        }
        await updateDashboard(() => fetchDashboard())
      } else if (action === 'item') {
        fx('pu')
        await updateDashboard(() => fetchDashboard())
      }
    })
  }

  function saveSettings(theme: Profile['theme'], mute: boolean) {
    if (!dashboard || busyRef.current) return
    const account = userId
    void backendTask(async () => {
      await gameRpc('game_settings', { p_theme: theme, p_mute: mute })
      if (accountRef.current === account)
        queryClient.setQueryData(
          ['game', account],
          (current: Dashboard | undefined) =>
            current ? { ...current, theme, mute } : current,
        )
    }).catch(() => {})
  }

  function toggleTheme() {
    fx('tap')
    if (configured && session) {
      saveSettings(theme === 'dark' ? 'light' : 'dark', profileRef.current.mute)
      return
    }
    setProfile((current) => {
      const active = current.theme ?? preferredTheme()
      return { ...current, theme: active === 'dark' ? 'light' : 'dark' }
    })
  }

  function toggleMute() {
    if (configured && session) {
      saveSettings(profileRef.current.theme, !profileRef.current.mute)
      return
    }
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
    // Leave protected routes before the auth event removes the session.
    await navigate('/', { replace: true })
    try {
      await signOut()
    } finally {
      await queryClient.cancelQueries({ queryKey: ['game', userId] })
      queryClient.removeQueries({ queryKey: ['game', userId] })
      setPlay(null)
      setModal(null)
      setProfile((current) => ({ ...current, role: null }))
      toast('You are logged out.')
    }
  }

  function closeModal() {
    if (playRef.current?.end || busyRef.current) return
    fx('tap')
    setModal(null)
  }

  function openForgot() {
    fx('tap')
    setModal({ kind: 'forgot' })
  }

  function openQuest(n: number) {
    fx('tap')
    if (configured) {
      const quest = dashboard?.quests[n - 1]
      if (!quest || quest.status === 'lock') {
        toast('Clear the prerequisite quests first.', 'bad')
        return
      }
      if (!quest.supported) {
        toast(
          'This activity requires teacher review and is not available in the lobby yet.',
          'bad',
        )
        return
      }
      setModal({ kind: 'quest', n, replay: quest.status === 'done' })
      return
    }
    const done = profileRef.current.done
    if (n > done + 1) {
      toast(
        n === 11
          ? 'Clear all 10 quests to unlock the Boss.'
          : `Clear Quest ${n - 1} first to unlock this quest.`,
        'bad',
      )
      return
    }
    setModal({ kind: 'quest', n, replay: n <= done })
  }

  function startQuest(n: number) {
    if (configured) {
      const quest = dashboard?.quests[n - 1]
      if (!quest || busyRef.current) return
      const account = userId
      void backendTask(async () => {
        const next = await gameRpc<PlayState>('game_start_quest', {
          p_quest: quest.id,
        })
        if (accountRef.current !== account) return
        setPlay(next)
        playRef.current = next
        setModal(null)
        navigate('/play', { state: { started: true } })
        await updateDashboard(() => fetchDashboard())
      }).catch(() => {})
      return
    }
    const current = profileRef.current
    if ((current.att[n] ?? 0) >= 3) return
    fx('tap')
    const boss = n === 11
    setProfile((prev) => ({
      ...prev,
      att: { ...prev.att, [n]: (prev.att[n] ?? 0) + 1 },
    }))
    setPlay({
      n,
      qs: Array.from(
        { length: boss ? 5 : 3 },
        (_, index) => QUESTIONS[(n * 2 + index) % QUESTIONS.length],
      ),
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
    const exp = first
      ? Math.round((currentProfile.exp + gain) * 10) / 10
      : currentProfile.exp
    const done = first ? n : currentProfile.done
    const level = levelOf(exp)
    const leveled = level > before
    const accessory =
      ACCESSORIES.find((item) => item.level === level)?.name ?? ''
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
    if (configured) {
      void remoteAction('answer', value).catch(() => {})
      return
    }
    const current = playRef.current
    if (!current || current.ans !== null) return
    const question = current.qs[current.i]
    if (question.t === 'sa' && !String(value).trim()) {
      toast('Type an answer first.', 'bad')
      return
    }
    const ok =
      question.t === 'sa'
        ? String(value).trim().toLowerCase() === question.a
        : value === question.a
    const next: PlayState = {
      ...current,
      ans: value,
      ok,
      pick: false,
      hit: false,
    }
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
    if (configured) {
      void remoteAction('next').catch(() => {})
      return
    }
    const current = playRef.current
    if (!current) return
    if (current.h <= 0) return finish(false)
    if (current.i + 1 >= current.qs.length) return finish(true)
    setPlay({
      ...current,
      i: current.i + 1,
      hit: false,
      ans: null,
      ok: null,
      hint: false,
    })
  }

  function pickPower(key: PowerName) {
    if (configured) {
      void remoteAction('pick', key).catch(() => {})
      return
    }
    fx('pu')
    setPlay((current) =>
      current ? { ...current, pu: key, pick: false } : current,
    )
    toast(
      `${key === 'shield' ? 'Shield' : key === 'heal' ? 'Heal' : 'Hint'} saved. Use it any time.`,
      'ok',
    )
  }

  function usePower() {
    if (configured) {
      void remoteAction('use').catch(() => {})
      return
    }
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
    if (busyRef.current) return
    fx('tap')
    setModal({ kind: 'leave' })
  }

  function finishToMap() {
    if (configured && playRef.current?.sessionId && !playRef.current.end) {
      void remoteAction('leave')
        .then(() => {
          if (playRef.current?.end) {
            setPlay(null)
            setModal(null)
            navigate('/quests')
          }
        })
        .catch(() => {})
      return
    }
    fx('tap')
    setModal(null)
    setPlay(null)
    navigate('/quests')
  }

  function toggleEquip(key: EqKey) {
    fx('tap')
    if (configured) {
      void backendTask(() =>
        updateDashboard(() => gameRpc<Dashboard>('game_equip', { p_key: key })),
      ).catch(() => {})
      return
    }
    setProfile((current) => ({
      ...current,
      eq: { ...current.eq, [key]: current.eq[key] ? 0 : 1 },
    }))
  }

  function addDemoQuest(quest: MadeQuest) {
    if (configured) return false
    if (madeRef.current.length >= 10) {
      toast('Chapter 1 already has 10 quests.', 'bad')
      return false
    }
    setMade((list) => [...list, quest])
    toast(`Quest added: ${quest.title}`, 'ok')
    return true
  }

  useLayoutEffect(() => {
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
      if (
        event.target instanceof Element &&
        event.target.matches('input, textarea, select')
      )
        return
      const question = currentPlay.qs[currentPlay.i]
      if (
        currentPlay.ans === null &&
        question.t !== 'sa' &&
        /^[1-4]$/.test(event.key) &&
        Number(event.key) <= question.o.length
      ) {
        // Use the same disabled state as a tap, including options removed by a clue.
        document
          .querySelector<HTMLButtonElement>(
            `button[data-answer-key="${event.key}"]`,
          )
          ?.click()
      } else if (
        currentPlay.ans !== null &&
        !currentPlay.pick &&
        event.key === 'Enter' &&
        !(event.target instanceof Element && event.target.closest('button'))
      ) {
        event.preventDefault()
        nextRef.current()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [location.pathname])

  const value: GameContextValue = {
    dashboard,
    backendLoading: configured && Boolean(userId) && serverQuery.isPending,
    backendError:
      configured && userId && serverQuery.error
        ? serverQuery.error.message
        : null,
    busy,
    retryBackend: () => {
      void serverQuery.refetch()
    },
    joinChapter,
    selectChapter,
    profile: activeProfile,
    theme,
    play,
    glow,
    boardTab,
    made,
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
    shopAction,
    consumeItem: (item) => void remoteAction('item', item).catch(() => {}),
    addDemoQuest,
  }

  return (
    <GameContext.Provider value={value}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div
        key={isLobbyPath(location.pathname) ? '/dashboard' : location.pathname}
        className={isLobbyPath(location.pathname) ? undefined : entrance}
      >
        {children}
      </div>
      <div id="t" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className={cx('toast', item.kind)}>
            {item.message}
          </div>
        ))}
      </div>
      <GameModal
        modal={modal}
        attempts={activeProfile.att}
        quests={dashboard?.quests}
        resultBoss={play?.boss}
        blade={dashboard?.bag?.equipped}
        busy={busy}
        onClose={closeModal}
        onStart={startQuest}
        onDone={finishToMap}
      />
    </GameContext.Provider>
  )
})
