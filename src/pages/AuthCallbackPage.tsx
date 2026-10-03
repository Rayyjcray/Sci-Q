import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { homeFor } from '../features/game/content'
import { loadProfile } from '../features/game/profile'
import { supabase } from '../lib/supabase'

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  useEffect(() => {
    const code = params.get('code')
    if (!supabase || !code) { navigate('/auth/error?error_description=Authentication could not be completed.', { replace: true }); return }
    void supabase.auth.exchangeCodeForSession(code).then(({ error }) => navigate(error ? `/auth/error?error_description=${encodeURIComponent(error.message)}` : homeFor(loadProfile().role), { replace: true }))
  }, [navigate, params])
  return <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">Completing authentication...</main>
}
