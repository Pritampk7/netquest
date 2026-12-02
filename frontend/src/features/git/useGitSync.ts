/**
 * Server sync for the Git track. Progress and XP live on the backend so Git
 * completions count on the dashboard and leaderboard; localStorage is kept as an
 * offline-friendly cache.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, queryKeys } from '@/lib/api'
import { markCompleted } from './gitProgress'

export function useGitProgress() {
  return useQuery({
    queryKey: queryKeys.gitProgress,
    queryFn: () => api.gitProgress(),
    staleTime: 30_000,
  })
}

export function useCompleteGitLevel() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (levelId: string) => api.gitComplete(levelId),
    onSuccess: (res, levelId) => {
      markCompleted(levelId) // keep the local cache in step
      queryClient.setQueryData(queryKeys.gitProgress, res.progress)
      // XP, streak, skills and the leaderboard all changed.
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
    },
  })
}
