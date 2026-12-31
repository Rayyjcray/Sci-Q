import { isLobbyPath } from '../../features/game/lobbyRoutes'
import { Outlet, useLocation } from 'react-router-dom'
import { GameProvider } from '../../features/game/GameProvider'
import { AppVersion } from '../ui/AppVersion'

export function RootLayout() {
  const { pathname } = useLocation()
  return (
    <GameProvider>
      <Outlet />
      {!isLobbyPath(pathname) &&
        pathname !== '/play' &&
        !pathname.startsWith('/admin') && <AppVersion />}
    </GameProvider>
  )
}
