import { isLobbyPath } from '../../features/game/lobbyRoutes'
import { Outlet, useLocation } from 'react-router-dom'
import { GameProvider } from '../../features/game/GameProvider'
import { AppVersion } from '../ui/AppVersion'
import { memo } from 'react'

export function RootLayout() {
  const { pathname } = useLocation()
  return (
    <Page pathname={pathname.startsWith('/admin/') ? '/admin' : pathname} />
  )
}

// The outlet still follows the router. The admin tabs share one page entrance,
// scroll position and game context, including when the URL filter changes.
const Page = memo(function Page({ pathname }: { pathname: string }) {
  return (
    <GameProvider location={{ pathname }}>
      <Outlet />
      {!isLobbyPath(pathname) &&
        pathname !== '/play' &&
        !pathname.startsWith('/admin') && <AppVersion />}
    </GameProvider>
  )
})
