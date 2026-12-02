/** Typed API surface. One function per backend endpoint. */
import type {
  AuthResponse,
  DashboardResponse,
  MissionDetail,
  SubmissionJob,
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
   * Submit a solution for grading. Returns a job: either already 'done' with the
   * full result (eager/inline grading) or 'queued' to be polled via
   * submissionStatus. The useSubmission hook handles both shapes.
   */
  submit: (slug: string, code: string) =>
    http<SubmissionJob>(`/missions/${slug}/submit/`, {
      method: 'POST',
      body: { code, submission: code },
    }),

  /** Poll a submission's grading state; carries the full result once 'done'. */
  submissionStatus: (submissionId: number) =>
    http<SubmissionJob>(`/submissions/${submissionId}/`),
}

export type Api = typeof api
