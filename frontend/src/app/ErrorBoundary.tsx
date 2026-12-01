/**
 * Catches render-time errors in a route subtree so one broken screen degrades to
 * a recoverable message instead of white-screening the whole app. Resets on
 * navigation via the `resetKey` prop (the current pathname).
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import styles from './ErrorBoundary.module.css'

interface Props {
  children: ReactNode
  resetKey?: string
}
interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidUpdate(prev: Props) {
    // A route change clears a prior error so the next screen can render.
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Surfaced in dev; a real deployment would forward this to an error tracker.
    console.error('Route error:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className={styles.box} role="alert">
          <h2>This screen hit an error</h2>
          <p>Something went wrong while rendering. You can retry or move to another screen.</p>
          <button type="button" onClick={() => this.setState({ error: null })}>
            <RotateCcw size={14} /> Retry
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
