import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { gameRpc } from '../../features/game/backend'
import { supabase } from '../../lib/supabase'

export const roles = {
  student: 'Student',
  quest_master: 'Quest Master',
  super_admin: 'Super Admin',
}

export type Account = {
  id: string
  name: string
  email: string
  role: keyof typeof roles
  test: boolean
  created: string
}

export type Page<T> = { total: number; rows: T[] }

export function useAdminQuery<T>(
  rpc: string,
  args: Record<string, unknown> = {},
) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['admin', session?.user.id, rpc, args],
    queryFn: () => gameRpc<T>(rpc, args),
    enabled: Boolean(session),
    retry: false,
    gcTime: 0,
  })
}

export function useRefreshAdmin() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: ['admin'] })
}

export async function createTestAccount(body: {
  name: string
  email: string
  role: string
  password: string
}) {
  if (!supabase) throw new Error('Sign in to create test accounts.')
  const { data, error } = await supabase.functions.invoke(
    'create-test-account',
    { body },
  )
  if (error) {
    const response = error.context
    const detail =
      response instanceof Response
        ? await response.json().catch(() => null)
        : null
    throw new Error(
      detail?.error ||
        'Could not create the test account. Check the connection and Edge Function setup.',
    )
  }
  return data.email as string
}
