/**
 * The grading rubric. Lists the public evaluation criteria and, once a run has
 * happened, marks each pass/fail by matching the evaluator's check to the
 * criterion label (the backend uses the label as the check name).
 */
import { Check, Circle, X } from 'lucide-react'
import type { CheckResult, EvaluationCriterion, EvaluationMode } from '@/types/domain'
import styles from './MissionPage.module.css'

interface RubricProps {
  criteria: EvaluationCriterion[]
  checks: CheckResult[] | null
  mode: EvaluationMode
}

export function Rubric({ criteria, checks, mode }: RubricProps) {
  if (criteria.length === 0) return null
  const byName = new Map((checks ?? []).map((c) => [c.name, c]))
  const totalPoints = criteria.reduce((sum, c) => sum + c.points, 0)

  return (
    <div className={styles.rubric}>
      <div className={styles.rubricHead}>
        <span className={styles.rubricTitle}>Grading rubric</span>
        <span className={styles.rubricMode}>
          {mode === 'yaml_structure' ? 'YAML structure' : 'Isolated tests'}
        </span>
      </div>
      <ul className={styles.rubricList}>
        {criteria.map((criterion) => {
          const check = byName.get(criterion.label)
          const state = !check ? 'pending' : check.passed ? 'pass' : 'fail'
          return (
            <li key={criterion.id} className={`${styles.rubricRow} ${styles[`rubric_${state}`]}`}>
              <span className={styles.rubricIcon}>
                {state === 'pass' && <Check size={13} />}
                {state === 'fail' && <X size={13} />}
                {state === 'pending' && <Circle size={9} />}
              </span>
              <span className={styles.rubricLabel}>{criterion.label}</span>
              <span className={styles.rubricPts}>{criterion.points}</span>
            </li>
          )
        })}
      </ul>
      <div className={styles.rubricFoot}>
        <span>Pass mark</span>
        <span>{totalPoints} pts total · 100 to complete</span>
      </div>
    </div>
  )
}
