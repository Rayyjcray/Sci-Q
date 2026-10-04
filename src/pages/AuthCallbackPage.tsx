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
    const client = supabase
    if (!client || !code) { navigate('/auth/error?error_description=Authentication could not be completed.', { replace: true }); return }
    void client.auth.exchangeCodeForSession(code).then(async ({ error }) => {
      if (error) {
        navigate(`/auth/error?error_description=${encodeURIComponent(error.message)}`, { replace: true })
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
      navigate(homeFor(profile.role), { replace: true })
    })
  }, [navigate, params])
  return <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">Completing authentication...</main>
}
