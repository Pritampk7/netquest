function readCookie(name) {
  if (typeof document === 'undefined') return ''
  const prefix = `${name}=`
  const value = document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix))
  return value ? decodeURIComponent(value.slice(prefix.length)) : ''
}

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase()
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = readCookie('csrftoken')
    if (csrfToken) headers['X-CSRFToken'] = csrfToken
  }

  const response = await fetch(`/api${path}`, {
    credentials: 'same-origin',
    ...options,
    method,
    headers,
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`)
  }
  return payload
}

export const getCsrf = () => request('/auth/csrf/')
export const getAuthMe = () => request('/auth/me/')
export const register = (name, email, password) => request('/auth/register/', {
  method: 'POST',
  body: JSON.stringify({ name, email, password }),
})
export const login = (email, password) => request('/auth/login/', {
  method: 'POST',
  body: JSON.stringify({ email, password }),
})
export const logout = () => request('/auth/logout/', { method: 'POST', body: JSON.stringify({}) })
export const getDashboard = () => request('/dashboard/')
export const getMission = (slug) => request(`/missions/${slug}/`)
export const submitMission = (slug, code) => request(`/missions/${slug}/submit/`, {
  method: 'POST',
  body: JSON.stringify({ code, submission: code }),
})
