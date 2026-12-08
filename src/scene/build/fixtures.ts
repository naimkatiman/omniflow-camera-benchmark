/**
 * Free-standing things: display posts, the privacy notice totem, the entrance
 * people counter, the 5G mast, staff lockers, and the rigging the festive
 * ornaments hang from. Screens, lamps and ornaments themselves are elsewhere.
 *
 * The zone sensors are ceiling devices and the ceiling of this model is cut
 * away, so they are not built: a puck on a stem that hangs from nothing read
 * as a plate floating over people's heads and left a shadow with no caster.
 */
import {
  CHECKOUT_SCREEN, ENTRANCE, ENTRANCE_SENSOR, FITTING_DISPLAY, PRIVACY_NOTICE, SALE_SIGN, STORE, type Pt,
} from '../../sim/layout'
import { COUNTER_BAR_Y, FESTIVE, STAND, WALL } from '../dims'
import { blend, paint, unlit } from '../lighting'
import { color } from '../../theme/tokens'
import { tone } from '../materials'
import type { GeoBatch } from './GeoBatch'
import { LineBatch } from './hairlines'
import type { Batches } from './shell'

/** The notice board face, for the text that is laid over it. Local frame: origin at board centre, +z out of the face. */
export const PRIVACY_BOARD = {
  x: PRIVACY_NOTICE[0],
  z: PRIVACY_NOTICE[1],
  /** Turned a little towards people coming in through the entrance. */
  ry: -0.2,
  width: 1.2,
  height: 1.76,
  centreY: 1.12,
  thickness: 0.05,
} as const

/** Cloth of the sale banner above the back wall of zone B. */
export const BANNER = {
  x: 4.75,
  z: STORE.z0 - WALL.thickness / 2,
  width: 5.4,
  height: 1.12,
  centreY: 2.62,
} as const

/** Top of the 5G mast on the back wall. */
export const MAST_TOP: [number, number, number] = [13.4, 3.62, STORE.z0 - WALL.thickness / 2]

/** Height of an ornament thread at x: a shallow hang between the two end bars. */
export function threadY(x: number): number {
  const mid = (FESTIVE.x0 + FESTIVE.x1) / 2
  const half = (FESTIVE.x1 - FESTIVE.x0) / 2
  const u = (x - mid) / half
  return FESTIVE.postHeight - 0.03 - FESTIVE.sag * (1 - u * u)
}

function stand(b: Batches, at: Pt): void {
  const [x, z] = at
  b.satin.cyl(STAND.baseRadius - 0.03, STAND.baseRadius, 0.022, x, 0.011, z, tone.ink, undefined, 28)
  b.satin.cyl(STAND.postRadius, STAND.postRadius, STAND.postTop - 0.02, x, 0.02 + (STAND.postTop - 0.02) / 2, z, tone.ink, undefined, 10)
  b.satin.cyl(0.04, 0.04, 0.05, x, STAND.postTop - 0.025, z, tone.ink, undefined, 12)
}

function privacyTotem(b: Batches): void {
  const p = PRIVACY_BOARD
  b.at(p.x, 0, p.z, p.ry, () => {
    b.satin.rbox(p.width * 0.86, 0.03, 0.46, 0.01, 0, 0.015, 0, tone.ink, undefined, 1)
    b.satin.box(0.04, p.centreY - p.height / 2, 0.04, -p.width * 0.3, (p.centreY - p.height / 2) / 2, 0, tone.ink)
    b.satin.box(0.04, p.centreY - p.height / 2, 0.04, p.width * 0.3, (p.centreY - p.height / 2) / 2, 0, tone.ink)
    b.matte.rbox(p.width, p.height, p.thickness, 0.014, 0, p.centreY, 0, tone.white, undefined, 1)
    // Ink back, so the board reads as a made object from behind too.
    b.satin.box(p.width - 0.03, p.height - 0.03, 0.006, 0, p.centreY, -p.thickness / 2 - 0.002, tone.ink)
  })
}

/**
 * The people counter over the entrance: a portal of two square posts on weighted feet carrying the sensor bar. Built
 * heavy enough to read as a gate from the overview: on thin rods the bar looked like the top edge of a pane of glass.
 */
