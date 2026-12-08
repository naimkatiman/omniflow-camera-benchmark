/**
 * Switches for frame-time attribution. `?off=tilt,shadow,shoppers` removes the
 * named parts so their cost can be measured one at a time, and `?diag=1`
 * publishes the renderer to the measuring script. Neither is linked from the
 * interface; without them nothing here does anything.
 */
import type { Scene, WebGLRenderer } from 'three'

const query = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search)
const OFF = new Set((query.get('off') ?? '').split(',').map((part) => part.trim()).filter(Boolean))

export const DIAG = query.get('diag') === '1'

export function isOff(part: string): boolean {
  return OFF.has(part)
}

/** A number from the query string, for sweeping one setting without a rebuild. */
export function diagNumber(name: string, fallback: number): number {
  const raw = query.get(name)
  if (raw === null || raw === '') return fallback
  const value = Number(raw)
  return Number.isFinite(value) ? value : fallback
}

/**
 * Hands the renderer and scene to the measuring script. Counters are left to accumulate
 * across the several passes of one frame, so the script reads whole-frame
 * totals instead of the last pass only.
 */
export function publishRenderer(gl: WebGLRenderer, scene: Scene): void {
  if (!DIAG) return
  gl.info.autoReset = false
  const w = window as unknown as { __gl?: WebGLRenderer; __scene?: Scene }
  w.__gl = gl
  w.__scene = scene
}

/** Hands one named piece of live state to the measuring script (motion review). Nothing is published without ?diag=1. */
export function publishDiag(name: string, value: unknown): void {
  if (!DIAG) return
  ;(window as unknown as Record<string, unknown>)[name] = value
}
