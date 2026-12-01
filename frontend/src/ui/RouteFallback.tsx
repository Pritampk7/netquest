/** Shown while a lazily-loaded route chunk is being fetched. */
import { Loader2 } from 'lucide-react'
import styles from './RouteFallback.module.css'

export function RouteFallback() {
  return (
    <div className={styles.wrap} role="status" aria-live="polite">
      <Loader2 size={20} className={styles.spin} />
      <span>Loading…</span>
    </div>
  )
}
