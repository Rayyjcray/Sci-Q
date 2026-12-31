import { createBrowserRouter } from 'react-router-dom'
import { QuestMasterDashboard } from '../pages/teacher/QuestMasterDashboard'
import { RequireRole } from '../components/layout/RequireRole'
import { RootLayout } from '../components/layout/RootLayout'
import { AuthCallbackPage } from '../pages/AuthCallbackPage'
import { AuthErrorPage } from '../pages/AuthErrorPage'
import { LandingPage } from '../pages/LandingPage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { lobbyRoutes } from '../features/game/lobbyRoutes'
import { PlayPage } from '../pages/student/PlayPage'
import { CreateQuestPage } from '../pages/teacher/CreateQuestPage'
import { RosterPage } from '../pages/teacher/RosterPage'
import { StudentDashboardPage } from '../pages/student/StudentDashboardPage'
import { SettingsPage } from '../pages/teacher/SettingsPage'
import { ChapterAccessPage } from '../pages/teacher/ChapterAccessPage'

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    hydrateFallbackElement: (
      <main className="grid min-h-screen place-items-center" role="status">
        Loading Sci-Q…
      </main>
    ),
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
      { path: '/auth/error', element: <AuthErrorPage /> },
      {
        element: <RequireRole role="student" />,
        children: [
          { path: '/play', element: <PlayPage /> },
          ...Object.entries(lobbyRoutes).map(([path, panel]) => ({
            path,
            element: <StudentDashboardPage panel={panel} />,
          })),
        ],
      },
      {
        element: <RequireRole role="master" />,
        children: [
          {
            element: <QuestMasterDashboard />,
            children: [
              { path: '/class', element: <RosterPage /> },
              { path: '/class/chapters', element: <ChapterAccessPage /> },
              { path: '/class/new', element: <CreateQuestPage /> },
              { path: '/class/settings', element: <SettingsPage /> },
            ],
          },
        ],
      },
      {
        element: <RequireRole role="super_admin" />,
        children: [
          {
            path: '/admin/:section?',
            lazy: async () => ({
              Component: (await import('../pages/admin/AdminPage')).AdminPage,
            }),
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
