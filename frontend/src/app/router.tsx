/**
 * Route table. Every page is lazily loaded so it ships as its own chunk and the
 * initial bundle stays small — the dashboard loads without the mission editor,
 * the leaderboard without the dashboard, and so on. Protected pages get their
 * Suspense + error boundary from AppLayout (around the Outlet); the public auth
 * pages get theirs here.
 */
import { Suspense, lazy, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from '@/lib/auth/RequireAuth'
import { RouteFallback } from '@/ui/RouteFallback'
import { AppLayout } from './AppLayout'

const AuthPage = lazy(() =>
  import('@/features/auth/AuthPage').then((m) => ({ default: m.AuthPage })),
)
const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const PathPage = lazy(() =>
  import('@/features/learning/PathPage').then((m) => ({ default: m.PathPage })),
)
const TrackPage = lazy(() =>
  import('@/features/learning/TrackPage').then((m) => ({ default: m.TrackPage })),
)
const MissionPage = lazy(() =>
  import('@/features/mission/MissionPage').then((m) => ({ default: m.MissionPage })),
)
const SkillsPage = lazy(() =>
  import('@/features/skills/SkillsPage').then((m) => ({ default: m.SkillsPage })),
)
const GitTrackPage = lazy(() =>
  import('@/features/git/GitTrackPage').then((m) => ({ default: m.GitTrackPage })),
)
const GitLevelPage = lazy(() =>
  import('@/features/git/GitLevelPage').then((m) => ({ default: m.GitLevelPage })),
)
const LeaderboardPage = lazy(() =>
  import('@/features/leaderboard/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })),
)

/** Wrap a public page in its own Suspense boundary. */
function publicPage(node: ReactNode): ReactNode {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={publicPage(<AuthPage mode="login" />)} />
      <Route path="/register" element={publicPage(<AuthPage mode="register" />)} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="path" element={<PathPage />} />
          <Route path="path/:track" element={<TrackPage />} />
          <Route path="mission/:slug" element={<MissionPage />} />
          <Route path="git" element={<GitTrackPage />} />
          <Route path="git/:levelId" element={<GitLevelPage />} />
          <Route path="skills" element={<SkillsPage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
