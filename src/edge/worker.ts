/**
 * The Worker in front of the OmniFlow address. It runs only for /trial and /api (wrangler.jsonc, run_worker_first);
 * every other request is answered from the static files without it.
 */
import { prefixLocation, route } from './route'

interface Service {
  fetch(request: Request): Promise<Response>
}
interface Env {
  /** The static files of this deployment. */
  ASSETS: Service
  /** The mobile trial service (omniflow-live-uplink). */
  UPLINK: Service
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const target = route(url.pathname)
    if (target.to === 'assets') return env.ASSETS.fetch(request)
    if (target.to === 'redirect') {
      return new Response(null, { status: 308, headers: { Location: `${target.location}${url.search}` } })
    }

    // Same host, so the service's same-origin check on its API still holds; only the path loses the prefix.
    const forward = new URL(url)
    forward.pathname = target.path
    const response = await env.UPLINK.fetch(new Request(forward, request))
    const location = response.headers.get('Location')
    if (location === null || url.pathname.startsWith('/api/')) return response
    const headers = new Headers(response.headers)
    headers.set('Location', prefixLocation(location, url.origin))
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  },
}
