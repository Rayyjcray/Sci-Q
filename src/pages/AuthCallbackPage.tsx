import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    let isMounted = true

    async function completeAuthentication() {
      const oauthError =
        searchParams.get('error_description') ??
        searchParams.get('error')

      if (oauthError) {
        navigate(
          `/auth/error?error_description=${encodeURIComponent(oauthError)}`,
          { replace: true },
        )
        return
      }

      const code = searchParams.get('code')

      if (!code) {
        navigate(
          `/auth/error?error_description=${encodeURIComponent(
            'No authentication code was returned.',
          )}`,
          { replace: true },
        )
        return
      }

      const { error } = await supabase.auth.exchangeCodeForSession(code)

      if (error) {
        navigate(
          `/auth/error?error_description=${encodeURIComponent(error.message)}`,
          { replace: true },
        )
        return
      }

      if (isMounted) {
        navigate('/dashboard', { replace: true })
      }
    }

    void completeAuthentication()

    return () => {
      isMounted = false
    }
  }, [navigate, searchParams])

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <section className="rounded-2xl bg-white p-8 text-center shadow">
        <p className="text-slate-600">
          Completing Google authentication...
        </p>
      </section>
    </main>
  )
}