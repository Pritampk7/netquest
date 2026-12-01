/**
 * The async-first submission hook — the seam between the UI and grading.
 *
 * Today the Django endpoint grades synchronously and returns the full result in
 * one response. The UI, however, models the flow as a state machine
 * (submitting -> grading -> passed/failed) so that when grading moves to a job
 * queue (submit returns a job id, then we poll), only this hook changes and no
 * screen has to be touched.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, queryKeys } from '@/lib/api'
import type { MissionDetail, SubmitResponse } from '@/types/domain'

export type SubmissionPhase =
  | 'idle'
  | 'submitting'
  | 'grading'
  | 'passed'
  | 'failed'
  | 'error'

/** How long we show "sending" before switching to "grading" (feels like a pipeline). */
const GRADING_HANDOFF_MS = 450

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
  const handoffTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearHandoff = () => {
    if (handoffTimer.current) {
      clearTimeout(handoffTimer.current)
      handoffTimer.current = null
    }
  }

  useEffect(() => clearHandoff, [])

  const mutation = useMutation({
    mutationFn: (code: string) => api.submit(slug as string, code),
    onMutate: () => {
      clearHandoff()
      setError(null)
      setResult(null)
      setJustRewarded(false)
      setPhase('submitting')
      handoffTimer.current = setTimeout(() => setPhase('grading'), GRADING_HANDOFF_MS)
    },
    onSuccess: (res) => {
      clearHandoff()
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
      clearHandoff()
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
    clearHandoff()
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
