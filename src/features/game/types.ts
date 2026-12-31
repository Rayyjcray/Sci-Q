import type { ShopAction } from './shop'
import type { EqKey, PowerName, Question, Role } from './content'
import type { Profile } from './profile'
import type { SoundName } from './sound'
import type { Dashboard } from './backend'

export type ModalState =
  | { kind: 'forgot' }
  | { kind: 'quest'; n: number; replay: boolean }
  | { kind: 'leave' }
  | {
      kind: 'result'
      win: boolean
      gain: number
      gold?: number
      gems?: number
      first: boolean
      n: number
      leveled: boolean
      level: number
      accessory: string
      attemptsLeft: number
    }
  | null

export interface PlayState {
  deadline?: string | null
  sessionId?: string
  version?: number
  title?: string
  boss?: boolean
  maxHearts?: number
  hintLetter?: string
  hiddenOptions?: number[]
  result?: Extract<ModalState, { kind: 'result' }>
  n: number
  qs: Question[]
  i: number
  h: number
  st: number
  pu: PowerName | null
  sh: boolean
  ans: number | string | null
  ok: boolean | null
  hint: boolean
  pick: boolean
  end: boolean
  hit: boolean
}

export interface MadeQuest {
  title: string
  type: string
  difficulty: string
}

export interface QuestDraft {
  type: string
  diff: 'Easy' | 'Medium' | 'Hard'
  att: number
  time: string
  fb: boolean
  npc: 'Slime' | 'Golem' | 'Wisp'
}

export interface GameContextValue {
  dashboard: Dashboard | null
  backendLoading: boolean
  backendError: string | null
  busy: boolean
  retryBackend: () => void
  joinChapter: (code: string) => Promise<void>
  selectChapter: (id: string) => Promise<void>
  profile: Profile
  theme: 'light' | 'dark'
  play: PlayState | null
  glow: number
  boardTab: 'c' | 'o'
  made: MadeQuest[]
  draft: QuestDraft
  fx: (kind: SoundName) => void
  toast: (message: string, kind?: 'ok' | 'bad') => void
  toggleTheme: () => void
  toggleMute: () => void
  remember: (role: Role, name: string, email?: string) => void
  enter: (role: Role, name: string, email?: string) => void
  logout: () => Promise<void>
  openQuest: (n: number) => void
  startQuest: (n: number) => void
  answer: (value: number | string) => void
  nextQuestion: () => void
  pickPower: (key: PowerName) => void
  usePower: () => void
  requestLeave: () => void
  closeModal: () => void
  finishToMap: () => void
  openForgot: () => void
  setBoardTab: (tab: 'c' | 'o') => void
  toggleEquip: (key: EqKey) => void
  shopAction: (item: ShopAction) => Promise<void>
  consumeItem: (item: 'potion' | 'leaf') => void
  updateDraft: (patch: Partial<QuestDraft>) => void
  addQuest: (title: string) => boolean
}
