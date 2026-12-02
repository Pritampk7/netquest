/**
 * Typed fetch wrapper. Adds the CSRF header for unsafe methods, normalizes
 * errors into ApiError, and targets the Django API behind the Vite /api proxy.
 */

export interface ApiErrorPayload {
  error?: string
  [key: string]: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly payload: ApiErrorPayload

  constructor(message: string, status: number, payload: ApiErrorPayload = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }

  /** True for network failure or 5xx — the cases worth retrying. */
  get isRetryable(): boolean {
    return this.status === 0 || this.status >= 500
  }
}

export function readCookie(name: string): string {
  if (typeof document === 'undefined') return ''
  const prefix = `${name}=`
  const found = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
  return found ? decodeURIComponent(found.slice(prefix.length)) : ''
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const API_BASE = '/api'

export interface HttpOptions {
  method?: string
  body?: unknown
  signal?: AbortSignal
}

export async function http<T>(path: string, options: HttpOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const headers: Record<string, string> = {}
  let body: string | undefined

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }
  if (!SAFE_METHODS.has(method)) {
    const token = readCookie('csrftoken')
    if (token) headers['X-CSRFToken'] = token
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body,
      credentials: 'same-origin',
      signal: options.signal,
    })
  } catch {
    throw new ApiError('Could not reach the learning API. Check that the server is running.', 0)
  }

  const payload = (await response.json().catch(() => ({}))) as ApiErrorPayload
  if (!response.ok) {
    const message =
      typeof payload.error === 'string' ? payload.error : `Request failed (${response.status})`
    throw new ApiError(message, response.status, payload)
  }
  return payload as T
}
