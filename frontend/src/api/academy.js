import { api } from './client'

export async function getAcademy({ signal } = {}) {
  const { data } = await api.get('/academy/', { signal })
  return data
}
