/**
 * Domain models — mirror the Django API (learning/serializers.py & views.py).
 * Keep these in sync with the backend; they are the shared contract.
 */

export type MissionStatus = 'completed' | 'available' | 'locked'
export type TrackLevel = 'beginner' | 'intermediate' | 'advanced'
export type TaskType = 'python_function' | 'ansible_playbook' | 'concept' | (string & {})
export type EditorLanguage = 'python' | 'yaml'
export type EvaluationMode = 'yaml_structure' | 'isolated_python_tests'

export interface AuthUser {
  id: number
  name: string
  email: string
  initials: string
}

export interface AuthResponse {
  authenticated: boolean
  user?: AuthUser
}

export interface Profile {
  name: string
  total_xp: number
  current_streak: number
  longest_streak: number
  rank: string
  level: number
  xp_to_next_level: number
}

export interface MissionSummary {
  id: number
  slug: string
  day_number: number
  title: string
  summary: string
  duration_minutes: number
  xp_reward: number
  task_type: TaskType
  editor_language: EditorLanguage
  track_level: TrackLevel
  status: MissionStatus
  score: number
  xp_awarded: number
  attempts_count: number
}

export interface Track {
  slug: string
  title: string
  subtitle: string
  description: string
  level: TrackLevel
  order: number
  estimated_days: number
  icon: string
  completed_count: number
  mission_count: number
  progress: number
  missions: MissionSummary[]
}

export interface Skill {
  slug: string
  title: string
  score: number
}

export interface LeaderboardRow {
  rank: number
  name: string
  xp: number
  level: number
  is_current_user: boolean
}

export interface Stats {
  completed_missions: number
  total_missions: number
  overall_progress: number
}

export interface DashboardResponse {
  profile: Profile
  user: AuthUser
  stats: Stats
  tracks: Track[]
  today_mission: MissionSummary | null
  skills: Skill[]
  leaderboard: LeaderboardRow[]
}

export interface EvaluationCriterion {
  id: string
  label: string
  points: number
}

export interface CheckResult {
  name: string
  points: number
  passed: boolean
  message: string
}

export interface MissionDetail extends MissionSummary {
  track: { slug: string; title: string; level: TrackLevel }
  lesson: string
  challenge: string
  starter_code: string
  hint: string
  sample_input: string
  last_feedback: string[]
  last_checks: CheckResult[]
  last_score: number | null
  evaluation_criteria: EvaluationCriterion[]
  evaluation_mode: EvaluationMode
  /** Whether the AI mentor is enabled on this server. */
  mentor_enabled: boolean
}

export type MentorMode = 'hint' | 'review'

export interface GitProgress {
  completed_level_ids: string[]
  earned_xp: number
  total_xp: number
  total_levels: number
}

export interface GitCompleteResponse {
  xp_awarded: number
  already_completed: boolean
  profile: Profile
  progress: GitProgress
}

export interface SubmitResponse {
  passed: boolean
  score: number
  feedback: string[]
  checks: CheckResult[]
  xp_awarded: number
  already_completed: boolean
  attempts_count: number
  profile: Profile
  mission: MissionSummary
}

/** Grading job lifecycle, returned by submit and the poll endpoint. */
export type SubmissionJobStatus = 'queued' | 'running' | 'done' | 'error'

export interface SubmissionJob {
  submission_id: number
  status: SubmissionJobStatus
  /** Present once status is 'done' — the full grade payload. */
  result?: SubmitResponse
  /** Present once status is 'error'. */
  error?: string
  error_status?: number
}
