import { api } from '@/lib/api'
import type { AuthUser } from '@/types/domain'

/** Ensure the CSRF cookie is set, then resolve the current signed-in user (or null). */
export async function fetchSession(): Promise<AuthUser | null> {
  await api.csrf()
  const res = await api.me()
  return res.authenticated && res.user ? res.user : null
}
