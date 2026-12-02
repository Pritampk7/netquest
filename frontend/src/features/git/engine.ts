/**
 * A small, deterministic Git model — enough to teach the commands a network
 * engineer actually needs (commit, branch, switch, merge, revert, reset, tag,
 * cherry-pick) with a live commit graph. It is a teaching simulation, not real
 * Git: commits carry a message and parents, not file contents.
 */

export interface Commit {
  id: string
  parents: string[]
  message: string
  lane: number
  seq: number
}

export type Head =
  | { type: 'branch'; name: string }
  | { type: 'commit'; id: string }

export interface GitState {
  commits: Record<string, Commit>
  order: string[] // commit ids, creation order
  branches: Record<string, string> // name -> commit id
  branchLane: Record<string, number> // name -> graph lane
  tags: Record<string, string> // name -> commit id
  head: Head
  nextLane: number
  nextSeq: number
}

export interface CommandResult {
  state: GitState
  output?: string
  error?: string
}

export function headCommitId(state: GitState): string {
  return state.head.type === 'branch' ? state.branches[state.head.name] : state.head.id
}

export function currentBranch(state: GitState): string | null {
  return state.head.type === 'branch' ? state.head.name : null
}

function clone(state: GitState): GitState {
  return {
    commits: structuredClone(state.commits),
    order: [...state.order],
    branches: { ...state.branches },
    branchLane: { ...state.branchLane },
    tags: { ...state.tags },
    head: { ...state.head },
    nextLane: state.nextLane,
    nextSeq: state.nextSeq,
  }
}

/** Resolve a ref (branch name, tag, HEAD, or commit id) to a commit id. */
export function resolveRef(state: GitState, ref: string): string | null {
  if (!ref) return null
  if (ref === 'HEAD') return headCommitId(state)
  if (state.branches[ref]) return state.branches[ref]
  if (state.tags[ref]) return state.tags[ref]
  if (state.commits[ref]) return ref
  return null
}

export function ancestors(state: GitState, id: string): Set<string> {
  const seen = new Set<string>()
  const stack = [id]
  while (stack.length) {
    const cur = stack.pop() as string
    if (seen.has(cur)) continue
    seen.add(cur)
    const commit = state.commits[cur]
    if (commit) stack.push(...commit.parents)
  }
  return seen
}

export function isAncestor(state: GitState, maybeAncestor: string, of: string): boolean {
  return ancestors(state, of).has(maybeAncestor)
}

/** How many commits `branch` has that `base` does not (commits ahead). */
export function commitsAhead(state: GitState, branch: string, base: string): number {
  const headId = state.branches[branch]
  const baseId = state.branches[base]
  if (!headId || !baseId) return 0
  const baseAnc = ancestors(state, baseId)
  let count = 0
  for (const id of ancestors(state, headId)) if (!baseAnc.has(id)) count += 1
  return count
}

export function commitMessage(state: GitState, id: string): string {
  return state.commits[id]?.message ?? ''
}

function laneForCurrent(state: GitState): number {
  const branch = currentBranch(state)
  if (branch != null && state.branchLane[branch] != null) return state.branchLane[branch]
  return 0
}

function addCommit(state: GitState, message: string, parents: string[], lane: number): string {
  const id = `c${state.nextSeq}`
  state.commits[id] = { id, parents, message, lane, seq: state.nextSeq }
  state.order.push(id)
  state.nextSeq += 1
  return id
}

/** Move whatever HEAD points at (its branch, or HEAD itself if detached) to id. */
function advanceHead(state: GitState, id: string) {
  if (state.head.type === 'branch') state.branches[state.head.name] = id
  else state.head = { type: 'commit', id }
}

// --- tiny tokenizer that respects quoted strings (for commit -m "msg") ---
function tokenize(input: string): string[] {
  const tokens: string[] = []
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(input))) tokens.push(m[1] ?? m[2] ?? m[3])
  return tokens
}

