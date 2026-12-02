/**
 * Streams AI-mentor coaching over Server-Sent Events. Uses fetch (not
 * EventSource, which can't POST or send CSRF) and reads the response body as a
 * stream, appending each token delta to `text` for a live, typed-out feel.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { readCookie } from '@/lib/api/http'
import type { MentorMode } from '@/types/domain'

export type MentorPhase = 'idle' | 'streaming' | 'done' | 'error'

export interface MentorState {
  phase: MentorPhase
  text: string
  mode: MentorMode | null
  error: string | null
  ask: (mode: MentorMode, code: string) => void
  reset: () => void
}

export function useMentor(slug: string | undefined): MentorState {
  const [phase, setPhase] = useState<MentorPhase>('idle')
  const [text, setText] = useState('')
  const [mode, setMode] = useState<MentorMode | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    setPhase('idle')
    setText('')
    setMode(null)
    setError(null)
  }, [])

  const ask = useCallback(
    (nextMode: MentorMode, code: string) => {
      if (!slug) return
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setPhase('streaming')
      setText('')
      setMode(nextMode)
      setError(null)

      const run = async () => {
        try {
          const res = await fetch(`/api/missions/${slug}/mentor/`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-CSRFToken': readCookie('csrftoken'),
            },
            credentials: 'same-origin',
            body: JSON.stringify({ mode: nextMode, code }),
            signal: controller.signal,
          })

          if (!res.ok || !res.body) {
            const payload = await res.json().catch(() => ({}))
            throw new Error(payload.error ?? 'The mentor is unavailable right now.')
          }

          const reader = res.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''

          for (;;) {
            const { value, done } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            const events = buffer.split('\n\n')
            buffer = events.pop() ?? '' // keep the trailing partial event
            for (const event of events) {
              const line = event.trim()
              if (!line.startsWith('data:')) continue
              const json = line.slice(5).trim()
              if (!json) continue
              const parsed = JSON.parse(json) as {
                type: string
                text?: string
                message?: string
              }
              if (parsed.type === 'delta' && parsed.text) {
                setText((prev) => prev + parsed.text)
              } else if (parsed.type === 'done') {
                setPhase('done')
              } else if (parsed.type === 'error') {
                setError(parsed.message ?? 'The mentor hit an error.')
                setPhase('error')
              }
            }
          }
          // Stream closed without an explicit terminal event.
          setPhase((prev) => (prev === 'streaming' ? 'done' : prev))
        } catch (err) {
          if (controller.signal.aborted) return // superseded or unmounted
          setError(err instanceof Error ? err.message : 'The mentor is unavailable right now.')
          setPhase('error')
        }
      }

      void run()
    },
    [slug],
  )

  return { phase, text, mode, error, ask, reset }
}
