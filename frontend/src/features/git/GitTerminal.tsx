/** A minimal git terminal: a prompt, an output log, and command history recall. */
import { useEffect, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import styles from './Git.module.css'

export type TerminalLine = { kind: 'cmd' | 'out' | 'err'; text: string }

interface GitTerminalProps {
  log: TerminalLine[]
  onRun: (command: string) => void
  /** Set (with a changing `n`) to drop a command into the input, e.g. from a cheat chip. */
  prefill?: { text: string; n: number }
}

export function GitTerminal({ log, onRun, prefill }: GitTerminalProps) {
  const [value, setValue] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [histIdx, setHistIdx] = useState(-1)
  const logRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (prefill && prefill.text) {
      setValue(prefill.text)
      inputRef.current?.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill?.n])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
  }, [log])

  const submit = () => {
    const cmd = value.trim()
    if (!cmd) return
    onRun(cmd)
    setHistory((h) => [...h, cmd])
    setHistIdx(-1)
    setValue('')
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      submit()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (!history.length) return
      const next = histIdx === -1 ? history.length - 1 : Math.max(0, histIdx - 1)
      setHistIdx(next)
      setValue(history[next])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (histIdx === -1) return
      const next = histIdx + 1
      if (next >= history.length) {
        setHistIdx(-1)
        setValue('')
      } else {
        setHistIdx(next)
        setValue(history[next])
      }
    }
  }

  return (
    <div className={styles.terminal} onClick={() => inputRef.current?.focus()}>
      <div className={styles.termBar}>
        <span className={styles.termDot} />
        <span className={styles.termDot} />
        <span className={styles.termDot} />
        <span className={styles.termTitle}>configs — git</span>
      </div>
      <div className={styles.termLog} ref={logRef}>
        {log.length === 0 && (
          <div className={styles.termHintLine}>
            Type a git command and press Enter. Try: git log, or git status.
          </div>
        )}
        {log.map((line, i) => (
          <div
            key={i}
            className={`${styles.termLine} ${line.kind === 'err' ? styles.termErr : ''} ${
              line.kind === 'cmd' ? styles.termCmd : ''
            }`}
          >
            {line.kind === 'cmd' ? `$ ${line.text}` : line.text}
          </div>
        ))}
      </div>
      <div className={styles.termInputRow}>
        <ChevronRight size={15} className={styles.termPrompt} />
        <input
          ref={inputRef}
          className={styles.termInput}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="git commit -m &quot;…&quot;"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="git command"
        />
      </div>
    </div>
  )
}
