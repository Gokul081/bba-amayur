import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

export function resolveMediaUrl(value) {
  if (!value || typeof value !== 'string') return value
  if (/^(data:|blob:|https?:|\/\/)/i.test(value)) return value
  const fallbackOrigin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin
  const apiOrigin = new URL(API_BASE_URL, fallbackOrigin).origin
  return new URL(value.replace(/^\/?/, '/'), apiOrigin).toString()
}

let csrfToken = null

export async function bootstrapCsrf() {
  // Clear first so a failed refresh can never leave an expired token in use.
  csrfToken = null
  const { data } = await api.get('/auth/csrf/')
  if (typeof data?.csrf_token !== 'string' || !data.csrf_token) {
    throw new Error('The CSRF endpoint did not return a token.')
  }
  csrfToken = data.csrf_token
  return csrfToken
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase()
  if (!['get', 'head', 'options'].includes(method)) {
    if (!csrfToken) await bootstrapCsrf()
    config.headers['X-CSRFToken'] = csrfToken
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('bba-admin-session-expired'))
    } else if (error.response?.status === 403 && typeof window !== 'undefined' && !String(error.config?.url || '').includes('/auth/')) {
      try {
        await api.get('/auth/me/')
      } catch (authError) {
        if ([401, 403].includes(authError.response?.status)) window.dispatchEvent(new CustomEvent('bba-admin-session-expired'))
      }
    }
    return Promise.reject(error)
  },
)
