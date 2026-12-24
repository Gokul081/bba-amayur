import { describe, expect, it, vi } from 'vitest'
import { api, bootstrapCsrf, resolveMediaUrl } from './client.js'

describe('shared Axios configuration', () => {
  it('sends session cookies to the environment-based API base URL', () => {
    expect(api.defaults.withCredentials).toBe(true)
    expect(api.defaults.baseURL).toMatch(/\/api\/v1$/)
    expect(api.defaults.timeout).toBeGreaterThan(0)
  })

  it('resolves relative media paths against the API host while preserving absolute and preview URLs', () => {
    expect(resolveMediaUrl('/media/players/photo.webp')).toBe('http://localhost:8000/media/players/photo.webp')
    expect(resolveMediaUrl('media/players/photo.webp')).toBe('http://localhost:8000/media/players/photo.webp')
    expect(resolveMediaUrl('https://cdn.example.test/photo.webp')).toBe('https://cdn.example.test/photo.webp')
    expect(resolveMediaUrl('data:image/png;base64,abc')).toBe('data:image/png;base64,abc')
  })

  it('uses the newest CSRF token and blocks writes when refreshing it fails', async () => {
    const originalAdapter = api.defaults.adapter
    const adapter = vi.fn()
    const makeResponse = (config, data) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
    adapter
      .mockImplementationOnce(async (config) => makeResponse(config, { csrf_token: 'pre-login-token' }))
      .mockImplementationOnce(async (config) => makeResponse(config, { csrf_token: 'post-login-token' }))
      .mockImplementationOnce(async (config) => makeResponse(config, { created: true }))
      .mockRejectedValueOnce(new Error('CSRF refresh unavailable'))
      .mockRejectedValueOnce(new Error('CSRF refresh unavailable'))
    api.defaults.adapter = adapter

    try {
      await bootstrapCsrf()
      await bootstrapCsrf()
      await api.post('/players/', { full_name: 'Test player' })
      expect(adapter.mock.calls[2][0].headers.get('X-CSRFToken')).toBe('post-login-token')

      await expect(bootstrapCsrf()).rejects.toThrow('CSRF refresh unavailable')
      await expect(api.post('/players/', { full_name: 'Blocked player' })).rejects.toThrow('CSRF refresh unavailable')
      expect(adapter).toHaveBeenCalledTimes(5)
      expect(adapter.mock.calls[4][0].url).toBe('/auth/csrf/')
    } finally {
      api.defaults.adapter = originalAdapter
    }
  })
})
