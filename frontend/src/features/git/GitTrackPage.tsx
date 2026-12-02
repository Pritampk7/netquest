/**
 * "Config Control" overview — the Git track for network engineers, as a journey
 * of scenario levels. Progress is per-browser for this V1.
 */
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Check, GitBranch, Lock, Play, Zap } from 'lucide-react'
import { LEVELS, totalGitXp } from './levels'
import { earnedXp, getCompleted, isUnlocked } from './gitProgress'
import { useGitProgress } from './useGitSync'
import styles from './Git.module.css'

export function GitTrackPage() {
  const { data } = useGitProgress()
  // Server truth, unioned with the local cache so progress shows even offline.
  const completed = useMemo(
    () => new Set<string>([...(data?.completed_level_ids ?? []), ...getCompleted()]),
    [data],
  )
  const done = LEVELS.filter((l) => completed.has(l.id)).length
  const xp = data?.earned_xp ?? earnedXp(completed)
  const pct = Math.round((done / LEVELS.length) * 100)

  return (
    <div className={styles.trackPage}>
      <header className={styles.trackHead}>
        <div className={styles.trackIcon}>
          <GitBranch size={24} />
        </div>
        <div>
          <span className={styles.eyebrow}>New track · version control</span>
          <h1 className={styles.trackTitle}>Config Control</h1>
          <p className={styles.trackSub}>
            Git, taught through your day: version device configs, test risky changes safely, roll
            back a bad push, and ship peer-reviewed work. You type real git commands; the graph
            reacts live.
          </p>
        </div>
      </header>

      <div className={styles.trackStats}>
        <div className={styles.trackBar}>
          <div style={{ width: `${pct}%` }} />
        </div>
        <span>
          {done}/{LEVELS.length} levels · {xp}/{totalGitXp()} XP
        </span>
      </div>

      <div className={styles.levelTrail}>
        {LEVELS.map((level, i) => {
          const isDone = completed.has(level.id)
          const unlocked = isUnlocked(i, completed)
          const status = isDone ? 'done' : unlocked ? 'open' : 'locked'
          const inner = (
            <>
              <div className={styles.trailRail}>
                <span className={`${styles.trailMarker} ${styles[`marker_${status}`]}`}>
                  {status === 'done' && <Check size={15} />}
                  {status === 'open' && <Play size={12} />}
                  {status === 'locked' && <Lock size={12} />}
                </span>
                {i < LEVELS.length - 1 && (
                  <span className={styles.trailConnector} data-done={isDone} />
                )}
              </div>
              <div className={styles.trailCard}>
                <div className={styles.trailTop}>
                  <span className={styles.trailNum}>Level {i + 1}</span>
                  <span className={styles.trailXp}>
                    <Zap size={11} /> {level.xp} XP
                  </span>
                </div>
                <h3 className={styles.trailTitle}>{level.title}</h3>
                <p className={styles.trailObjective}>{level.objective}</p>
                <div className={styles.trailTeaches}>
                  {level.teaches.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              </div>
            </>
          )
          return unlocked ? (
            <Link key={level.id} to={`/git/${level.id}`} className={`${styles.trailNode} ${styles.trailLink}`}>
              {inner}
            </Link>
          ) : (
            <div key={level.id} className={`${styles.trailNode} ${styles.trailDisabled}`} aria-disabled="true">
              {inner}
            </div>
          )
        })}
      </div>
    </div>
  )
}
