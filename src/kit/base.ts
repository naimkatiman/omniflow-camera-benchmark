/**
 * Shared small things of the world kit: where the built module is served from, the plan types, and the error a
 * page catches when there is no WebGL.
 */
import type { Rect } from '../sim/layout'

/**
 * Address of the folder the built module is served from, with its closing slash. The figure files and the baked sky
 * light are shipped beside the module, so they are found from here whatever page loads it. Written without
 * `new URL(..., import.meta.url)` on purpose: the bundler would inline the file into the module.
 */
export const HERE: string = import.meta.url.slice(0, import.meta.url.lastIndexOf('/') + 1)

export type { Rect }
export type Vec3 = [number, number, number]
/** A point on the floor: [x, z] in metres. */
export type Pt = readonly [number, number]

/** The five states of the one vocabulary. The first four are crowd states; `uncertain` is "the store cannot see". */
export const STATES = ['clear', 'building', 'spilling', 'blocked', 'uncertain'] as const
export type WorldState = (typeof STATES)[number]

/** Thrown by createWorld when the page cannot draw: no WebGL 2, or the renderer could not start. */
export class WorldUnavailable extends Error {
  constructor(reason: string) {
    super(`OmniFlow world: ${reason}`)
    this.name = 'WorldUnavailable'
  }
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi)
}

/** True while the visitor asks for reduced motion. Read each time, so a change in the system setting is followed. */
const reducedQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null
export function reducedMotion(): boolean {
  return reducedQuery?.matches ?? false
}
