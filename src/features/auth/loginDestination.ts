import { lobbyRoutes, masterRoutes } from '../game/lobbyRoutes'
import { homeFor, type Role } from '../game/content'

const adminPaths = [
  '/admin',
  '/admin/accounts',
  '/admin/audit',
  '/admin/campaigns',
]

// Keep the callback URL fixed for Supabase. A pending Google sign-in belongs
// only to this tab and must not carry over to a later sign-in attempt.
export function clearPendingLogin() {
  sessionStorage.removeItem('sciq-next')
  sessionStorage.removeItem('sciq-enrollment')
}

// Resume only known routes belonging to the account's server-assigned role.
// Rebuild the route from the filters our dashboards actually use.
export function loginDestination(role: Role, next: string | null) {
  if (!next) return homeFor(role)
  const [path, search] = next.split('?', 2)
  const params = new URLSearchParams(search)
  if (role === 'super_admin' && adminPaths.includes(path)) {
    return path === '/admin/accounts' && params.get('tests') === '1'
      ? '/admin/accounts?tests=1'
      : path
  }
  if (role !== 'student' && Object.hasOwn(masterRoutes, path)) {
    const chapter = params.get('chapter')
    return chapter && /^[\w-]{1,64}$/.test(chapter)
      ? path + '?chapter=' + chapter
      : path
  }
  if (
    role === 'student' &&
    (Object.hasOwn(lobbyRoutes, path) || path === '/play')
  )
    return path
  return homeFor(role)
}
