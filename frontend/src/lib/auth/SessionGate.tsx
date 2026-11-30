import { useEffect, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/api'
import { LoadingScreen, ErrorScreen } from '@/ui/Screen'
import { fetchSession } from './session'
import { useAuthStore } from './authStore'

/**
 * Bootstraps the session once before the app renders routes. While the session
 * is resolving the whole app shows a loading screen; a failure (API down) shows
 * a retryable error. Mutations update the store directly, so this never refetches
 * during normal use.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const setSession = useAuthStore((s) => s.setSession)
  const query = useQuery({
    queryKey: queryKeys.session,
    queryFn: fetchSession,
    staleTime: Infinity,
  })

  useEffect(() => {
    if (query.isSuccess) setSession(query.data)
  }, [query.isSuccess, query.data, setSession])

  if (query.isPending) return <LoadingScreen />
  if (query.isError) {
    const message = query.error instanceof Error ? query.error.message : 'Could not reach the API.'
    return <ErrorScreen message={message} onRetry={() => void query.refetch()} />
  }
  return <>{children}</>
}
