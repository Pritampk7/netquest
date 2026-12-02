"""Server-side registry of the Git track's levels.

The frontend plays the levels and decides when one is solved; the backend owns the
XP value of each level so a client can't claim an arbitrary amount, and awards it
once. (A future hardening can replay the command log server-side to also verify
the solve itself.) Keep the ids in sync with frontend/src/features/git/levels.ts.
"""

GIT_LEVELS = [
    {"id": "commit-a-change", "xp": 60},
    {"id": "branch-to-test", "xp": 90},
    {"id": "merge-reviewed", "xp": 90},
    {"id": "tag-golden", "xp": 70},
    {"id": "rollback-revert", "xp": 100},
    {"id": "cherry-pick-hotfix", "xp": 110},
]

GIT_LEVEL_XP = {level["id"]: level["xp"] for level in GIT_LEVELS}
GIT_LEVEL_IDS = set(GIT_LEVEL_XP)
TOTAL_GIT_XP = sum(level["xp"] for level in GIT_LEVELS)

GIT_SKILL_SLUG = "version-control"
GIT_SKILL_TITLE = "Version control (Git)"
