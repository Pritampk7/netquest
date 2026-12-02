/**
 * Renders the commit DAG as an animated SVG: commits flow bottom (oldest) to top
 * (newest), branches occupy coloured lanes, and refs (branches, tags, HEAD) sit
 * as chips on the commit they point to. New commits scale in.
 */
import { useMemo } from 'react'
import type { GitState } from './engine'
import { currentBranch, headCommitId } from './engine'
import styles from './GitGraph.module.css'

const LANE_COLORS = ['var(--nq-signal)', 'var(--nq-cyan)', 'var(--nq-violet)', 'var(--nq-gold)']
const COL_W = 104
const ROW_H = 64
const PAD = 40
const R = 15

function laneColor(lane: number) {
  return LANE_COLORS[lane % LANE_COLORS.length]
}

export function GitGraph({ state }: { state: GitState }) {
  const layout = useMemo(() => {
    const gen: Record<string, number> = {}
    const genOf = (id: string): number => {
      if (gen[id] != null) return gen[id]
      const c = state.commits[id]
      if (!c || c.parents.length === 0) return (gen[id] = 0)
      gen[id] = Math.max(...c.parents.map(genOf)) + 1
      return gen[id]
    }
    const ids = state.order
    ids.forEach(genOf)
    const maxGen = ids.length ? Math.max(...ids.map((id) => gen[id])) : 0
    const maxLane = Math.max(
      0,
      ...ids.map((id) => state.commits[id].lane),
      ...Object.values(state.branchLane),
    )
    const pos = (id: string) => ({
      x: PAD + state.commits[id].lane * COL_W,
      y: PAD + (maxGen - gen[id]) * ROW_H,
    })
    return {
      pos,
      width: PAD * 2 + maxLane * COL_W + 160, // room for ref chips on the right
      height: PAD * 2 + maxGen * ROW_H,
    }
  }, [state])

  // Group refs (branches + tags) by the commit they point at.
  const refsByCommit = useMemo(() => {
    const map: Record<string, { label: string; kind: 'branch' | 'tag'; active: boolean }[]> = {}
    const head = currentBranch(state)
    for (const [name, id] of Object.entries(state.branches)) {
      ;(map[id] ??= []).push({ label: name, kind: 'branch', active: name === head })
    }
    for (const [name, id] of Object.entries(state.tags)) {
      ;(map[id] ??= []).push({ label: `⚑ ${name}`, kind: 'tag', active: false })
    }
    return map
  }, [state])

  const headId = headCommitId(state)
  const detached = state.head.type === 'commit'

  return (
    <div className={styles.wrap}>
      <svg
        className={styles.svg}
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        role="img"
        aria-label="Commit graph"
      >
        {/* edges */}
        {state.order.map((id) =>
          state.commits[id].parents.map((pid) => {
            if (!state.commits[pid]) return null
            const a = layout.pos(id)
            const b = layout.pos(pid)
            return (
              <line
                key={`${id}-${pid}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                className={styles.edge}
                stroke={laneColor(state.commits[id].lane)}
              />
            )
          }),
        )}

        {/* commit nodes */}
        {state.order.map((id) => {
          const c = state.commits[id]
          const p = layout.pos(id)
          const isHead = id === headId
          const refs = refsByCommit[id] ?? []
          return (
            <g key={id} className={styles.node}>
              {isHead && (
                <circle cx={p.x} cy={p.y} r={R + 6} className={styles.headRing} fill="none" />
              )}
              <circle cx={p.x} cy={p.y} r={R} fill={laneColor(c.lane)} className={styles.dot} />
              <text x={p.x} y={p.y + 4} className={styles.dotLabel} textAnchor="middle">
                {id}
              </text>
              <title>{c.message}</title>
              {refs.map((ref, idx) => {
                const text = ref.active ? `${ref.label} ◂HEAD` : ref.label
                const w = Math.max(42, text.length * 7.3 + 16)
                return (
                  <g
                    key={ref.label}
                    transform={`translate(${p.x + R + 12}, ${p.y - 9 + idx * 22 - (refs.length - 1) * 11})`}
                  >
                    <rect
                      width={w}
                      height={18}
                      rx={9}
                      className={`${styles.refChip} ${ref.kind === 'tag' ? styles.refTag : ''} ${
                        ref.active ? styles.refActive : ''
                      }`}
                    />
                    <text x={w / 2} y={13} textAnchor="middle" className={styles.refLabel}>
                      {text}
                    </text>
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
      {detached && <div className={styles.detached}>Detached HEAD at {state.head.type === 'commit' ? state.head.id : ''}</div>}
    </div>
  )
}
