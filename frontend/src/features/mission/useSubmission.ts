/**
 * The async submission hook — the seam between the UI and grading.
 *
 * Submitting enqueues a grading job; the hook then polls the job to completion,
 * modelling the flow as a state machine (submitting -> grading -> passed/failed).
 * The backend may also grade inline and return the result immediately (eager
 * mode) — the hook handles both shapes, so the mission screen never changes.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, queryKeys } from '@/lib/api'
import type { MissionDetail, SubmissionJob, SubmitResponse } from '@/types/domain'

export type SubmissionPhase =
  | 'idle'
  | 'submitting'
  | 'grading'
  | 'passed'
  | 'failed'
  | 'error'

const POLL_INTERVAL_MS = 900
const POLL_MAX_ATTEMPTS = 80 // ~72s ceiling before giving up

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Poll a queued job to a terminal state; resolves with the grade result. */
async function pollToResult(
  submissionId: number,
  onGrading: () => void,
): Promise<SubmitResponse> {
  onGrading()
  for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt += 1) {
    await delay(POLL_INTERVAL_MS)
    const job = await api.submissionStatus(submissionId)
    if (job.status === 'done' && job.result) return job.result
    if (job.status === 'error') {
      throw new Error(job.error ?? 'Grading failed. Please try again.')
    }
  }
  throw new Error('Grading is taking longer than usual. Please try again in a moment.')
}

/** Resolve a submit response (inline or queued) to the final grade result. */
async function resolveSubmission(job: SubmissionJob, onGrading: () => void): Promise<SubmitResponse> {
  if (job.status === 'done' && job.result) return job.result
  if (job.status === 'error') {
    throw new Error(job.error ?? 'Grading failed. Please try again.')
  }
  return pollToResult(job.submission_id, onGrading)
}

export interface SubmissionState {
  phase: SubmissionPhase
  result: SubmitResponse | null
  error: string | null
  /** True while a submission is in flight (submitting or grading). */
  isBusy: boolean
  /** True only on the transition into a freshly-passed result that awarded XP. */
  justRewarded: boolean
  submit: (code: string) => void
  reset: () => void
  dismissReward: () => void
}

export function useSubmission(slug: string | undefined): SubmissionState {
  const queryClient = useQueryClient()
  const [phase, setPhase] = useState<SubmissionPhase>('idle')
  const [result, setResult] = useState<SubmitResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [justRewarded, setJustRewarded] = useState(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const mutation = useMutation({
    mutationFn: async (code: string): Promise<SubmitResponse> => {
      const job = await api.submit(slug as string, code)
      return resolveSubmission(job, () => {
        // Switch to the grading phase only while still mounted and submitting.
        if (mountedRef.current) setPhase('grading')
      })
    },
    onMutate: () => {
      setError(null)
      setResult(null)
      setJustRewarded(false)
      setPhase('submitting')
    },
    onSuccess: (res) => {
      setResult(res)
      setPhase(res.passed ? 'passed' : 'failed')

      // Reflect the new attempt in the cached mission detail without a refetch.
      queryClient.setQueryData<MissionDetail>(queryKeys.mission(slug ?? ''), (prev) =>
        prev
          ? {
              ...prev,
              ...res.mission,
              last_checks: res.checks,
              last_feedback: res.feedback,
              last_score: res.score,
            }
          : prev,
      )
      // XP, streak, progress and leaderboard all changed on a pass.
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })

      // A reward moment fires only when this pass newly awarded XP.
      if (res.passed && res.xp_awarded > 0 && !res.already_completed) {
        setJustRewarded(true)
      }
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Submission failed. Try again.')
      setPhase('error')
    },
  })

  const submit = useCallback(
    (code: string) => {
      if (!slug) return
      mutation.mutate(code)
    },
    [slug, mutation],
  )

  const reset = useCallback(() => {
    setPhase('idle')
    setResult(null)
    setError(null)
    setJustRewarded(false)
  }, [])

  const dismissReward = useCallback(() => setJustRewarded(false), [])

  return {
    phase,
    result,
    error,
    isBusy: phase === 'submitting' || phase === 'grading',
    justRewarded,
    submit,
    reset,
    dismissReward,
  }
}
