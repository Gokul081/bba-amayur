import { api, bootstrapCsrf } from './client'

let currentAdminRequest
export function getCurrentAdmin() {
  if (!currentAdminRequest) {
    currentAdminRequest = api.get('/auth/me/').then(({ data }) => data).finally(() => { currentAdminRequest = null })
  }
  return currentAdminRequest
}

export async function loginAdmin(credentials) {
  await bootstrapCsrf()
  await api.post('/auth/login/', credentials)
  // Django rotates the CSRF cookie during login. Cache the matching token
  // before any subsequent state-changing request is sent.
  await bootstrapCsrf()
  return getCurrentAdmin()
}

export async function logoutAdmin() {
  await bootstrapCsrf()
  const { data } = await api.post('/auth/logout/')
  return data
}

export async function getDashboardSummary() {
  const { data } = await api.get('/admin/dashboard/')
  return data
}

export async function getAdminPlayer(slug) {
  const { data } = await api.get(`/players/${encodeURIComponent(slug)}/`)
  return data
}

const endpoints = {
  players: '/players/',
  categories: '/categories/',
  achievements: '/achievements/',
  tournaments: '/tournaments/',
  enquiries: '/admin/enquiries/',
}

export async function listAdminRecords(resource, params = {}) {
  const { data } = await api.get(endpoints[resource], { params })
  return data
}

export async function listAllAdminRecords(resource, params = {}) {
  const results = []
  let page = 1
  let hasNext = true
  while (hasNext) {
    const data = await listAdminRecords(resource, { ...params, page, page_size: 100 })
    results.push(...data.results)
    hasNext = Boolean(data.next)
    page += 1
  }
  return results
}

export async function saveAdminRecord(resource, idOrSlug, values, { create = false } = {}) {
  const endpoint = endpoints[resource]
  const url = create ? endpoint : `${endpoint}${encodeURIComponent(idOrSlug)}/`
  const payloadValues = { ...values }
  // Existing URLs are for display; only File values should be sent as replacements.
  for (const field of ['profile_image', 'image', 'poster']) {
    if (typeof payloadValues[field] === 'string' && payloadValues[field]) delete payloadValues[field]
  }
  if (resource === 'tournaments' && payloadValues.registration_deadline === '') payloadValues.registration_deadline = null
  const fileValues = Object.entries(payloadValues).filter(([, value]) => value instanceof File)
  let payload = payloadValues
  if (fileValues.length) {
    payload = new FormData()
    Object.entries(payloadValues).forEach(([key, value]) => {
      if (value instanceof File) payload.append(key, value)
      else if (value !== null && value !== undefined) payload.append(key, String(value))
    })
  }
  const { data } = create
    ? await api.post(url, payload)
    : await api.patch(url, payload)
  return data
}

export async function deleteAdminRecord(resource, idOrSlug) {
  const { data } = await api.delete(`${endpoints[resource]}${encodeURIComponent(idOrSlug)}/`)
  return data
}

export async function saveAcademySettings(values, configured) {
  const payloadValues = { ...values }
  // Public image URLs describe the saved image and must never be posted as a replacement file.
  if (typeof payloadValues.hero_image === 'string') delete payloadValues.hero_image
  let payload = payloadValues
  if (typeof File !== 'undefined' && payloadValues.hero_image instanceof File) {
    payload = new FormData()
    Object.entries(payloadValues).forEach(([key, value]) => {
      if (value === null || value === undefined) return
      payload.append(key, value instanceof File ? value : String(value))
    })
  }
  const { data } = configured
    ? await api.patch('/academy/', payload)
    : await api.post('/academy/', payload)
  return data
}
