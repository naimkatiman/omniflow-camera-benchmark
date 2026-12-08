/**
 * Heights and offsets of the static model that are not in the floor plan.
 * The live layers (curtains, lamps, screens, gauges) read these so the moving
 * parts land exactly on the static shell. Metres, model-local.
 */
import { COUNTERS, COUNTER_SIZE, FITTING_ROOM, STORE } from '../sim/layout'

export const WALL = {
  height: 1.3,
  /** The shopfront is cut lower so the camera sees in. */
  frontHeight: 0.5,
  thickness: 0.18,
  /** Height of the ink line inlaid along the top of every cut wall. It stands a hair proud so it reads as inlay. */
  cap: 0.006,
  /**
   * Width of that line, on store walls, cubicle panels and display panels alike. A hairline down the middle of the
   * cut, not a lid: the wall top itself stays white. Three centimetres is a pixel from the overview and three in the
   * closest shot; at twice that it read as tape along the wall.
   */
  capWidth: 0.03,
} as const

export const SLAB = {
  /** How far the base runs past the outer wall face. */
  lip: 0.4,
  thickness: 0.5,
  cornerRadius: 0.7,
  /** A hair below the floor plane so the two never fight for depth. */
  top: -0.004,
} as const

/** Top of the studio table in model-local y. */
export const TABLE_Y = SLAB.top - SLAB.thickness

/** Outer footprint of the base slab. */
export const SLAB_RECT = {
  x0: STORE.x0 - WALL.thickness - SLAB.lip,
  x1: STORE.x1 + WALL.thickness + SLAB.lip,
  z0: STORE.z0 - WALL.thickness - SLAB.lip,
  z1: STORE.z1 + WALL.thickness + SLAB.lip,
} as const

/**
 * Fitting room shell. The scene builds partitions, jambs, header, bench,
 * mirror and hooks. The live layer hangs the curtain in the door opening and
 * puts the lamp on the header.
 */
export const CUBICLE = {
  height: 2.0,
  panel: 0.06,
  /** Width of the fixed return on each side of a door. */
  jamb: 0.15,
  /** The beam over the door that doubles as curtain pelmet. Spans y from doorHeight to height. */
  headerHeight: 0.12,
  /** z of the door plane (front face of the cubicle row). */
  doorZ: FITTING_ROOM.z0 + FITTING_ROOM.d,
  /** Clear opening the curtain has to cover. */
  doorWidth: FITTING_ROOM.w - 0.3,
  doorHeight: 1.88,
  /** Centre height of the door lamp: an indicator bar on the front face of the header, half way up it. */
  lampY: 1.94,
} as const

/** Checkout counter body and its lane light pole. */
export const COUNTER = {
  bodyHeight: COUNTER_SIZE.h - 0.05,
  topY: COUNTER_SIZE.h,
  /** The pole stands on the counter's north-west corner (customer side). */
  poleDx: -COUNTER_SIZE.w / 2 + 0.09,
  poleDz: -COUNTER_SIZE.d / 2 + 0.09,
  /** The pole ends in an empty cup at this height: the live lamp sits in it. */
  poleTopY: 2.12,
  lampRadius: 0.1,
} as const

export function lanePoleTop(counterIndex: number): [number, number, number] {
  const c = COUNTERS[counterIndex]
  return [c.x + COUNTER.poleDx, COUNTER.poleTopY, c.z + COUNTER.poleDz]
}

/** Free-standing posts for the sale sign, fitting display and checkout screen. The screen mounts above postTop. */
export const STAND = {
  baseRadius: 0.24,
  postRadius: 0.024,
  postTop: 1.42,
} as const

/** Underside of the entrance people counter bar. Matches PROP.counterBarY in the live layers. */
export const COUNTER_BAR_Y = 2.3

/**
 * Festive rigging: two threads strung along the walkway between two goal frames that stand outside the
 * through-route. Everything hangs well above head height: the lowest tassel clears a 1.7 m figure by a metre,
 * so no ornament can be read as sitting on somebody's head.
 */
export const FESTIVE = {
  postHeight: 3.95,
  /** West of the checkout zone (x < 5), so no post stands on the queue's south rope. */
  x0: -4.4,
  x1: 4.4,
  /** Posts stand just outside the walkway edges. */
  zNorth: 5.28,
  zSouth: 8.72,
  /** The two ornament threads. */
  rows: [6.25, 7.75],
  sag: 0.3,
  /** Size of the larger and the smaller ornament against the geometry in build/ornaments.ts. */
  scales: [0.78, 0.64],
} as const

/** Distance between the two store centres in the side by side comparison. */
export const COMPARE_HALF_GAP = (SLAB_RECT.x1 - SLAB_RECT.x0) / 2 + 1.3
