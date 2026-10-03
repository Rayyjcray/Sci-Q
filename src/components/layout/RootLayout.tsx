import { Outlet } from 'react-router-dom'
import { GameProvider } from '../../features/game/GameProvider'

export function RootLayout() {
  return (
    <GameProvider>
      <Outlet />
    </GameProvider>
  )
}
