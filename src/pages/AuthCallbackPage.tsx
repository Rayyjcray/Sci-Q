import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  clearPendingLogin,
  loginDestination,
} from '../features/auth/loginDestination'
import {
  fetchDashboard,
  gameRpc,
  type Dashboard,
} from '../features/game/backend'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import {
  isSchoolEmail,
  SCHOOL_EMAIL_REQUIRED,
} from '../features/auth/emailPolicy'

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const exchange = useRef<ReturnType<
    NonNullable<typeof supabase>['auth']['exchangeCodeForSession']
  > | null>(null)
  useEffect(() => {
    const code = params.get('code')
    const client = supabase
    const fail = (message: string) => {
      clearPendingLogin()
      navigate(`/auth/error?error_description=${encodeURIComponent(message)}`, {
        replace: true,
      })
    }
    const providerError =
      params.get('error_description') ||
      new URLSearchParams(window.location.hash.slice(1)).get(
        'error_description',
      )
    if (providerError) {
      fail(providerError)
      return
    }
    if (!client || !code) {
      fail('Authentication could not be completed.')
      return
    }
    let active = true
    // React StrictMode re-runs effects; a PKCE code must only be exchanged once.
    exchange.current ??= client.auth.exchangeCodeForSession(code)
    void exchange.current
      .then(async ({ data, error }) => {
        if (!active) return
        if (error) {
          fail(error.message)
          return
        }
        if (!isSchoolEmail(data.session?.user.email)) {
          try {
            await client.auth.signOut({ scope: 'local' })
          } catch {
            // The provider already denies access; still explain the domain requirement.
          }
          if (active) fail(SCHOOL_EMAIL_REQUIRED)
          return
        }
        const next = sessionStorage.getItem('sciq-next')
        const enrollment =
          sessionStorage.getItem('sciq-enrollment') ||
          (data.user?.user_metadata.enrollment_code as string | undefined)
        clearPendingLogin()
        let dashboard = await fetchDashboard()
        if (
          dashboard.role === 'student' &&
          typeof enrollment === 'string' &&
          enrollment.trim()
        ) {
          dashboard = await gameRpc<Dashboard>('game_join_chapter', {
            p_code: enrollment,
          })
          await client.auth.updateUser({ data: { enrollment_code: null } })
        }
        if (active) {
          await queryClient.cancelQueries({ queryKey: ['game', data.user.id] })
          queryClient.setQueryData(['game', data.user.id], dashboard)
          navigate(loginDestination(dashboard.role, next), { replace: true })
        }
      })
      .catch((error: unknown) => {
        if (active)
          fail(
            error instanceof Error
              ? error.message
              : 'Authentication could not be completed. Please try again with your @aup.edu.ph school account.',
          )
      })
    return () => {
      active = false
    }
  }, [navigate, params, queryClient])
  return (
    <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">
      Completing authentication...
    </main>
  )
}
