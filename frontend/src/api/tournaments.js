import { api } from './client'

export async function listTournaments(params = {}, { signal } = {}) {
  const { data } = await api.get('/tournaments/', { params, signal })
  return data
}

export async function getTournament(slug, { signal } = {}) {
  const { data } = await api.get(`/tournaments/${encodeURIComponent(slug)}/`, { signal })
  return data
}
