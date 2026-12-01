/**
 * A learning journey rendered as a connected trail of mission nodes, not a flat
 * list. Completed nodes are filled, the next available node glows, and locked
 * nodes stay dim until the one before them is done — so the path reads as a
 * route you travel, with a clear "you are here".
 */
import { Link } from 'react-router-dom'
import { Check, Clock, Lock, Play, Zap } from 'lucide-react'
import type { MissionSummary } from '@/types/domain'
import styles from './Journey.module.css'

function NodeMarker({ status }: { status: MissionSummary['status'] }) {
  if (status === 'completed')
    return (
      <span className={`${styles.marker} ${styles.markerDone}`}>
        <Check size={15} />
      </span>
    )
  if (status === 'available')
    return (
      <span className={`${styles.marker} ${styles.markerActive}`}>
        <Play size={13} />
      </span>
    )
  return (
    <span className={`${styles.marker} ${styles.markerLocked}`}>
      <Lock size={12} />
    </span>
  )
}

function MissionNode({ mission, last }: { mission: MissionSummary; last: boolean }) {
  const unlocked = mission.status !== 'locked'
  const inner = (
    <>
      <div className={styles.rail}>
        <NodeMarker status={mission.status} />
        {!last && <span className={styles.connector} data-done={mission.status === 'completed'} />}
      </div>
      <div className={styles.card}>
        <div className={styles.cardTop}>
          <span className={styles.day}>Day {mission.day_number}</span>
          {mission.status === 'completed' && (
            <span className={styles.scorePill}>{mission.score}/100</span>
          )}
          {mission.status === 'available' && <span className={styles.nextPill}>Up next</span>}
          {mission.status === 'locked' && <span className={styles.lockedPill}>Locked</span>}
        </div>
        <h4 className={styles.nodeTitle}>{mission.title}</h4>
        <p className={styles.nodeSummary}>{mission.summary}</p>
        <div className={styles.nodeMeta}>
          <span>
            <Clock size={12} /> {mission.duration_minutes} min
          </span>
          <span>
            <Zap size={12} /> {mission.xp_reward} XP
          </span>
          <span className={styles.nodeLang}>
            {mission.editor_language === 'yaml' ? 'Ansible' : 'Python'}
          </span>
        </div>
      </div>
    </>
  )

  if (unlocked) {
    return (
      <Link to={`/mission/${mission.slug}`} className={`${styles.node} ${styles.nodeLink}`}>
        {inner}
      </Link>
    )
  }
  return (
    <div className={`${styles.node} ${styles.nodeDisabled}`} aria-disabled="true">
      {inner}
    </div>
  )
}

export function MissionTrail({ missions }: { missions: MissionSummary[] }) {
  if (missions.length === 0) {
    return <p className={styles.empty}>No missions in this track yet.</p>
  }
  return (
    <div className={styles.trail}>
      {missions.map((mission, index) => (
        <MissionNode key={mission.id} mission={mission} last={index === missions.length - 1} />
      ))}
    </div>
  )
}
