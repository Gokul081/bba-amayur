import { api } from './client'

export async function listPlayers(params = {}, { signal } = {}) {
  const { data } = await api.get('/players/', { params, signal })
  return data
}

export async function getPlayer(slug, { signal } = {}) {
  const { data } = await api.get(`/players/${encodeURIComponent(slug)}/`, { signal })
  return data
}

export async function listAllPlayers({ signal } = {}) {
  const results = []
  let page = 1
  let hasNext = true
  while (hasNext) {
    const data = await listPlayers({ page, page_size: 100 }, { signal })
    results.push(...data.results)
    hasNext = Boolean(data.next)
    page += 1
  }
  return results
}
