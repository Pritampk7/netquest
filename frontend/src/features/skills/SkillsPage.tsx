/**
 * The skill map: each capability as a ring with a mastery band. Skills grow as
 * missions that train them are completed (the backend bumps a skill on a pass).
 */
import { useDashboard } from '@/features/dashboard/useDashboard'
import { ProgressRing } from '@/ui/ProgressRing'
import type { Skill } from '@/types/domain'
import styles from './SkillsPage.module.css'

function mastery(score: number): { label: string; color: string } {
  if (score >= 80) return { label: 'Advanced', color: 'var(--nq-violet)' }
  if (score >= 55) return { label: 'Proficient', color: 'var(--nq-signal)' }
  if (score >= 25) return { label: 'Developing', color: 'var(--nq-cyan)' }
  if (score > 0) return { label: 'Novice', color: 'var(--nq-gold)' }
  return { label: 'Not started', color: 'var(--nq-faint)' }
}

function SkillCard({ skill }: { skill: Skill }) {
  const band = mastery(skill.score)
  return (
    <div className={styles.card}>
      <ProgressRing value={skill.score} size={104} stroke={9} color={band.color}>
        <span className={styles.score}>{skill.score}</span>
        <span className={styles.scoreMax}>/100</span>
      </ProgressRing>
      <h3 className={styles.name}>{skill.title}</h3>
      <span className={styles.band} style={{ color: band.color }}>
        {band.label}
      </span>
    </div>
  )
}

export function SkillsPage() {
  const { data, isLoading, isError, error, refetch } = useDashboard()

  if (isLoading) return <div className={styles.state}>Loading your skills…</div>
  if (isError || !data)
    return (
      <div className={styles.state}>
        <p>{error instanceof Error ? error.message : 'Could not load your skills.'}</p>
        <button type="button" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    )

  const averaged = data.skills.length
    ? Math.round(data.skills.reduce((sum, s) => sum + s.score, 0) / data.skills.length)
    : 0

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <span className={styles.eyebrow}>Your capabilities</span>
        <h1 className={styles.title}>Skill map</h1>
        <p className={styles.sub}>
          Every mission you complete strengthens the skills it trains. Overall mastery:{' '}
          <strong>{averaged}/100</strong>.
        </p>
      </header>
      <div className={styles.grid}>
        {data.skills.map((skill) => (
          <SkillCard key={skill.slug} skill={skill} />
        ))}
      </div>
    </div>
  )
}
