import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from '@/lib/auth/RequireAuth'
import { AppLayout } from './AppLayout'
import { AuthPage } from '@/features/auth/AuthPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { PathPage } from '@/features/learning/PathPage'
import { TrackPage } from '@/features/learning/TrackPage'
import { MissionPage } from '@/features/mission/MissionPage'
import { SkillsPage } from '@/features/skills/SkillsPage'
import { LeaderboardPage } from '@/features/leaderboard/LeaderboardPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="path" element={<PathPage />} />
          <Route path="path/:track" element={<TrackPage />} />
          <Route path="mission/:slug" element={<MissionPage />} />
          <Route path="skills" element={<SkillsPage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
