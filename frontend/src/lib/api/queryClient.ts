/** Shared React Query client + stable query keys (caching & request dedup). */
import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './http'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        // Never retry a 4xx (auth, validation, locked mission); retry transient errors twice.
        if (error instanceof ApiError && !error.isRetryable) return false
        return failureCount < 2
      },
    },
    mutations: { retry: false },
  },
})

export const queryKeys = {
  session: ['session'] as const,
  dashboard: ['dashboard'] as const,
  mission: (slug: string) => ['mission', slug] as const,
  gitProgress: ['git-progress'] as const,
}
