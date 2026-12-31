import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { homeFor, type Role } from '../../features/game/content'
import { useGame } from '../../features/game/useGame'
import { isSupabaseConfigured } from '../../lib/env'
import { loginDestination } from '../../features/auth/loginDestination'
import { isSchoolEmail } from '../../features/auth/emailPolicy'
import { getCharacter } from '../../features/game/characters/character'
import { CharacterSetupPage } from '../../pages/student/CharacterSetupPage'

function Loading() {
  return (
    <main className="grid min-h-screen place-items-center bg-paper p-6 text-ink">
      Loading your quest...
    </main>
  )
}

export function RequireRole({ role }: { role: Role }) {
  const { session, loading } = useAuth()
  const { profile, backendLoading, backendError, retryBackend, logout } =
    useGame()
  const location = useLocation()

  if (isSupabaseConfigured() && loading) return <Loading />
  const authed = isSupabaseConfigured()
    ? Boolean(session)
    : Boolean(profile.role) && isSchoolEmail(profile.email)
  if (!authed) {
    const next = encodeURIComponent(
      loginDestination(role, location.pathname + location.search),
    )
    return <Navigate to={`/login?role=${role}&next=${next}`} replace />
  }
  if (backendLoading) return <Loading />
  if (backendError)
    return (
      <main className="auth gap" id="main">
        <h1>Unable to load your game</h1>
        <p role="alert">{backendError}</p>
        <div className="row">
          <button className="btn pri" type="button" onClick={retryBackend}>
            Try again
          </button>
          <button className="btn" type="button" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </main>
    )
  if (!profile.role) return <Loading />
  if (
    profile.role !== role &&
    !(role === 'master' && profile.role === 'super_admin')
  )
    return <Navigate to={homeFor(profile.role)} replace />
  if (
    role === 'student' &&
    session &&
    !getCharacter(session.user.user_metadata.character)
  )
    return <CharacterSetupPage key={session.user.id} />
  return <Outlet />
}
