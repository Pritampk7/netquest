/**
 * The gamified home. Animated level ring + XP, a prominent "resume" card for the
 * next mission, track progress, a skills snapshot and a mini leaderboard — all
 * from the single /dashboard/ query.
 */
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react'
import { useDashboard, greeting } from './useDashboard'
import { ProgressRing } from '@/ui/ProgressRing'
import { useCountUp } from '@/ui/useCountUp'
import type { DashboardResponse, MissionSummary } from '@/types/domain'
import styles from './DashboardPage.module.css'

const XP_PER_LEVEL = 250

function TodayCard({ mission }: { mission: MissionSummary | null }) {
  if (!mission) {
    return (
      <div className={`${styles.today} ${styles.todayDone}`}>
        <div className={styles.todayIcon}>
          <Trophy size={22} />
        </div>
        <div className={styles.todayBody}>
          <span className={styles.todayEyebrow}>All caught up</span>
          <h2 className={styles.todayTitle}>You&apos;ve cleared every unlocked mission</h2>
          <p className={styles.todaySummary}>
            New missions unlock as the curriculum grows. Revisit a track to sharpen your skills.
          </p>
        </div>
        <Link to="/path" className={styles.todayCta}>
          Review your path <ArrowRight size={16} />
        </Link>
      </div>
    )
  }
  return (
    <div className={styles.today}>
      <div className={styles.todayIcon}>
        <Sparkles size={22} />
      </div>
      <div className={styles.todayBody}>
        <span className={styles.todayEyebrow}>Continue your journey · Day {mission.day_number}</span>
        <h2 className={styles.todayTitle}>{mission.title}</h2>
        <p className={styles.todaySummary}>{mission.summary}</p>
        <div className={styles.todayMeta}>
          <span>{mission.duration_minutes} min</span>
          <span>·</span>
          <span>{mission.xp_reward} XP</span>
          <span>·</span>
          <span>{mission.editor_language === 'yaml' ? 'Ansible YAML' : 'Python'}</span>
        </div>
      </div>
      <Link to={`/mission/${mission.slug}`} className={styles.todayCta}>
        Start mission <ArrowRight size={16} />
      </Link>
    </div>
  )
}

function Hero({ data }: { data: DashboardResponse }) {
  const { profile, user, stats } = data
  const xpInLevel = XP_PER_LEVEL - profile.xp_to_next_level
  const levelProgress = Math.round((xpInLevel / XP_PER_LEVEL) * 100)
  const xp = useCountUp(profile.total_xp)

  return (
    <div className={styles.hero}>
      <div className={styles.heroMain}>
        <span className={styles.greeting}>
          {greeting()}, {user.name.split(' ')[0]}
        </span>
        <h1 className={styles.heroTitle}>{profile.rank}</h1>
        <div className={styles.statRow}>
          <div className={styles.stat}>
            <span className={styles.statValue}>
              <Zap size={16} /> {xp.toLocaleString()}
            </span>
            <span className={styles.statLabel}>Total XP</span>
          </div>
          <div className={styles.stat}>
            <span className={`${styles.statValue} ${styles.gold}`}>
              <Flame size={16} /> {profile.current_streak}
            </span>
            <span className={styles.statLabel}>Day streak</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>
              <CheckCircle2 size={16} /> {stats.completed_missions}/{stats.total_missions}
            </span>
            <span className={styles.statLabel}>Missions done</span>
          </div>
        </div>
      </div>
      <div className={styles.heroRing}>
        <ProgressRing value={levelProgress} size={132} stroke={11}>
          <span className={styles.ringLevel}>Lv {profile.level}</span>
          <span className={styles.ringSub}>{profile.xp_to_next_level} XP to go</span>
        </ProgressRing>
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { data, isLoading, isError, error, refetch } = useDashboard()

  if (isLoading) {
    return <div className={styles.loading}>Loading your workspace…</div>
  }
  if (isError || !data) {
    return (
      <div className={styles.errorBox}>
        <p>{error instanceof Error ? error.message : 'Could not load your dashboard.'}</p>
        <button type="button" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    )
  }

  const topLeaders = data.leaderboard.slice(0, 5)

  return (
    <div className={styles.page}>
      <Hero data={data} />
      <TodayCard mission={data.today_mission} />

      <section>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Your learning path</h2>
          <Link to="/path" className={styles.sectionLink}>
            View journey <ArrowRight size={14} />
          </Link>
        </div>
        <div className={styles.tracks}>
          {data.tracks.map((track) => (
            <Link key={track.slug} to={`/path/${track.slug}`} className={styles.trackCard}>
              <div className={styles.trackTop}>
                <span className={styles.trackIcon}>{track.icon || '◆'}</span>
                <span className={`${styles.trackLevel} ${styles[`lvl_${track.level}`]}`}>
                  {track.level}
                </span>
              </div>
              <h3 className={styles.trackTitle}>{track.title}</h3>
              <p className={styles.trackSubtitle}>{track.subtitle}</p>
              <div className={styles.trackBar}>
                <div style={{ width: `${track.progress}%` }} />
              </div>
              <span className={styles.trackMeta}>
                {track.completed_count}/{track.mission_count} missions · {track.progress}%
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className={styles.lower}>
        <div className={styles.panel}>
          <h2 className={styles.sectionTitle}>Skills</h2>
          <div className={styles.skills}>
            {data.skills.map((skill) => (
              <div key={skill.slug} className={styles.skillRow}>
                <span className={styles.skillName}>{skill.title}</span>
                <div className={styles.skillBar}>
                  <div style={{ width: `${skill.score}%` }} />
                </div>
                <span className={styles.skillScore}>{skill.score}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.panel}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>Leaderboard</h2>
            <Link to="/leaderboard" className={styles.sectionLink}>
              Full board <ArrowRight size={14} />
            </Link>
          </div>
          <ul className={styles.board}>
            {topLeaders.map((row) => (
              <li
                key={row.rank}
                className={`${styles.boardRow} ${row.is_current_user ? styles.boardMe : ''}`}
              >
                <span className={styles.boardRank}>{row.rank}</span>
                <span className={styles.boardName}>
                  {row.name}
                  {row.is_current_user && <em> · you</em>}
                </span>
                <span className={styles.boardXp}>{row.xp.toLocaleString()} XP</span>
              </li>
            ))}
            {topLeaders.length === 0 && (
              <li className={styles.boardEmpty}>Be the first to earn XP.</li>
            )}
          </ul>
        </div>
      </section>
    </div>
  )
}
