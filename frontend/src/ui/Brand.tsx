import styles from './Brand.module.css'

/** The NetQuest wordmark + network-node glyph. Used in the rail and auth screen. */
export function Brand({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <div className={`${styles.brand} ${size === 'lg' ? styles.lg : ''}`}>
      <div className={styles.mark} aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="12" cy="5" r="2.4" />
          <circle cx="5" cy="19" r="2.4" />
          <circle cx="19" cy="19" r="2.4" />
          <path d="M12 7.4v4M10.4 13.2 6.6 16.8M13.6 13.2l3.8 3.6" />
        </svg>
      </div>
      <div className={styles.copy}>
        <span className={styles.name}>
          net<b>quest</b>
        </span>
        <span className={styles.sub}>NETWORK ACADEMY</span>
      </div>
    </div>
  )
}
