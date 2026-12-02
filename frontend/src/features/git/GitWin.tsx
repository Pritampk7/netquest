/** The level-complete celebration for the Git track. */
import { ArrowRight, GitMerge, RotateCcw } from 'lucide-react'
import { Confetti } from '@/ui/Confetti'
import { useCountUp } from '@/ui/useCountUp'
import styles from './Git.module.css'

interface GitWinProps {
  xp: number
  levelTitle: string
  alreadyDone: boolean
  hasNext: boolean
  onNext: () => void
  onReplay: () => void
}

export function GitWin({ xp, levelTitle, alreadyDone, hasNext, onNext, onReplay }: GitWinProps) {
  const shownXp = useCountUp(alreadyDone ? 0 : xp)
  return (
    <div className={styles.winScrim} role="dialog" aria-modal="true" aria-label="Level complete">
      <Confetti className={styles.winConfetti} />
      <div className={styles.winCard}>
        <div className={styles.winBadge}>
          <GitMerge size={28} />
        </div>
        <div className={styles.winEyebrow}>Objective complete</div>
        <h2 className={styles.winTitle}>{levelTitle}</h2>
        {alreadyDone ? (
          <p className={styles.winSub}>Solved again — you already earned the XP for this level.</p>
        ) : (
          <div className={styles.winXp}>
            +{shownXp}
            <span>XP</span>
          </div>
        )}
        <div className={styles.winActions}>
          <button type="button" className={styles.winGhost} onClick={onReplay}>
            <RotateCcw size={14} /> Replay
          </button>
          <button type="button" className={styles.winPrimary} onClick={onNext}>
            {hasNext ? 'Next level' : 'Back to track'} <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  )
}
