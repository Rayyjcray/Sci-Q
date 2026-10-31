import type { Eq, Role } from './content'

export interface Profile {
  role: Role | null
  name: string
  email: string
  exp: number
  done: number
  att: Record<string, number>
  eq: Eq
  theme: 'light' | 'dark' | null
  mute: boolean
}

const KEY = 'sciq'

export function emptyProfile(): Profile {
  return {
    role: null,
    name: '',
    email: '',
    exp: 0,
    done: 0,
    att: {},
    eq: { hat: 1, gl: 0, cape: 0 },
    theme: null,
    mute: false,
  }
}

export function loadProfile(): Profile {
  const base = emptyProfile()
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Profile>
    const role = raw.role === 'student' || raw.role === 'master' ? raw.role : null
    const theme = raw.theme === 'dark' || raw.theme === 'light' ? raw.theme : null
    return {
      role,
      name: typeof raw.name === 'string' ? raw.name : '',
      email: typeof raw.email === 'string' ? raw.email : '',
      exp: typeof raw.exp === 'number' ? raw.exp : 0,
      done: typeof raw.done === 'number' ? raw.done : 0,
      mute: Boolean(raw.mute),
      theme,
      att: raw.att && typeof raw.att === 'object' ? raw.att : {},
      eq: {
        hat: raw.eq ? (raw.eq.hat ? 1 : 0) : base.eq.hat,
        gl: raw.eq?.gl ? 1 : 0,
        cape: raw.eq?.cape ? 1 : 0,
      },
    }
  } catch {
    return base
  }
}

export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile))
  } catch {
    /* ignore private-mode storage failures */
  }
}
