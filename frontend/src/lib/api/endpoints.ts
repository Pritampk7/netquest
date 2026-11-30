/** Typed API surface. One function per backend endpoint. */
import type {
  AuthResponse,
  DashboardResponse,
  MissionDetail,
  SubmitResponse,
} from '@/types/domain'
import { http } from './http'

export const api = {
  csrf: () => http<{ csrfToken: string }>('/auth/csrf/'),

  me: () => http<AuthResponse>('/auth/me/'),

  register: (name: string, email: string, password: string) =>
    http<AuthResponse>('/auth/register/', { method: 'POST', body: { name, email, password } }),

  login: (email: string, password: string) =>
    http<AuthResponse>('/auth/login/', { method: 'POST', body: { email, password } }),

  logout: () => http<AuthResponse>('/auth/logout/', { method: 'POST', body: {} }),

  dashboard: () => http<DashboardResponse>('/dashboard/'),

  mission: (slug: string) => http<MissionDetail>(`/missions/${slug}/`),

  /**
   * Submit a solution. Today the backend grades synchronously; the mission
   * feature's useSubmission hook wraps this so a future job-queue (submit +
   * poll) can slot in without changing any UI.
   */
  submit: (slug: string, code: string) =>
    http<SubmitResponse>(`/missions/${slug}/submit/`, {
      method: 'POST',
      body: { code, submission: code },
    }),
}

export type Api = typeof api
