/**
 * Shared constants and small helpers for the live layers. Everything here is
 * allocation-free at call time so it is safe inside useFrame.
 */
import { MathUtils, type Color } from 'three'
import type { Pt } from '../../sim/layout'
import type { DataQuality, Snapshot, WalkwayLight, ZoneState } from '../../sim/types'
import { color, stateColor } from '../../theme/tokens'
import { COUNTER, COUNTER_BAR_Y, CUBICLE, STAND } from '../dims'
import { paint, unlit } from '../lighting'

/**
 * Heights of the flat floor layers, lowest first. They are stacked a few
 * millimetres apart so the depth buffer orders them without z-fighting, and
 * all sit above the static model's zone inlays and hairlines.
 */
export const LAYER = {
  wash: 0.02,
  heat: 0.025,
  border: 0.03,
  chevron: 0.034,
  obstruction: 0.038,
  forecast: 0.042,
  disc: 0.046,
  route: 0.05,
  dimension: 0.054,
} as const

/**
 * Heights of things that hang on the static model's props. The static model
 * publishes them in scene/dims.ts; they are gathered here under the names the
 * live layers use.
 */
export const PROP = {
  /** Top of a checkout lane light pole, where the lamp sits in its cup. */
  laneLightY: COUNTER.poleTopY,
  /** Top of the fitting room door opening, where the curtain hangs. */
  curtainTopY: CUBICLE.doorHeight,
  /** Underside of the entrance counter bar. */
  counterBarY: COUNTER_BAR_Y,
  /** Top of the display posts: screens mount from here up. */
  standTopY: STAND.postTop,
} as const

/** Where the chevrons to zone B run: along the cross aisle of zone A, up the centre aisle, and into zone B beside its first rail. */
export const GUIDE_PATH: Pt[] = [[-4.8, 2.05], [-0.6, 2.05], [-0.6, -2.7], [1.7, -4.7]]

export const TAU = Math.PI * 2

/**
 * Token colours for unlit layers (floor marks, lamps, screens). The scene is
 * exposed bright and tone mapped, so a raw token would display off: unlit()
 * returns the value that displays as the token.
 */
export const C = {
  ink: unlit(color.ink),
  inkSoft: unlit(color.inkSoft),
  inkFaint: unlit(color.inkFaint),
  line: unlit(color.line),
  model: unlit(color.model),
  floor: unlit(color.floor),
  card: unlit(color.card),
  system: unlit(color.system),
  clear: unlit(color.clear),
  building: unlit(color.building),
  spilling: unlit(color.spilling),
  blocked: unlit(color.blocked),
  uncertain: unlit(color.uncertain),
  gold: unlit(color.gold),
  maroon: unlit(color.maroon),
  raya: unlit(color.raya),
  stone: unlit(color.garmentStone),
} as const

/** Albedos for lit surfaces (figures, curtains, posts), calibrated the same way as the static model's paint. */
export const LIT = {
  ink: paint(color.ink),
  inkSoft: paint(color.inkSoft),
  system: paint(color.system),
  white: paint(color.model),
  stone: paint(color.garmentStone),
  gold: paint(color.gold),
  maroon: paint(color.maroon),
  raya: paint(color.raya),
  uncertain: paint(color.uncertain),
} as const

export const STATE_COLOR: Record<ZoneState, Color> = {
  clear: unlit(stateColor.clear),
  building: unlit(stateColor.building),
  spilling: unlit(stateColor.spilling),
  blocked: unlit(stateColor.blocked),
}

export const LIGHT_COLOR: Record<WalkwayLight, Color> = { green: C.clear, amber: C.building, red: C.blocked }

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return MathUtils.damp(current, target, lambda, dt)
}

/** Damps an angle along the shortest way round. */
export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let d = (target - current) % TAU
  if (d > Math.PI) d -= TAU
  else if (d < -Math.PI) d += TAU
  return current + d * (1 - Math.exp(-lambda * dt))
}

export function isUncertain(quality: DataQuality): boolean {
  return quality !== 'good'
}

/**
 * Fills out[0..5] with 1 where the area cannot be seen right now. Index
 * follows ShopperView.zone: 0 none, 1 A, 2 B, 3 C, 4 D, 5 walkway. Areas
 * without their own ZoneView follow the store-wide quality.
 */
export function fillUncertain(snap: Snapshot, out: Uint8Array): void {
  const store = isUncertain(snap.store.quality) ? 1 : 0
  out[0] = store
  out[1] = isUncertain(snap.zones.A.quality) ? 1 : 0
  out[2] = isUncertain(snap.zones.B.quality) ? 1 : 0
  out[3] = isUncertain(snap.zones.C.quality) ? 1 : 0
  out[4] = isUncertain(snap.zones.D.quality) ? 1 : 0
  out[5] = store
}

/**
 * Clock for idle motion (walking bob, moving dashes, pulses). It stops while
 * a capture shot is set so stills are repeatable, and it advances once per
 * rendered frame even when two store models are mounted.
 */
const ambient = { t: 0, frame: -1 }
export function tickAmbient(frame: number, dt: number, frozen: boolean): void {
  if (frame === ambient.frame) return
  ambient.frame = frame
  if (!frozen) ambient.t += dt
}
export function ambientTime(): number {
  return ambient.t
}

/** Shared tail of every custom fragment shader, so the unlit layers go through the same tone curve as the lit model. */
export const GLSL_OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
