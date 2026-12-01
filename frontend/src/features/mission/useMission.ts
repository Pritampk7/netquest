/** Loads a mission's full detail (lesson, challenge, starter code, rubric). */
import { useQuery } from '@tanstack/react-query'
import { api, queryKeys } from '@/lib/api'

export function useMission(slug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.mission(slug ?? ''),
    queryFn: () => api.mission(slug as string),
    enabled: Boolean(slug),
  })
}
