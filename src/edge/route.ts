/**
 * Where a request to the one OmniFlow address goes. The store twin, the checkout analysis and the concourse pages
 * are static files in this deployment. The mobile trial keeps its own service (it holds the trial sessions) and is
 * mounted under /trial/; its page calls its API at /api/, so that goes to the same service.
 */
export type Route =
  | { to: 'assets' }
  | { to: 'redirect'; location: string }
  | { to: 'uplink'; path: string }

export const TRIAL_PREFIX = '/trial'
const API_PREFIX = '/api/'

export function route(pathname: string): Route {
  if (pathname === TRIAL_PREFIX) return { to: 'redirect', location: `${TRIAL_PREFIX}/` }
  if (pathname.startsWith(`${TRIAL_PREFIX}/`)) return { to: 'uplink', path: pathname.slice(TRIAL_PREFIX.length) }
  if (pathname.startsWith(API_PREFIX)) return { to: 'uplink', path: pathname }
  return { to: 'assets' }
}

/**
 * The trial service does not know it is mounted under /trial/. When it redirects to one of its own pages, the
 * prefix goes back on; its API paths and addresses on other sites stay as they are.
 */
export function prefixLocation(location: string, origin: string): string {
  if (location.startsWith('/')) return location.startsWith(API_PREFIX) ? location : `${TRIAL_PREFIX}${location}`
  if (location.startsWith(`${origin}/`)) {
    const rest = location.slice(origin.length)
    return rest.startsWith(API_PREFIX) ? location : `${origin}${TRIAL_PREFIX}${rest}`
  }
  return location
}
