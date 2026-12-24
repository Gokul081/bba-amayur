import { beforeEach, describe, expect, it, vi } from 'vitest'

const client = vi.hoisted(() => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }, bootstrapCsrf: vi.fn() }))
vi.mock('./client.js', () => client)

import { getCurrentAdmin, listAllAdminRecords, loginAdmin, logoutAdmin, saveAcademySettings, saveAdminRecord } from './admin.js'

describe('central admin API service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    client.bootstrapCsrf.mockResolvedValue('masked-csrf-token')
  })

  it('refreshes CSRF after successful login before checking the staff session', async () => {
    const steps = []
    client.bootstrapCsrf
      .mockImplementationOnce(async () => { steps.push('csrf-before-login'); return 'pre-login-token' })
      .mockImplementationOnce(async () => { steps.push('csrf-after-login'); return 'post-login-token' })
    client.api.post.mockImplementation(async () => { steps.push('login'); return { data: { detail: 'Signed in.' } } })
    client.api.get.mockImplementation(async () => { steps.push('current-admin'); return { data: { id: 3, username: 'coach' } } })
    await expect(loginAdmin({ username: 'coach', password: 'private' })).resolves.toEqual({ id: 3, username: 'coach' })
    expect(steps).toEqual(['csrf-before-login', 'login', 'csrf-after-login', 'current-admin'])
    expect(client.bootstrapCsrf).toHaveBeenCalledTimes(2)
    expect(client.api.post).toHaveBeenCalledWith('/auth/login/', { username: 'coach', password: 'private' })
    expect(client.api.get).toHaveBeenCalledWith('/auth/me/')
  })

  it('does not continue session initialization if the post-login CSRF refresh fails', async () => {
    client.bootstrapCsrf
      .mockResolvedValueOnce('pre-login-token')
      .mockRejectedValueOnce(new Error('CSRF refresh failed'))
    client.api.post.mockResolvedValue({ data: { detail: 'Signed in.' } })
    await expect(loginAdmin({ username: 'coach', password: 'private' })).rejects.toThrow('CSRF refresh failed')
    expect(client.api.post).toHaveBeenCalledOnce()
    expect(client.api.get).not.toHaveBeenCalled()
  })

  it('restores the staff session, logs out using session API routes, and includes files as multipart data', async () => {
    client.api.get.mockResolvedValue({ data: { id: 3, username: 'coach' } })
    client.api.post.mockResolvedValue({ data: { detail: 'Logged out.' } })
    await getCurrentAdmin()
    await logoutAdmin()
    expect(client.api.get).toHaveBeenCalledWith('/auth/me/')
    expect(client.bootstrapCsrf).toHaveBeenCalledOnce()
    expect(client.api.post).toHaveBeenCalledWith('/auth/logout/')

    const image = new File(['image'], 'portrait.png', { type: 'image/png' })
    client.api.post.mockResolvedValueOnce({ data: { id: 7 } })
    await saveAdminRecord('players', undefined, { full_name: 'Test Player', profile_image: image }, { create: true })
    const [path, payload, config] = client.api.post.mock.calls.at(-1)
    expect(path).toBe('/players/')
    expect(payload).toBeInstanceOf(FormData)
    expect(payload.get('profile_image')).toBe(image)
    expect(config).toBeUndefined()
  })

  it('retains the existing image when editing other fields and omits its URL from the payload', async () => {
    client.api.patch.mockResolvedValue({ data: { id: 7 } })
    await saveAdminRecord('players', 'test-player', {
      full_name: 'Updated Name', profile_image: 'http://localhost:8000/media/players/current.webp',
    })
    expect(client.api.patch).toHaveBeenCalledWith('/players/test-player/', { full_name: 'Updated Name' })
  })

  it('sends a selected academy hero image as multipart and omits an existing image URL', async () => {
    client.api.patch.mockResolvedValue({ data: { configured: true, academy: { hero_image: 'http://localhost:8000/media/academy/hero/new.png' } } })
    const image = new File(['image'], 'hero.png', { type: 'image/png' })
    await saveAcademySettings({ academy_name: 'BBA AMAYUR', hero_image: image }, true)
    const [path, payload] = client.api.patch.mock.calls.at(-1)
    expect(path).toBe('/academy/')
    expect(payload).toBeInstanceOf(FormData)
    expect(payload.get('hero_image')).toBe(image)
    expect(payload.get('academy_name')).toBe('BBA AMAYUR')

    await saveAcademySettings({ academy_name: 'BBA AMAYUR', hero_image: 'http://localhost:8000/media/academy/hero/current.png' }, true)
    expect(client.api.patch).toHaveBeenLastCalledWith('/academy/', { academy_name: 'BBA AMAYUR' })
  })

  it('collects every page for complete category and player selector choices', async () => {
    client.api.get
      .mockResolvedValueOnce({ data: { results: [{ id: 1 }], next: '?page=2' } })
      .mockResolvedValueOnce({ data: { results: [{ id: 2 }], next: null } })
    await expect(listAllAdminRecords('players')).resolves.toEqual([{ id: 1 }, { id: 2 }])
    expect(client.api.get).toHaveBeenNthCalledWith(1, '/players/', { params: { page: 1, page_size: 100 } })
    expect(client.api.get).toHaveBeenNthCalledWith(2, '/players/', { params: { page: 2, page_size: 100 } })
  })
})