function ok(state: GitState, output?: string): CommandResult {
  return { state, output }
}
function err(state: GitState, message: string): CommandResult {
  return { state, error: message }
}

function doCommit(state: GitState, args: string[]): CommandResult {
  let message = ''
  const mi = args.indexOf('-m')
  if (mi !== -1 && args[mi + 1] != null) message = args[mi + 1]
  if (!message) message = 'Update configuration'
  if (state.head.type === 'commit') {
    return err(state, "You're in 'detached HEAD'. Switch to a branch before committing.")
  }
  const parent = headCommitId(state)
  const id = addCommit(state, message, [parent], laneForCurrent(state))
  advanceHead(state, id)
  return ok(state, `[${currentBranch(state)} ${id}] ${message}`)
}

function doBranch(state: GitState, args: string[]): CommandResult {
  const name = args[0]
  if (!name) {
    const list = Object.keys(state.branches)
      .map((b) => (b === currentBranch(state) ? `* ${b}` : `  ${b}`))
      .join('\n')
    return ok(state, list)
  }
  if (state.branches[name]) return err(state, `A branch named '${name}' already exists.`)
  state.branches[name] = headCommitId(state)
  state.branchLane[name] = state.nextLane
  state.nextLane += 1
  return ok(state, `Created branch '${name}'`)
}

function switchTo(state: GitState, target: string): CommandResult {
  if (state.branches[target] != null) {
    state.head = { type: 'branch', name: target }
    return ok(state, `Switched to branch '${target}'`)
  }
  const id = resolveRef(state, target)
  if (id) {
    state.head = { type: 'commit', id }
    return ok(state, `HEAD is now at ${id} (detached)`)
  }
  return err(state, `No branch or commit named '${target}'.`)
}

function doCheckout(state: GitState, args: string[]): CommandResult {
  if (args[0] === '-b' || args[0] === '-c') {
    const name = args[1]
    if (!name) return err(state, 'Give the new branch a name.')
    const branchRes = doBranch(state, [name])
    if (branchRes.error) return branchRes
    return switchTo(state, name)
  }
  if (!args[0]) return err(state, 'Specify a branch or commit to switch to.')
  return switchTo(state, args[0])
}

function doMerge(state: GitState, args: string[]): CommandResult {
  const name = args.find((a) => !a.startsWith('-'))
  if (!name) return err(state, 'Specify a branch to merge.')
  const source = state.branches[name] ?? resolveRef(state, name)
  if (!source) return err(state, `No branch named '${name}'.`)
  if (state.head.type !== 'branch') return err(state, 'Switch to a branch before merging.')
  const target = headCommitId(state)
  if (target === source || isAncestor(state, source, target)) {
    return ok(state, 'Already up to date.')
  }
  if (isAncestor(state, target, source)) {
    advanceHead(state, source) // fast-forward
    return ok(state, `Fast-forwarded ${currentBranch(state)} to ${name}.`)
  }
  const id = addCommit(state, `Merge branch '${name}'`, [target, source], laneForCurrent(state))
  advanceHead(state, id)
  return ok(state, `Merged '${name}' (merge commit ${id}).`)
}

function doRevert(state: GitState, args: string[]): CommandResult {
  const ref = args.find((a) => !a.startsWith('-'))
  const id = ref ? resolveRef(state, ref) : null
  if (!id) return err(state, 'Specify a commit to revert.')
  if (state.head.type !== 'branch') return err(state, 'Switch to a branch before reverting.')
  const parent = headCommitId(state)
  const original = state.commits[id]
  const newId = addCommit(state, `Revert "${original.message}"`, [parent], laneForCurrent(state))
  advanceHead(state, newId)
  return ok(state, `Reverted ${id} with new commit ${newId}.`)
}

function doReset(state: GitState, args: string[]): CommandResult {
  const ref = args.find((a) => !a.startsWith('-'))
  const id = ref ? resolveRef(state, ref) : null
  if (!id) return err(state, 'Specify a commit to reset to (e.g. git reset --hard <id>).')
  if (state.head.type !== 'branch') return err(state, 'Switch to a branch before resetting.')
  state.branches[currentBranch(state) as string] = id
  return ok(state, `Reset ${currentBranch(state)} to ${id}.`)
}

