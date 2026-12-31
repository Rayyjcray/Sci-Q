import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { gameRpc } from '../../features/game/backend'

export interface TeacherChapter {
  id: string
  title: string
  campaign: string
  campaignId: string
  owned: boolean
  campaignPublished: boolean
  published: boolean
  questCount: number
}

export function useTeacherChapters() {
  const { session } = useAuth()
  const user = session?.user.id
  const chapters = useQuery({
    queryKey: ['teacher-chapters', user],
    queryFn: () => gameRpc<TeacherChapter[]>('game_teacher_chapters'),
    enabled: Boolean(user),
    refetchOnWindowFocus: false,
    gcTime: 0,
    retry: 1,
  })
  return { user, chapters }
}

// Roster and draft responses are specific to this teacher and chapter.
// Drop them as soon as the screen is left, including on sign-out.
export function useChapterData<T>(
  rpc: 'game_teacher_roster' | 'game_teacher_quests',
  chapter: string,
) {
  const { session } = useAuth()
  return useQuery({
    queryKey: [rpc, session?.user.id, chapter],
    queryFn: () => gameRpc<T>(rpc, { p_chapter: chapter }),
    enabled: Boolean(session),
    gcTime: 0,
    retry: 1,
    refetchInterval: rpc === 'game_teacher_roster' ? 30000 : false,
    refetchOnWindowFocus: rpc === 'game_teacher_roster',
  })
}
