export function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return 'Date not provided'
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return 'Date not provided'
  return new Intl.DateTimeFormat('en-IN', options).format(date)
}

export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data
  if (data?.detail) return data.detail
  if (data && typeof data === 'object') {
    const first = Object.values(data).flat().find((message) => typeof message === 'string')
    if (first) return first
  }
  if (!error?.response) return 'The academy service is not reachable right now. Please try again shortly.'
  return fallback
}

export function medalTone(position = '') {
  const value = position.toLowerCase()
  if (/\b(first|1st|winner|champion|gold)\b/.test(value)) return 'gold'
  if (/\b(second|2nd|runner|silver)\b/.test(value)) return 'silver'
  if (/\b(third|3rd|bronze)\b/.test(value)) return 'bronze'
  return 'default'
}

export function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'BBA'
}
