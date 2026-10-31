import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { homeFor } from '../features/game/content'
import { loadProfile } from '../features/game/profile'
import { supabase } from '../lib/supabase'
import { isSchoolEmail, SCHOOL_EMAIL_REQUIRED } from '../features/auth/emailPolicy'

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const exchange = useRef<ReturnType<NonNullable<typeof supabase>['auth']['exchangeCodeForSession']> | null>(null)
  useEffect(() => {
    const code = params.get('code')
    const client = supabase
    const fail = (message: string) => {
      sessionStorage.removeItem('sciq-enrollment')
      navigate(`/auth/error?error_description=${encodeURIComponent(message)}`, { replace: true })
    }
    const providerError = params.get('error_description') || new URLSearchParams(window.location.hash.slice(1)).get('error_description')
    if (providerError) { fail(providerError); return }
    if (!client || !code) { fail('Authentication could not be completed.'); return }
    let active = true
    // React StrictMode re-runs effects; a PKCE code must only be exchanged once.
    exchange.current ??= client.auth.exchangeCodeForSession(code)
    void exchange.current.then(async ({ data, error }) => {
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
      const profile = loadProfile()
      const enrollment = sessionStorage.getItem('sciq-enrollment')
      sessionStorage.removeItem('sciq-enrollment')
      if (profile.role || enrollment) {
        await client.auth.updateUser({
          data: { role: profile.role ?? undefined, ...(enrollment ? { enrollment_code: enrollment } : {}) },
        })
      }
      if (active) navigate(homeFor(profile.role), { replace: true })
    }).catch(() => {
      if (active) fail('Authentication could not be completed. Please try again with your @aup.edu.ph school account.')
    })
    return () => { active = false }
  }, [navigate, params])
  return <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">Completing authentication...</main>
}
