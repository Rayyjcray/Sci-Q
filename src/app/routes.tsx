import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { RequireRole } from '../components/layout/RequireRole'
import { RootLayout } from '../components/layout/RootLayout'
import { AuthCallbackPage } from '../pages/AuthCallbackPage'
import { AuthErrorPage } from '../pages/AuthErrorPage'
import { LandingPage } from '../pages/LandingPage'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { AvatarPage } from '../pages/student/AvatarPage'
import { SettingsPage } from '../pages/student/SettingsPage'
import { LeaderboardPage } from '../pages/student/LeaderboardPage'
import { PlayPage } from '../pages/student/PlayPage'
import { QuestMapPage } from '../pages/student/QuestMapPage'
import { StudentDashboardPage } from '../pages/student/StudentDashboardPage'
import { ChapterAccessPage } from '../pages/teacher/ChapterAccessPage'
import { CreateQuestPage } from '../pages/teacher/CreateQuestPage'
import { RosterPage } from '../pages/teacher/RosterPage'

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
      { path: '/auth/error', element: <AuthErrorPage /> },
      {
        element: <RequireRole role="student" />,
        children: [
          { path: '/play', element: <PlayPage /> },
          {
            element: <AppShell />,
            children: [
              { path: '/dashboard', element: <StudentDashboardPage /> },
              { path: '/quests', element: <QuestMapPage /> },
              { path: '/leaderboard', element: <LeaderboardPage /> },
              { path: '/avatar', element: <AvatarPage /> },
              { path: '/inventory', element: <AvatarPage /> },
              { path: '/settings', element: <SettingsPage /> },
            ],
          },
        ],
      },
      {
        element: <RequireRole role="master" />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: '/class', element: <RosterPage /> },
              { path: '/class/new', element: <CreateQuestPage /> },
              { path: '/class/chapters', element: <ChapterAccessPage /> },
              { path: '/class/settings', element: <SettingsPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
