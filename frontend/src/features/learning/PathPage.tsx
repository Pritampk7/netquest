/**
 * The full learning journey: every track as a stage, each with its trail of
 * mission nodes. Reads the cached /dashboard/ query (no extra request).
 */
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useDashboard } from '@/features/dashboard/useDashboard'
import { MissionTrail } from './MissionTrail'
import styles from './Journey.module.css'

export function PathPage() {
  const { data, isLoading, isError, error, refetch } = useDashboard()

  if (isLoading) return <div className={styles.state}>Loading your path…</div>
  if (isError || !data)
    return (
      <div className={styles.state}>
        <p>{error instanceof Error ? error.message : 'Could not load your path.'}</p>
        <button type="button" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    )

  return (
    <div className={styles.page}>
      <header className={styles.pageHead}>
        <span className={styles.eyebrow}>Your journey</span>
        <h1 className={styles.pageTitle}>Learning path</h1>
        <p className={styles.pageSub}>
          Progress through each track in order. Complete a mission to unlock the next step on the
          trail.
        </p>
      </header>

      {data.tracks.map((track) => (
        <section key={track.slug} className={styles.stage}>
          <div className={styles.stageHead}>
            <div className={styles.stageHeadMain}>
              <span className={styles.stageIcon}>{track.icon || '◆'}</span>
              <div>
                <h2 className={styles.stageTitle}>{track.title}</h2>
                <p className={styles.stageSub}>{track.subtitle}</p>
              </div>
            </div>
            <Link to={`/path/${track.slug}`} className={styles.stageLink}>
              Open track <ArrowRight size={14} />
            </Link>
          </div>
          <div className={styles.stageProgress}>
            <div className={styles.stageBar}>
              <div style={{ width: `${track.progress}%` }} />
            </div>
            <span>
              {track.completed_count}/{track.mission_count} · {track.progress}%
            </span>
          </div>
          <MissionTrail missions={track.missions} />
        </section>
      ))}
    </div>
  )
}
