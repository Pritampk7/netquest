/**
 * A single track's journey — its missions as a trail, with the track's own
 * progress. Finds the track in the cached /dashboard/ query by slug.
 */
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useDashboard } from '@/features/dashboard/useDashboard'
import { MissionTrail } from './MissionTrail'
import styles from './Journey.module.css'

export function TrackPage() {
  const { track: slug } = useParams()
  const { data, isLoading, isError, error, refetch } = useDashboard()

  if (isLoading) return <div className={styles.state}>Loading track…</div>
  if (isError || !data)
    return (
      <div className={styles.state}>
        <p>{error instanceof Error ? error.message : 'Could not load this track.'}</p>
        <button type="button" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    )

  const track = data.tracks.find((t) => t.slug === slug)
  if (!track) {
    return (
      <div className={styles.state}>
        <p>That track doesn&apos;t exist.</p>
        <Link to="/path" className={styles.backLink}>
          Back to your path
        </Link>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <Link to="/path" className={styles.backLink}>
        <ArrowLeft size={15} /> Learning path
      </Link>
      <header className={styles.trackHead}>
        <span className={styles.stageIcon}>{track.icon || '◆'}</span>
        <div className={styles.trackHeadBody}>
          <span className={`${styles.levelTag} ${styles[`lvl_${track.level}`]}`}>{track.level}</span>
          <h1 className={styles.pageTitle}>{track.title}</h1>
          <p className={styles.pageSub}>{track.description || track.subtitle}</p>
          <div className={styles.stageProgress}>
            <div className={styles.stageBar}>
              <div style={{ width: `${track.progress}%` }} />
            </div>
            <span>
              {track.completed_count}/{track.mission_count} missions · {track.progress}% ·{' '}
              {track.estimated_days} days
            </span>
          </div>
        </div>
      </header>

      <MissionTrail missions={track.missions} />
    </div>
  )
}
