/**
 * The evaluator console: shows the grading pipeline while a submission runs,
 * then the per-check results and feedback. When idle it shows the most recent
 * attempt's results (or a prompt if the mission has never been attempted).
 */
import { Check, CircleDashed, Loader2, TerminalSquare, X } from 'lucide-react'
import type { CheckResult } from '@/types/domain'
import type { SubmissionPhase } from './useSubmission'
import styles from './MissionPage.module.css'

export interface ConsoleReport {
  passed: boolean
  score: number
  feedback: string[]
  checks: CheckResult[]
  /** True when the report comes from a prior attempt, not this session's run. */
  stale: boolean
}

interface EvaluatorConsoleProps {
  phase: SubmissionPhase
  error: string | null
  report: ConsoleReport | null
}

function StatusDot({ phase, report }: { phase: SubmissionPhase; report: ConsoleReport | null }) {
  if (phase === 'submitting' || phase === 'grading')
    return <span className={`${styles.dot} ${styles.dotBusy}`} />
  if (phase === 'error') return <span className={`${styles.dot} ${styles.dotFail}`} />
  const passed = phase === 'passed' || (phase === 'idle' && report?.passed)
  const failed = phase === 'failed' || (phase === 'idle' && report && !report.passed)
  if (passed) return <span className={`${styles.dot} ${styles.dotPass}`} />
  if (failed) return <span className={`${styles.dot} ${styles.dotFail}`} />
  return <span className={styles.dot} />
}

function CheckRow({ check }: { check: CheckResult }) {
  return (
    <li className={`${styles.checkRow} ${check.passed ? styles.checkPass : styles.checkFail}`}>
      <span className={styles.checkIcon}>
        {check.passed ? <Check size={13} /> : <X size={13} />}
      </span>
      <span className={styles.checkName}>{check.name}</span>
      <span className={styles.checkMsg}>{check.message}</span>
      <span className={styles.checkPts}>{check.points} pts</span>
    </li>
  )
}

export function EvaluatorConsole({ phase, error, report }: EvaluatorConsoleProps) {
  const busy = phase === 'submitting' || phase === 'grading'

  return (
    <div className={styles.console}>
      <div className={styles.consoleHead}>
        <TerminalSquare size={15} />
        <span>Evaluator</span>
        <StatusDot phase={phase} report={report} />
        <span className={styles.consoleStatusLabel}>
          {phase === 'submitting' && 'Sending solution…'}
          {phase === 'grading' && 'Running checks…'}
          {phase === 'passed' && 'All checks passed'}
          {phase === 'failed' && 'Some checks failed'}
          {phase === 'error' && 'Evaluator error'}
          {phase === 'idle' && (report ? (report.stale ? 'Last attempt' : 'Result') : 'Ready')}
        </span>
      </div>

      <div className={styles.consoleBody}>
        {busy && (
          <div className={styles.pipeline}>
            <div className={`${styles.pipeStep} ${styles.pipeDone}`}>
              <Check size={13} /> Solution received
            </div>
            <div className={`${styles.pipeStep} ${phase === 'grading' ? styles.pipeActive : ''}`}>
              {phase === 'grading' ? (
                <Loader2 size={13} className={styles.spin} />
              ) : (
                <CircleDashed size={13} />
              )}
              Executing in isolated evaluator
            </div>
            <div className={styles.pipeStep}>
              <CircleDashed size={13} /> Scoring against rubric
            </div>
          </div>
        )}

        {phase === 'error' && (
          <div className={styles.consoleError}>
            {error ?? 'The evaluator could not grade this submission.'}
          </div>
        )}

        {!busy && phase !== 'error' && report && (
          <>
            <div className={styles.feedback}>
              {report.feedback.map((line, index) => (
                <p key={index} className={styles.feedbackLine}>
                  {line}
                </p>
              ))}
            </div>
            {report.checks.length > 0 && (
              <ul className={styles.checkList}>
                {report.checks.map((check, index) => (
                  <CheckRow key={index} check={check} />
                ))}
              </ul>
            )}
          </>
        )}

        {!busy && phase !== 'error' && !report && (
          <p className={styles.consoleEmpty}>
            Write your solution in the editor, then run it to see each check light up here.
          </p>
        )}
      </div>
    </div>
  )
}
