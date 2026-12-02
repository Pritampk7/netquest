/**
 * Mission workspace — the core "learn by doing" screen.
 *
 * Left: the lesson, challenge and grading rubric. Right: the code editor (lazy
 * CodeMirror), the run action, and the evaluator console. A pass that awards XP
 * triggers the reward overlay. All wired to the live mission + submit endpoints.
 */
import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Clock,
  Code2,
  FileCode2,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react'
import { useMission } from './useMission'
import { useSubmission } from './useSubmission'
import { MissionBrief } from './MissionBrief'
import { EvaluatorConsole, type ConsoleReport } from './EvaluatorConsole'
import { Rubric } from './Rubric'
import { RewardOverlay } from './RewardOverlay'
import { MentorPanel } from './MentorPanel'
import type { MissionDetail } from '@/types/domain'
import styles from './MissionPage.module.css'

const CodeEditor = lazy(() => import('./CodeEditor'))

const LANGUAGE_LABEL: Record<string, string> = {
  python: 'Python',
  yaml: 'Ansible YAML',
}

function MetaChip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className={styles.chip}>
      {icon}
      {children}
    </span>
  )
}

function Header({ mission }: { mission: MissionDetail }) {
  const completed = mission.status === 'completed'
  return (
    <header className={styles.header}>
      <Link to={`/path/${mission.track.slug}`} className={styles.back}>
        <ArrowLeft size={15} /> {mission.track.title}
      </Link>
      <div className={styles.headerRow}>
        <div>
          <div className={styles.dayTag}>Day {mission.day_number}</div>
          <h1 className={styles.title}>{mission.title}</h1>
          <p className={styles.summary}>{mission.summary}</p>
        </div>
        {completed && (
          <span className={styles.completeBadge}>
            <Trophy size={14} /> Completed
          </span>
        )}
      </div>
      <div className={styles.chips}>
        <MetaChip icon={<Clock size={13} />}>{mission.duration_minutes} min</MetaChip>
        <MetaChip icon={<Zap size={13} />}>{mission.xp_reward} XP</MetaChip>
        <MetaChip icon={<FileCode2 size={13} />}>
          {LANGUAGE_LABEL[mission.editor_language] ?? mission.editor_language}
        </MetaChip>
      </div>
    </header>
  )
}

function EditorSkeleton() {
  return (
    <div className={styles.editorSkeleton}>
      <Loader2 size={18} className={styles.spin} />
      <span>Loading editor…</span>
    </div>
  )
}

export function MissionPage() {
  const { slug } = useParams()
  const { data: mission, isLoading, isError, error, refetch } = useMission(slug)
  const submission = useSubmission(slug)

  const [code, setCode] = useState('')
  const [seededSlug, setSeededSlug] = useState<string | null>(null)

  // Seed the editor with the mission's starter code once per mission.
  useEffect(() => {
    if (mission && mission.slug !== seededSlug) {
      setCode(mission.starter_code)
      setSeededSlug(mission.slug)
    }
  }, [mission, seededSlug])

  // Which results to show in the console: this run's, else the last attempt's.
  const report: ConsoleReport | null = useMemo(() => {
    if (submission.result) {
      const r = submission.result
      return { passed: r.passed, score: r.score, feedback: r.feedback, checks: r.checks, stale: false }
    }
    if (mission && mission.last_score != null) {
      const checks = mission.last_checks ?? []
      return {
        passed: checks.length > 0 && checks.every((c) => c.passed),
        score: mission.last_score,
        feedback: mission.last_feedback ?? [],
        checks,
        stale: true,
      }
    }
    return null
  }, [submission.result, mission])

  if (isLoading) {
    return (
      <div className={styles.loadingPage}>
        <Loader2 size={20} className={styles.spin} />
        <span>Loading mission…</span>
      </div>
    )
  }

  if (isError || !mission) {
    const locked =
      error instanceof Error && error.message.toLowerCase().includes('locked')
    return (
      <div className={styles.errorPage}>
        <h2>{locked ? 'This mission is locked' : 'Could not load this mission'}</h2>
        <p>
          {locked
            ? 'Complete the previous mission on your path to unlock this one.'
            : error instanceof Error
              ? error.message
              : 'Something went wrong.'}
        </p>
        <div className={styles.errorActions}>
          <Link to="/path" className={styles.secondaryBtn}>
            Back to learning path
          </Link>
          {!locked && (
            <button type="button" className={styles.primaryBtn} onClick={() => refetch()}>
              <RotateCcw size={14} /> Try again
            </button>
          )}
        </div>
      </div>
    )
  }

  const canRun = code.trim().length > 0 && !submission.isBusy

  return (
    <div className={styles.page}>
      <Header mission={mission} />

      <div className={styles.workspace}>
        <aside className={styles.left}>
          <MissionBrief mission={mission} />
          <Rubric
            criteria={mission.evaluation_criteria}
            checks={report?.checks ?? null}
            mode={mission.evaluation_mode}
          />
        </aside>

        <section className={styles.right}>
          <div className={styles.editorPanel}>
            <div className={styles.editorBar}>
              <span className={styles.editorLang}>
                <Code2 size={14} />
                {LANGUAGE_LABEL[mission.editor_language] ?? mission.editor_language}
              </span>
              <button
                type="button"
                className={styles.resetBtn}
                onClick={() => setCode(mission.starter_code)}
                disabled={submission.isBusy}
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
            <div className={styles.editorMount}>
              <Suspense fallback={<EditorSkeleton />}>
                <CodeEditor
                  value={code}
                  onChange={setCode}
                  language={mission.editor_language}
                  readOnly={submission.isBusy}
                />
              </Suspense>
            </div>
            <div className={styles.runBar}>
              <span className={styles.runHint}>
                {mission.editor_language === 'yaml'
                  ? 'Your playbook is checked for structure — it is never executed.'
                  : 'Your function runs in an isolated, network-less evaluator.'}
              </span>
              <button
                type="button"
                className={styles.runBtn}
                onClick={() => submission.submit(code)}
                disabled={!canRun}
              >
                {submission.isBusy ? (
                  <>
                    <Loader2 size={15} className={styles.spin} />
                    {submission.phase === 'submitting' ? 'Sending…' : 'Grading…'}
                  </>
                ) : (
                  <>
                    <Play size={15} /> Run &amp; submit
                  </>
                )}
              </button>
            </div>
          </div>

          <EvaluatorConsole phase={submission.phase} error={submission.error} report={report} />

          {mission.mentor_enabled && (
            <MentorPanel slug={mission.slug} code={code} checks={report?.checks ?? null} />
          )}
        </section>
      </div>

      {submission.justRewarded && submission.result && (
        <RewardOverlay result={submission.result} onDismiss={submission.dismissReward} />
      )}

      {submission.phase === 'passed' && !submission.justRewarded && submission.result && (
        <div className={styles.passBanner}>
          <Sparkles size={15} />
          {submission.result.already_completed
            ? 'Passed again — you already earned the XP for this mission.'
            : 'Passed! Great work.'}
        </div>
      )}
    </div>
  )
}
