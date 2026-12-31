import type { Bag } from './shop'
import { supabase } from '../../lib/supabase'
import type { EqKey, Role } from './content'
import type { PlayState } from './types'

export interface Chapter {
  id: string
  title: string
  totalXp: number
}
export interface Quest {
  id: string
  title: string
  boss: boolean
  xp: number
  maxAttempts: number
  attempts: number
  questionCount: number
  supported: boolean
  status: 'done' | 'now' | 'lock'
}
export interface InventoryItem {
  id: string
  key: EqKey
  name: string
  level: number
  owned: boolean
  equipped: boolean
}
export interface Ranking {
  id: string
  name: string
  score: number
  rank: number
  you: boolean
}
export interface Dashboard {
  userId: string
  name: string
  role: Role
  exp: number
  theme: 'light' | 'dark' | null
  mute: boolean
  chapterId: string | null
  chapters: Chapter[]
  quests: Quest[]
  chapterXp: number
  inventory: InventoryItem[]
  bag?: Bag
  leaderboard: Ranking[]
  overall: Ranking[]
  play: PlayState | null
}

export async function gameRpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  if (!supabase) throw new Error('Sign in to connect your game.')
  const { data, error } = await supabase.rpc(name, args)
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') {
      throw new Error(
        'Your game is not ready yet. Ask your administrator to finish the dashboard database setup.',
      )
    }
    throw new Error(error.message)
  }
  return data as T
}

export const fetchDashboard = (chapter?: string) =>
  gameRpc<Dashboard>('game_dashboard', chapter ? { p_chapter: chapter } : {})
