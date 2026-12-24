const API_ORIGIN = 'https://bba-amayur-api.onrender.com'
const API_PREFIX = '/api/v1'

function isApiRequest(pathname) {
  return pathname === API_PREFIX || pathname.startsWith(`${API_PREFIX}/`)
}

function keepRedirectOnFrontend(response, frontendUrl, backendUrl) {
  const location = response.headers.get('Location')
  if (!location) return response

  let redirectUrl
  try {
    redirectUrl = new URL(location, backendUrl)
  } catch {
    return response
  }

  // Django may return an absolute redirect to its Render host. Keep that
  // redirect on this Worker origin so the browser never bypasses the proxy.
  const apiHostname = new URL(API_ORIGIN).hostname
  if (
    redirectUrl.hostname !== apiHostname
    || !['http:', 'https:'].includes(redirectUrl.protocol)
    || redirectUrl.port
  ) return response

  const headers = new Headers(response.headers)
  headers.set('Location', `${frontendUrl.origin}${redirectUrl.pathname}${redirectUrl.search}${redirectUrl.hash}`)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export default {
  async fetch(request, env) {
    const frontendUrl = new URL(request.url)
    if (!isApiRequest(frontendUrl.pathname)) {
      return env.ASSETS.fetch(request)
    }

    // Build from pathname + search to retain the complete API route and query.
    const backendUrl = new URL(`${frontendUrl.pathname}${frontendUrl.search}`, API_ORIGIN)
    const backendRequest = new Request(backendUrl, request)
    const response = await fetch(backendRequest, { redirect: 'manual' })

    return keepRedirectOnFrontend(response, frontendUrl, backendUrl)
  },
}
