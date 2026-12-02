/**
 * "Config Control" — Git taught through a network engineer's day. Each level is
 * a real operational scenario (version configs, test safely, roll back, review),
 * with a goal the simulator checks live.
 */
import {
  type GitState,
  commitMessage,
  commitsAhead,
  currentBranch,
  headCommitId,
  isAncestor,
  makeState,
} from './engine'

export interface Level {
  id: string
  title: string
  scenario: string
  objective: string
  teaches: string[]
  cheats: string[]
  hint: string
  xp: number
  initial: () => GitState
  goal: (s: GitState) => boolean
  goalLabel: string
}

export const LEVELS: Level[] = [
  {
    id: 'commit-a-change',
    title: 'Version your first config',
    scenario:
      "Your team keeps the core switch configs in Git instead of a folder full of `backup-final-v3-REAL.txt` files. You just added an MOTD banner. In Git, a saved change is a commit — a permanent, labelled snapshot you can always return to.",
    objective: 'Record your change as a commit with a clear message.',
    teaches: ['git commit'],
    cheats: ['git commit -m "message"'],
    hint: 'Run: git commit -m "Add MOTD banner". The -m flag sets the commit message.',
    xp: 60,
    goalLabel: 'main has a new commit on top of the baseline',
    initial: () => makeState({ commits: [{ message: 'Baseline core switch config' }] }),
    goal: (s) => s.order.length >= 2 && currentBranch(s) === 'main',
  },
  {
    id: 'branch-to-test',
    title: 'Test a risky change safely',
    scenario:
      "You want to re-tune OSPF timers, but you will NOT experiment on production. A branch is a parallel line of history — a sandbox copy of the config you can change freely without touching `main`. Create one, switch to it, and make two commits.",
    objective: 'Create a branch named test-ospf, switch to it, and make 2 commits on it.',
    teaches: ['git branch', 'git switch', 'git checkout -b'],
    cheats: ['git checkout -b test-ospf', 'git commit -m "message"'],
    hint: 'git checkout -b test-ospf creates and switches in one step. Then commit twice.',
    xp: 90,
    goalLabel: 'test-ospf exists, is checked out, and is 2 commits ahead of main',
    initial: () =>
      makeState({ commits: [{ message: 'Baseline config' }, { message: 'Add VLAN 20' }] }),
    goal: (s) =>
      s.branches['test-ospf'] != null &&
      currentBranch(s) === 'test-ospf' &&
      commitsAhead(s, 'test-ospf', 'main') >= 2,
  },
  {
    id: 'merge-reviewed',
    title: 'Ship the reviewed change',
    scenario:
      'The OSPF change passed peer review. Time to bring it into production. Merging folds one branch’s commits into another. Switch to main and merge test-ospf so the change becomes part of the live config history.',
    objective: 'From main, merge the test-ospf branch.',
    teaches: ['git merge'],
    cheats: ['git switch main', 'git merge test-ospf'],
    hint: 'Switch to main first (git switch main), then git merge test-ospf.',
    xp: 90,
    goalLabel: "test-ospf's work is now part of main's history",
    initial: () => {
      const s = makeState({ commits: [{ message: 'Baseline config' }] })
      // pre-build a diverged test-ospf branch for the learner to merge
      s.branches['test-ospf'] = s.order[0]
      s.branchLane['test-ospf'] = s.nextLane++
      s.head = { type: 'branch', name: 'test-ospf' }
      const mk = (msg: string) => {
        const id = `c${s.nextSeq}`
        s.commits[id] = { id, parents: [headCommitId(s)], message: msg, lane: 1, seq: s.nextSeq++ }
        s.order.push(id)
        s.branches['test-ospf'] = id
      }
      mk('OSPF: enable area 0')
      mk('OSPF: tune hello/dead timers')
      s.head = { type: 'branch', name: 'main' }
      return s
    },
    goal: (s) => isAncestor(s, s.branches['test-ospf'], s.branches['main']),
  },
  {
    id: 'tag-golden',
    title: 'Mark a golden config',
    scenario:
      'Audit season. You want a permanent, human-friendly label on the exact config that is known-good, so anyone can find it later. A tag is a named bookmark on a commit. Tag the current main config as golden-v1.',
    objective: 'Tag the latest commit on main as golden-v1.',
    teaches: ['git tag'],
    cheats: ['git tag golden-v1'],
    hint: 'git tag golden-v1 tags whatever HEAD points at right now.',
    xp: 70,
    goalLabel: "a tag 'golden-v1' points at main's latest commit",
    initial: () =>
      makeState({
        commits: [
          { message: 'Baseline config' },
          { message: 'Add VLAN 20' },
          { message: 'Harden SSH access' },
        ],
      }),
    goal: (s) => s.tags['golden-v1'] === s.branches['main'],
  },
  {
    id: 'rollback-revert',
    title: 'Roll back a change that broke BGP',
    scenario:
      "The last commit dropped a BGP neighbor and the core is flapping. You need to undo it — but on a shared, audited config you never erase history. git revert creates a NEW commit that cancels out a previous one, leaving a clean trail of what happened. Revert the bad commit.",
    objective: 'Revert the most recent commit (the bad BGP change) on main.',
    teaches: ['git revert'],
    cheats: ['git revert HEAD'],
    hint: 'git revert HEAD creates a new commit that undoes the latest one. (reset would erase history — avoid it on shared configs.)',
    xp: 100,
    goalLabel: "main's latest commit reverses the bad change (history preserved)",
    initial: () =>
      makeState({
        commits: [
          { message: 'Baseline config' },
          { message: 'Add loopback for BGP' },
          { message: 'Bad change: remove BGP neighbor' },
        ],
      }),
    goal: (s) => commitMessage(s, headCommitId(s)).startsWith('Revert') && s.order.length >= 4,
  },
  {
    id: 'cherry-pick-hotfix',
    title: 'Pull one hotfix across devices',
    scenario:
      'A teammate fixed an ACL typo on the hotfix branch, but that branch also has unfinished work you do NOT want yet. git cherry-pick copies a single commit onto your branch. From main, cherry-pick just the ACL fix.',
    objective: 'Cherry-pick the ACL fix commit from hotfix onto main.',
    teaches: ['git cherry-pick'],
    cheats: ['git log   (to see commit ids)', 'git cherry-pick <id>'],
    hint: 'Run git log on hotfix or read the graph to find the ACL fix commit id, then git cherry-pick <id> while on main.',
    xp: 110,
    goalLabel: 'the ACL fix is now the latest commit on main',
    initial: () => {
      const s = makeState({
        commits: [{ message: 'Baseline config' }, { message: 'Add VLAN 30' }],
      })
      s.branches['hotfix'] = s.order[0]
      s.branchLane['hotfix'] = s.nextLane++
      const mk = (msg: string) => {
        const id = `c${s.nextSeq}`
        s.commits[id] = { id, parents: [s.branches['hotfix']], message: msg, lane: 1, seq: s.nextSeq++ }
        s.order.push(id)
        s.branches['hotfix'] = id
      }
      mk('Fix ACL typo on Gi0/1')
      mk('WIP: experimental QoS (do not ship)')
      return s
    },
    goal: (s) => commitMessage(s, headCommitId(s)).startsWith('Fix ACL typo') && currentBranch(s) === 'main',
  },
]

export function levelById(id: string | undefined): Level | undefined {
  return LEVELS.find((l) => l.id === id)
}

export function totalGitXp(): number {
  return LEVELS.reduce((sum, l) => sum + l.xp, 0)
}
