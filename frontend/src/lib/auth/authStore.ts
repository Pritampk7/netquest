/** Session state (Zustand). The source of truth for "who is signed in". */
import { create } from 'zustand'
import type { AuthUser } from '@/types/domain'

export type SessionStatus = 'unknown' | 'authenticated' | 'anonymous'

interface AuthState {
  status: SessionStatus
  user: AuthUser | null
  /** Set the signed-in user (or null to mark the session anonymous). */
  setSession: (user: AuthUser | null) => void
  /** Clear on logout. */
  reset: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'unknown',
  user: null,
  setSession: (user) => set({ user, status: user ? 'authenticated' : 'anonymous' }),
  reset: () => set({ user: null, status: 'anonymous' }),
}))
