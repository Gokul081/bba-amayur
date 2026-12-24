import { api } from './client'

export async function submitContact(payload, { signal } = {}) {
  const { data } = await api.post('/contact/', payload, { signal })
  return data
}
