import { homeFor, type Role } from '../game/content'

// Resume only known routes belonging to the account's server-assigned role.
// Missing or obsolete destinations (such as /quest) return to the dashboard.
export function loginDestination(role: Role, next: string | null) {
  const paths =
    role === 'master'
      ? ['/class', '/class/chapters', '/class/new', '/class/settings']
      : [
          '/dashboard',
          '/quests',
          '/play',
          '/leaderboard',
          '/avatar',
          '/inventory',
          '/settings',
        ]
  return next && paths.includes(next) ? next : homeFor(role)
}
