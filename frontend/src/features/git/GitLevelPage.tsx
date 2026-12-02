/**
 * One Git level: the scenario brief + goal on the left, the live commit graph and
 * a git terminal on the right. Commands run against the in-memory model; when the
 * level's goal is met, the win overlay fires and the level is marked complete.
 */
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, Lightbulb, Target, Terminal, Zap } from 'lucide-react'
import { runCommand, type GitState } from './engine'
import { LEVELS, levelById } from './levels'
import { GitGraph } from './GitGraph'
import { GitTerminal, type TerminalLine } from './GitTerminal'
import { GitWin } from './GitWin'
import { getCompleted, markCompleted } from './gitProgress'
import { useCompleteGitLevel } from './useGitSync'
import styles from './Git.module.css'

export function GitLevelPage() {
  const { levelId } = useParams()
  const navigate = useNavigate()
  const level = levelById(levelId)
  const index = LEVELS.findIndex((l) => l.id === levelId)

  const completedAtMount = useRef(getCompleted())
  const complete = useCompleteGitLevel()
  const [state, setState] = useState<GitState | null>(() => level?.initial() ?? null)
  const [log, setLog] = useState<TerminalLine[]>([])
  const [solved, setSolved] = useState(false)
  const [showWin, setShowWin] = useState(false)
  const [hintOpen, setHintOpen] = useState(false)
  const [prefill, setPrefill] = useState<{ text: string; n: number }>({ text: '', n: 0 })

  const nextLevel = useMemo(() => (index >= 0 ? LEVELS[index + 1] : undefined), [index])

  if (!level || !state) {
    return (
      <div className={styles.state}>
        <p>That level doesn&apos;t exist.</p>
        <Link to="/git" className={styles.backLink}>
          Back to Config Control
        </Link>
      </div>
    )
  }

  const handleRun = (cmd: string) => {
    setLog((l) => [...l, { kind: 'cmd', text: cmd }])
    const res = runCommand(state, cmd)
    if (res.error) {
      setLog((l) => [...l, { kind: 'err', text: res.error as string }])
      return
    }
    setState(res.state)
    if (res.output) setLog((l) => [...l, { kind: 'out', text: res.output as string }])
    if (!solved && level.goal(res.state)) {
      markCompleted(level.id) // optimistic local unlock
      complete.mutate(level.id) // award XP on the server (counts on the dashboard)
      setSolved(true)
      setShowWin(true)
    }
  }

  const reset = () => {
    setState(level.initial())
    setLog([])
    setSolved(false)
    setShowWin(false)
  }

  const goNext = () => {
    if (nextLevel) navigate(`/git/${nextLevel.id}`)
    else navigate('/git')
  }

  return (
    <div className={styles.levelPage}>
      <Link to="/git" className={styles.backLink}>
        <ArrowLeft size={15} /> Config Control
      </Link>

      <div className={styles.levelGrid}>
        <aside className={styles.brief}>
          <div className={styles.levelTag}>
            Level {index + 1} · {level.xp} XP
          </div>
          <h1 className={styles.levelTitle}>{level.title}</h1>

          <section className={styles.briefBlock}>
            <h3 className={styles.briefHeading}>
              <BookOpen size={15} /> The situation
            </h3>
            <p className={styles.briefText}>{level.scenario}</p>
          </section>

          <section className={`${styles.briefBlock} ${styles.objective}`}>
            <h3 className={styles.briefHeading}>
              <Target size={15} /> Your objective
            </h3>
            <p className={styles.briefText}>{level.objective}</p>
            <div className={styles.goalChip}>
              <Zap size={12} /> Goal: {level.goalLabel}
            </div>
          </section>

          <div className={styles.teaches}>
            {level.teaches.map((t) => (
              <span key={t} className={styles.teachChip}>
                {t}
              </span>
            ))}
          </div>

          <div className={styles.cheats}>
            <span className={styles.cheatsLabel}>Commands — click to insert</span>
            {level.cheats.map((c) => (
              <button
                key={c}
                type="button"
                className={styles.cheatChip}
                onClick={() => setPrefill((p) => ({ text: c.split('  ')[0], n: p.n + 1 }))}
              >
                {c}
              </button>
            ))}
          </div>

          <section className={styles.hint}>
            <button
              type="button"
              className={styles.hintToggle}
              onClick={() => setHintOpen((o) => !o)}
              aria-expanded={hintOpen}
            >
              <Lightbulb size={14} /> {hintOpen ? 'Hide hint' : 'Stuck? Reveal a hint'}
            </button>
            {hintOpen && <p className={styles.hintText}>{level.hint}</p>}
          </section>
        </aside>

        <section className={styles.workspace}>
          <div className={styles.graphWrap}>
            <GitGraph state={state} />
          </div>
          <div className={styles.termWrap}>
            <div className={styles.termHead}>
              <Terminal size={14} /> Run git commands
              <button type="button" className={styles.resetBtn} onClick={reset}>
                Reset level
              </button>
            </div>
            <GitTerminal log={log} onRun={handleRun} prefill={prefill} />
          </div>
        </section>
      </div>

      {showWin && (
        <GitWin
          xp={complete.data?.xp_awarded ?? level.xp}
          levelTitle={level.title}
          alreadyDone={complete.data?.already_completed ?? completedAtMount.current.has(level.id)}
          hasNext={Boolean(nextLevel)}
          onNext={goNext}
          onReplay={reset}
        />
      )}
    </div>
  )
}