function doTag(state: GitState, args: string[]): CommandResult {
  const name = args[0]
  if (!name) return ok(state, Object.keys(state.tags).join('\n'))
  const target = args[1] ? resolveRef(state, args[1]) : headCommitId(state)
  if (!target) return err(state, `Can't resolve the commit to tag.`)
  state.tags[name] = target
  return ok(state, `Tagged ${target} as '${name}'.`)
}

function doCherryPick(state: GitState, args: string[]): CommandResult {
  const ref = args.find((a) => !a.startsWith('-'))
  const id = ref ? resolveRef(state, ref) : null
  if (!id) return err(state, 'Specify a commit to cherry-pick.')
  if (state.head.type !== 'branch') return err(state, 'Switch to a branch before cherry-picking.')
  const parent = headCommitId(state)
  const original = state.commits[id]
  const newId = addCommit(state, original.message, [parent], laneForCurrent(state))
  advanceHead(state, newId)
  return ok(state, `Cherry-picked ${id} as ${newId}.`)
}

function doLog(state: GitState): CommandResult {
  const lines: string[] = []
  const seen = new Set<string>()
  const stack = [headCommitId(state)]
  while (stack.length) {
    const id = stack.shift() as string
    if (!id || seen.has(id)) continue
    seen.add(id)
    const c = state.commits[id]
    if (!c) continue
    lines.push(`${id}  ${c.message}`)
    stack.push(...c.parents)
  }
  return ok(state, lines.join('\n'))
}

/** Execute one command line against a state, returning a new state. */
export function runCommand(prev: GitState, input: string): CommandResult {
  const tokens = tokenize(input.trim())
  if (tokens.length === 0) return ok(prev)
  if (tokens[0] !== 'git') {
    return err(prev, `Only 'git' commands work here. Try: git commit -m "message"`)
  }
  const sub = tokens[1]
  const args = tokens.slice(2)
  const state = clone(prev)

  switch (sub) {
    case 'commit':
      return doCommit(state, args)
    case 'branch':
      return doBranch(state, args)
    case 'checkout':
    case 'switch':
      return doCheckout(state, args)
    case 'merge':
      return doMerge(state, args)
    case 'revert':
      return doRevert(state, args)
    case 'reset':
      return doReset(state, args)
    case 'tag':
      return doTag(state, args)
    case 'cherry-pick':
      return doCherryPick(state, args)
    case 'log':
      return doLog(state)
    case 'status':
      return ok(
        state,
        state.head.type === 'branch'
          ? `On branch ${state.head.name}`
          : `HEAD detached at ${state.head.id}`,
      )
    default:
      return err(state, `Unsupported here: git ${sub ?? ''}. This level covers the basics.`)
  }
}

/** Build a starting state from a compact spec (used by levels). */
export function makeState(spec: {
  commits: { message: string; branchAtStart?: string }[]
  branches?: Record<string, number> // name -> index into the commit chain (0-based)
  head?: string
}): GitState {
  const state: GitState = {
    commits: {},
    order: [],
    branches: {},
    branchLane: { main: 0 },
    tags: {},
    head: { type: 'branch', name: 'main' },
    nextLane: 1,
    nextSeq: 1,
  }
  let parent: string | null = null
  const chain: string[] = []
  for (const c of spec.commits) {
    const id = addCommit(state, c.message, parent ? [parent] : [], 0)
    chain.push(id)
    parent = id
  }
  state.branches.main = chain[chain.length - 1] ?? ''
  for (const [name, index] of Object.entries(spec.branches ?? {})) {
    state.branches[name] = chain[index]
    if (name !== 'main') {
      state.branchLane[name] = state.nextLane
      state.nextLane += 1
    }
  }
  state.head = { type: 'branch', name: spec.head ?? 'main' }
  return state
}
