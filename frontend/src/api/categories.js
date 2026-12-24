import { api } from './client'

export async function listCategories(params = {}, { signal } = {}) {
  const { data } = await api.get('/categories/', { params, signal })
  return data
}

export async function listAllCategories({ signal } = {}) {
  const results = []
  let page = 1
  let hasNext = true
  while (hasNext) {
    const data = await listCategories({ page, page_size: 100 }, { signal })
    results.push(...data.results)
    hasNext = Boolean(data.next)
    page += 1
  }
  return results
}
