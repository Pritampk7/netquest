/**
 * The reward moment. Fires only when a submission newly completes a mission and
 * awards XP. Count-up on the XP, a burst of confetti, and the updated streak and
 * level — the emotional payoff that makes "learn by doing" feel like a game.
 * Honors prefers-reduced-motion: no confetti, no count animation.
 */
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Flame, Sparkles, Trophy } from 'lucide-react'
import type { SubmitResponse } from '@/types/domain'
import styles from './RewardOverlay.module.css'

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  )
}

/** Count from 0 to target over `duration` ms (snaps to target when reduced-motion). */
function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(prefersReducedMotion() ? target : 0)
  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setValue(Math.round(eased * target))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])
  return value
}

const CONFETTI_COLORS = ['#2ff0a2', '#54d2ff', '#a493ff', '#ffce73']

function Confetti() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (prefersReducedMotion()) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * dpr
    canvas.height = rect.height * dpr
    ctx.scale(dpr, dpr)

    const pieces = Array.from({ length: 140 }, () => ({
      x: rect.width / 2 + (Math.random() - 0.5) * 120,
      y: rect.height * 0.32,
      vx: (Math.random() - 0.5) * 9,
      vy: Math.random() * -11 - 4,
      size: Math.random() * 6 + 3,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.3,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    }))

    let frame = 0
    const start = performance.now()
    const gravity = 0.28

    const render = (now: number) => {
      const elapsed = now - start
      ctx.clearRect(0, 0, rect.width, rect.height)
      for (const p of pieces) {
        p.vy += gravity
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vrot
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.globalAlpha = Math.max(0, 1 - elapsed / 2600)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.5)
        ctx.restore()
      }
      if (elapsed < 2600) frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [])

  return <canvas ref={canvasRef} className={styles.confetti} aria-hidden="true" />
}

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
      <Confetti />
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
