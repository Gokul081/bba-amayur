import { api } from './client'

export async function listAchievements(params = {}, { signal } = {}) {
  const { data } = await api.get('/achievements/', { params, signal })
  return data
}
