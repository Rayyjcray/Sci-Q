import { AppProviders } from './providers.tsx'
import { RouterProvider } from 'react-router-dom'
import { router } from './routes.tsx'

function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  )
}

export default App
