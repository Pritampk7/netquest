/**
 * The reward moment. Fires only when a submission newly completes a mission and
 * awards XP. Count-up on the XP, a burst of confetti, and the updated streak and
 * level — the emotional payoff that makes "learn by doing" feel like a game.
 * Honors prefers-reduced-motion: no confetti, no count animation.
 */
import { useEffect } from 'react'
import { ArrowRight, Flame, Sparkles, Trophy } from 'lucide-react'
import type { SubmitResponse } from '@/types/domain'
import { useCountUp } from '@/ui/useCountUp'
import { Confetti } from '@/ui/Confetti'
import styles from './RewardOverlay.module.css'

interface RewardOverlayProps {
  result: SubmitResponse
  onDismiss: () => void
}

export function RewardOverlay({ result, onDismiss }: RewardOverlayProps) {
  const xp = useCountUp(result.xp_awarded)
  const { profile } = result

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') onDismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDismiss])

  return (
    <div className={styles.scrim} role="dialog" aria-modal="true" aria-label="Mission complete">
      <Confetti className={styles.confetti} />
      <div className={styles.card}>
        <div className={styles.badge}>
          <Trophy size={30} />
        </div>
        <div className={styles.eyebrow}>
          <Sparkles size={13} /> Mission complete
        </div>
        <div className={styles.xp}>
          +{xp}
          <span>XP</span>
        </div>
        <p className={styles.sub}>Nicely solved. Your progress just moved forward.</p>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{profile.total_xp.toLocaleString()}</span>
            <span className={styles.statLabel}>Total XP</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${styles.streak}`}>
              <Flame size={15} /> {profile.current_streak}
            </span>
            <span className={styles.statLabel}>Day streak</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>Lv {profile.level}</span>
            <span className={styles.statLabel}>{profile.xp_to_next_level} XP to next</span>
          </div>
        </div>

        <button type="button" className={styles.continue} onClick={onDismiss} autoFocus>
          Keep going <ArrowRight size={16} />
        </button>
      </div>
    </div>
  )
}
