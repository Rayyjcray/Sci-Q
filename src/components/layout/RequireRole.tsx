import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { homeFor, type Role } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { isSupabaseConfigured } from '../../lib/env'
import { isSchoolEmail } from '../../features/auth/emailPolicy'

function Loading() {
  return <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">Loading your quest...</main>
}

export function RequireRole({ role }: { role: Role }) {
  const { session, loading } = useAuth()
  const { profile } = useGame()
  const location = useLocation()

  if (isSupabaseConfigured() && loading) return <Loading />
  const authed = isSupabaseConfigured() ? Boolean(session) : Boolean(profile.role) && isSchoolEmail(profile.email)
  if (!authed) {
    const next = encodeURIComponent(location.pathname)
    return <Navigate to={`/login?role=${role}&next=${next}`} replace />
  }
  if (!profile.role) return <Loading />
  if (profile.role !== role) return <Navigate to={homeFor(profile.role)} replace />
  return <Outlet />
}
