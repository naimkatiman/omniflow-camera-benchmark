// How the deck was opened: capture mode, print mode, motion preferences, asset base.

export interface DeckEnv {
  /** ?still=1: deterministic capture. No ambient motion, no glides, media on their last frame. */
  still: boolean
  /** ?print=1: all ten slides, last step each, notes underneath, one per page. */
  print: boolean
  /** The viewer asked the system for less motion. */
  reducedMotion: boolean
  /** True when nothing may animate: still, print or reduced motion. */
  calm: boolean
  /** ?motion=off keeps every panel on its DOM drawing and never shows a motion file. */
  motionFiles: boolean
  /** Base URL for files in public/, always ending in a slash. */
  assetBase: string
}

function truthy(value: string | null): boolean {
  return value !== null && value !== '0' && value !== 'false' && value !== 'off'
}

export function readEnv(): DeckEnv {
  const query = new URLSearchParams(window.location.search)
  const still = truthy(query.get('still'))
  const print = truthy(query.get('print'))
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const base = import.meta.env.BASE_URL || './'
  return {
    still,
    print,
    reducedMotion,
    calm: still || print || reducedMotion,
    motionFiles: query.get('motion') === null ? true : truthy(query.get('motion')),
    assetBase: base.endsWith('/') ? base : `${base}/`,
  }
}

/** Resolve a path from slides.ts ("art/phone.svg") against the asset base. */
export function assetUrl(env: Pick<DeckEnv, 'assetBase'>, path: string): string {
  return `${env.assetBase}${path.replace(/^\/+/, '')}`
}
