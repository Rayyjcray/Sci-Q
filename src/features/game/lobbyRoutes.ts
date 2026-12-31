// These deep links share the Journey scene and open a panel over it.
export const lobbyRoutes = {
  '/dashboard': null,
  '/hero': 'hero',
  '/leaderboard': 'leaderboard',
  '/inventory': 'inventory',
  '/avatar': 'inventory',
  '/quests': 'quests',
  '/shop': 'shop',
  '/settings': 'profile',
} as const

export type LobbyPanel = (typeof lobbyRoutes)[keyof typeof lobbyRoutes]

export function isLobbyPath(path: string) {
  return Object.hasOwn(lobbyRoutes, path)
}
