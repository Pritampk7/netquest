/**
 * The leaderboard: a podium for the top three, then the full ranked list with
 * the current learner highlighted. From the cached /dashboard/ query.
 */
import { Crown } from 'lucide-react'
import { useDashboard } from '@/features/dashboard/useDashboard'
import type { LeaderboardRow } from '@/types/domain'
import styles from './LeaderboardPage.module.css'

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'NQ'
  )
}

function Podium({ rows }: { rows: LeaderboardRow[] }) {
  // Visual order: 2nd, 1st, 3rd.
  const order = [rows[1], rows[0], rows[2]].filter(Boolean)
  return (
    <div className={styles.podium}>
      {order.map((row) => (
        <div
          key={row.rank}
          className={`${styles.pillar} ${styles[`p${row.rank}`]} ${
            row.is_current_user ? styles.pillarMe : ''
          }`}
        >
          {row.rank === 1 && <Crown size={20} className={styles.crown} />}
          <div className={styles.avatar}>{initials(row.name)}</div>
          <span className={styles.pName}>
            {row.name}
            {row.is_current_user && <em> · you</em>}
          </span>
          <span className={styles.pXp}>{row.xp.toLocaleString()} XP</span>
          <div className={styles.block}>
            <span className={styles.pRank}>{row.rank}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

export function LeaderboardPage() {
  const { data, isLoading, isError, error, refetch } = useDashboard()

  if (isLoading) return <div className={styles.state}>Loading the leaderboard…</div>
  if (isError || !data)
    return (
      <div className={styles.state}>
        <p>{error instanceof Error ? error.message : 'Could not load the leaderboard.'}</p>
        <button type="button" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    )

  const rows = data.leaderboard
  const top3 = rows.slice(0, 3)
  const rest = rows.slice(3)

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <span className={styles.eyebrow}>Learn together</span>
        <h1 className={styles.title}>Leaderboard</h1>
        <p className={styles.sub}>Ranked by total XP earned across every mission.</p>
      </header>

      {rows.length === 0 ? (
        <div className={styles.state}>
          <p>No one&apos;s on the board yet. Complete a mission to claim the top spot.</p>
        </div>
      ) : (
        <>
          {top3.length >= 1 && <Podium rows={top3} />}
          {rest.length > 0 && (
            <ul className={styles.list}>
              {rest.map((row) => (
                <li
                  key={row.rank}
                  className={`${styles.row} ${row.is_current_user ? styles.rowMe : ''}`}
                >
                  <span className={styles.rank}>{row.rank}</span>
                  <span className={styles.rowAvatar}>{initials(row.name)}</span>
                  <span className={styles.name}>
                    {row.name}
                    {row.is_current_user && <em> · you</em>}
                  </span>
                  <span className={styles.level}>Lv {row.level}</span>
                  <span className={styles.xp}>{row.xp.toLocaleString()} XP</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