function entranceCounter(b: Batches): void {
  const z = ENTRANCE_SENSOR[1]
  const x0 = ENTRANCE.x0 + 0.06
  const x1 = ENTRANCE.x1 - 0.06
  const barH = 0.11
  const barD = 0.18
  const post = 0.07
  for (const x of [x0, x1]) {
    b.satin.rbox(0.3, 0.03, 0.34, 0.01, x, 0.015, z, tone.ink, undefined, 1)
    b.satin.rbox(post, COUNTER_BAR_Y, post, 0.012, x, COUNTER_BAR_Y / 2, z, tone.ink, undefined, 1)
  }
  // The bar: a white housing over an ink shadow line, with a gold end cap where each post meets it.
  b.satin.box(x1 - x0 + post, 0.012, barD - 0.04, (x0 + x1) / 2, COUNTER_BAR_Y + 0.006, z, tone.ink)
  b.matte.rbox(x1 - x0 + 0.16, barH, barD, 0.02, (x0 + x1) / 2, COUNTER_BAR_Y + 0.012 + barH / 2, z, tone.white, undefined, 1)
  for (const x of [x0 - 0.085, x1 + 0.085]) b.satin.box(0.006, barH - 0.04, barD - 0.05, x, COUNTER_BAR_Y + 0.012 + barH / 2, z, tone.gold)
  // Sensor windows on the underside, evenly across the opening.
  for (let i = 0; i < 4; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / 4
    b.satin.box(0.32, 0.006, 0.07, x, COUNTER_BAR_Y - 0.002, z, tone.ink)
  }
}

function mast(b: Batches): void {
  const [x, top, z] = MAST_TOP
  const foot = WALL.height + WALL.cap
  b.matte.rbox(0.3, 0.16, 0.2, 0.02, x, foot + 0.08, z, tone.white, undefined, 1)
  b.satin.cyl(0.018, 0.022, top - foot - 0.16, x, (top + foot + 0.16) / 2, z, tone.ink, undefined, 10)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    b.matte.rbox(0.13, 0.46, 0.045, 0.014, x + Math.sin(a) * 0.1, top - 0.36, z + Math.cos(a) * 0.1, tone.white, { ry: a }, 1)
  }
  b.satin.ball(0.034, x, top + 0.01, z, tone.system)
}

function staffCorner(b: Batches): void {
  const x0 = 11.4
  const x1 = 14.8
  const depth = 0.44
  const h = 1.22
  const zc = STORE.z0 + depth / 2
  b.satin.box(x1 - x0 - 0.06, 0.06, depth - 0.08, (x0 + x1) / 2, 0.03, zc, tone.ink)
  b.matte.rbox(x1 - x0, h - 0.06, depth, 0.014, (x0 + x1) / 2, 0.06 + (h - 0.06) / 2, zc, tone.white)
  const doors = 7
  const dw = (x1 - x0) / doors
  for (let i = 0; i < doors; i++) {
    if (i > 0) b.satin.box(0.008, h - 0.16, 0.004, x0 + i * dw, 0.06 + (h - 0.06) / 2, zc + depth / 2 + 0.001, tone.ink)
    b.satin.box(0.012, 0.1, 0.014, x0 + (i + 0.82) * dw, 0.78, zc + depth / 2 + 0.007, tone.ink)
    // Vent slots near the top of each door.
    for (let s = 0; s < 3; s++) b.satin.box(dw * 0.42, 0.008, 0.003, x0 + (i + 0.5) * dw, 1.02 + s * 0.035, zc + depth / 2 + 0.001, tone.ink)
  }
  // Bench in front, clear of the staff break point.
  const bx = 13.0
  const bz = STORE.z0 + 0.82
  b.matte.rbox(2.3, 0.05, 0.34, 0.014, bx, 0.455, bz, tone.whiteTop, undefined, 1)
  for (const sx of [-1, 1]) {
    b.satin.box(0.03, 0.43, 0.03, bx + sx * 1.02, 0.215, bz - 0.12, tone.ink)
    b.satin.box(0.03, 0.43, 0.03, bx + sx * 1.02, 0.215, bz + 0.12, tone.ink)
  }
}

