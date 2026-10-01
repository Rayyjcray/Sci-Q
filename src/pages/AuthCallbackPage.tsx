import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  useEffect(() => {
    const code = params.get('code')
    if (!supabase || !code) { navigate('/auth/error?error_description=Authentication could not be completed.', { replace: true }); return }
    void supabase.auth.exchangeCodeForSession(code).then(({ error }) => navigate(error ? `/auth/error?error_description=${encodeURIComponent(error.message)}` : '/dashboard', { replace: true }))
  }, [navigate, params])
  return <main className="center-page">Completing authentication...</main>
}
