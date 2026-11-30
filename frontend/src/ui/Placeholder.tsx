import type { ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import styles from './Placeholder.module.css'

/**
 * Temporary page body used while a screen is being ported from the old app.
 * Every placeholder names the stage that will replace it, so the shell is
 * navigable and honest about what is live.
 */
export function Placeholder({
  eyebrow,
  title,
  stage,
  children,
}: {
  eyebrow: string
  title: string
  stage: string
  children?: ReactNode
}) {
  return (
    <div className={styles.wrap}>
      <div className={styles.eyebrow}>{eyebrow}</div>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.card}>
        <div className={styles.badge}>
          <Sparkles size={15} /> {stage}
        </div>
        <p>{children ?? 'This screen arrives in the next build stage.'}</p>
      </div>
    </div>
  )
}
