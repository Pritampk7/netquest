import { Network, RotateCcw, TriangleAlert } from 'lucide-react'
import { Button } from './Button'
import styles from './Screen.module.css'

/** Full-viewport loading state shown while the session bootstraps. */
export function LoadingScreen() {
  return (
    <div className={styles.screen}>
      <div className={styles.logo}>
        <Network size={26} />
      </div>
      <strong>netquest</strong>
      <span>Preparing your workspace…</span>
      <div className={styles.track}>
        <div />
      </div>
    </div>
  )
}

/** Full-viewport error state with a retry action. */
export function ErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={`${styles.screen} ${styles.error}`}>
      <div className={styles.mark}>
        <TriangleAlert size={24} />
      </div>
      <strong>Can&apos;t reach the learning API</strong>
      <span>{message}</span>
      <Button onClick={onRetry}>
        Try again <RotateCcw size={14} />
      </Button>
      <small>Make sure the Django server is running on port 8000.</small>
    </div>
  )
}
