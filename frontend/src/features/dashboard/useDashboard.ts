/**
 * One query powers the home, the learning path, the track view, skills and the
 * leaderboard. React Query dedupes and caches it, so navigating between those
 * screens never refetches within the stale window.
 */
import { useQuery } from '@tanstack/react-query'
import { api, queryKeys } from '@/lib/api'

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => api.dashboard(),
  })
}

export function greeting(now = new Date()): string {
  const h = now.getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}
