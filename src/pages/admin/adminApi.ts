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

type AdminQuery =
  'admin_overview' | 'admin_activity' | 'admin_accounts' | 'admin_campaigns'

export function useAdminQuery<T>(
  rpc: AdminQuery,
  args: Record<string, unknown> = {},
) {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['admin', session?.user.id, rpc, args],
    queryFn: () => gameRpc<T>(rpc, args),
    enabled: Boolean(session),
    retry: false,
    staleTime: 60_000,
    gcTime: 120_000,
  })
}

export function useRefreshAdmin() {
  const client = useQueryClient()
  const { session } = useAuth()
  return (
    resource: 'admin_accounts' | 'admin_campaigns' | 'admin_activity',
  ) => {
    const scope = ['admin', session?.user.id]
    // A refresh from a later audit page returns to the latest events.
    if (resource === 'admin_activity') {
      return client.invalidateQueries({
        queryKey: [...scope, resource],
        refetchType: 'none',
      })
    }
    return client.invalidateQueries({
      queryKey: scope,
      predicate: ({ queryKey }) =>
        queryKey[2] === resource ||
        queryKey[2] === 'admin_activity' ||
        queryKey[2] === 'admin_overview',
    })
  }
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
