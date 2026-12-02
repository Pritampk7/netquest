/**
 * The AI Mentor panel — NetQuest's signature feature. Streams coaching from
 * Claude: a Socratic hint, or a review of the learner's attempt that explains
 * failures and nudges the automation mindset. Only shown when the server has the
 * mentor enabled.
 */
import { Lightbulb, RotateCcw, Sparkles, Stethoscope } from 'lucide-react'
import { useMentor } from './useMentor'
import type { CheckResult } from '@/types/domain'
import styles from './MentorPanel.module.css'

interface MentorPanelProps {
  slug: string
  code: string
  /** The latest checks, so "Review my code" is offered once there's something to review. */
  checks: CheckResult[] | null
}

export function MentorPanel({ slug, code, checks }: MentorPanelProps) {
  const mentor = useMentor(slug)
  const hasCode = code.trim().length > 0
  const hasAttempt = Boolean(checks && checks.length > 0)
  const busy = mentor.phase === 'streaming'

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <span className={styles.badge}>
          <Sparkles size={14} />
        </span>
        <div className={styles.headText}>
          <span className={styles.title}>AI Mentor</span>
          <span className={styles.subtitle}>Coaching that grows your automation thinking</span>
        </div>
        {mentor.phase !== 'idle' && (
          <button
            type="button"
            className={styles.resetBtn}
            onClick={mentor.reset}
            disabled={busy}
            aria-label="Clear mentor response"
          >
            <RotateCcw size={13} />
          </button>
        )}
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          onClick={() => mentor.ask('hint', code)}
          disabled={!hasCode || busy}
        >
          <Lightbulb size={14} /> Give me a hint
        </button>
        <button
          type="button"
          className={`${styles.action} ${styles.review}`}
          onClick={() => mentor.ask('review', code)}
          disabled={!hasCode || !hasAttempt || busy}
          title={!hasAttempt ? 'Run your code first, then ask for a review' : undefined}
        >
          <Stethoscope size={14} /> Review my attempt
        </button>
      </div>

      {mentor.phase === 'idle' && (
        <p className={styles.hintIdle}>
          Stuck or want deeper feedback? Ask for a hint, or run your code and get a review that
          explains what to fix — and the automation principle behind it.
        </p>
      )}

      {mentor.phase !== 'idle' && (
        <div className={styles.response}>
          {mentor.error ? (
            <p className={styles.error}>{mentor.error}</p>
          ) : (
            <div className={styles.message}>
              {mentor.text}
              {busy && <span className={styles.caret} aria-hidden="true" />}
              {busy && !mentor.text && (
                <span className={styles.thinking}>The mentor is thinking…</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
