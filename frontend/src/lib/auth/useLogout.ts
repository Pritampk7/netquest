import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api } from '@/lib/api'
import { useAuthStore } from './authStore'

/** Ends the session, clears all cached data, and returns to the login screen. */
export function useLogout() {
  const reset = useAuthStore((s) => s.reset)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: () => api.logout(),
    onSettled: () => {
      reset()
      queryClient.clear()
      navigate('/login', { replace: true })
    },
  })
}
