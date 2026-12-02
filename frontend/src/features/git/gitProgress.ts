/**
 * Git-track progress. Stored locally for this V1 (per browser); a later pass
 * syncs completions to the backend so Git XP counts on the dashboard/leaderboard.
 */
import { LEVELS } from './levels'

const KEY = 'netquest.git.completed'

export function getCompleted(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

export function markCompleted(id: string): void {
  try {
    const set = getCompleted()
    set.add(id)
    localStorage.setItem(KEY, JSON.stringify([...set]))
  } catch {
    /* storage unavailable — progress just won't persist this session */
  }
}

/** A level is unlocked if it's the first, or the previous level is complete. */
export function isUnlocked(index: number, completed: Set<string>): boolean {
  if (index <= 0) return true
  return completed.has(LEVELS[index - 1].id)
}

export function earnedXp(completed: Set<string>): number {
  return LEVELS.filter((l) => completed.has(l.id)).reduce((sum, l) => sum + l.xp, 0)
}
