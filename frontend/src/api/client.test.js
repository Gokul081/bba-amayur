import { describe, expect, it } from 'vitest'
import { api, resolveMediaUrl } from './client.js'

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
})