/** Pale brass of the festive frames and the cord between them: the gold token let down with white, then a touch of ink. */
const BRASS = blend(blend(color.gold, color.model, 0.42), color.ink, 0.14)
const brass = paint(BRASS)
/**
 * The cord between the frames: a faint unbroken thread. A hairline, so it is given as the colour it shows, and
 * strung a little under full strength: across the whole walkway it must stay quieter than the route and the hatch.
 */
const CORD = { width: 0.02, tint: unlit(blend(BRASS, color.ink, 0.2)), alpha: 0.9, steps: 30 }

/**
 * The frames are brass, not ink: four metres of black rod over a pale floor read as stray lines drawn across the
 * walkway. Everything above the weighted feet goes into `fine` and casts no shadow: a post this tall throws a
 * stripe two metres long, a step away from its own foot.
 */
function festiveRigging(b: Batches, fine: GeoBatch, lines: LineBatch): void {
  const { x0, x1, zNorth, zSouth, postHeight, rows } = FESTIVE
  const barY = postHeight - 0.03
  const brace = 0.42
  for (const x of [x0, x1]) {
    // A goal frame at each end: two posts on weighted feet, a cross bar, and a knee brace in each corner.
    for (const z of [zNorth, zSouth]) {
      const inward = z === zNorth ? 1 : -1
      b.satin.cyl(0.17, 0.2, 0.035, x, 0.0175, z, tone.ink, undefined, 24)
      b.satin.cyl(0.05, 0.062, 0.1, x, 0.085, z, tone.ink, undefined, 14)
      fine.cyl(0.04, 0.05, postHeight - 0.13, x, 0.13 + (postHeight - 0.13) / 2, z, brass, undefined, 12)
      fine.ball(0.062, x, postHeight + 0.03, z, tone.gold)
      fine.rod(x, barY - brace, z, x, barY, z + inward * brace, 0.02, brass, 6)
    }
    fine.rod(x, barY, zNorth, x, barY, zSouth, 0.03, brass)
    // A gold eye on the bar where each thread is tied off.
    for (const z of rows) fine.ball(0.042, x, barY, z, tone.gold)
  }
  for (const z of rows) {
    const points: [number, number, number][] = []
    for (let i = 0; i <= CORD.steps; i++) {
      const x = x0 + ((x1 - x0) * i) / CORD.steps
      points.push([x, threadY(x), z])
    }
    lines.thread(points, CORD.width, CORD.tint, CORD.alpha, true)
  }
}

function bannerFrame(b: Batches): void {
  const top = BANNER.centreY + BANNER.height / 2 + 0.07
  const foot = WALL.height + WALL.cap
  for (const sx of [-1, 1]) {
    const x = BANNER.x + sx * (BANNER.width / 2 + 0.07)
    b.satin.cyl(0.05, 0.05, 0.03, x, foot + 0.015, BANNER.z, tone.ink, undefined, 12)
    b.satin.cyl(0.02, 0.02, top - foot, x, (top + foot) / 2, BANNER.z, tone.ink, undefined, 10)
    b.satin.ball(0.032, x, top + 0.01, BANNER.z, tone.gold)
  }
  b.satin.rod(BANNER.x - BANNER.width / 2 - 0.07, top - 0.05, BANNER.z, BANNER.x + BANNER.width / 2 + 0.07, top - 0.05, BANNER.z, 0.013, tone.ink)
}

/**
 * `fine` takes the tall thin parts: drawn like the rest, but their shadow would read as nothing but a stripe on the
 * floor. `lines` takes what is thinner than a pixel from the overview; a caller that only wants the solid parts
 * (the kit cuts single fixtures out of this) may leave it out.
 */
export function buildFixtures(b: Batches, fine: GeoBatch, lines: LineBatch = new LineBatch()): void {
  stand(b, SALE_SIGN)
  stand(b, FITTING_DISPLAY)
  stand(b, CHECKOUT_SCREEN)
  privacyTotem(b)
  entranceCounter(b)
  mast(b)
  staffCorner(b)
  festiveRigging(b, fine, lines)
  bannerFrame(b)
}
