import { useEffect, useState } from 'react'

export default function useApiQuery(key, load) {
  const [state, setState] = useState({ key: null, loading: true, data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    let current = true
    setState({ key, loading: true, data: null, error: null })
    Promise.resolve(load(controller.signal))
      .then((data) => current && setState({ key, loading: false, data, error: null }))
      .catch((error) => {
        if (current && error.code !== 'ERR_CANCELED' && error.name !== 'AbortError') {
          setState({ key, loading: false, data: null, error })
        }
      })
    return () => {
      current = false
      controller.abort()
    }
  }, [key])

  if (state.key !== key) return { loading: true, data: null, error: null }
  return state
}
