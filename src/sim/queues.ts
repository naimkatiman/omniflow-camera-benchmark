/**
 * Queue geometry and the shuffle forward. A queue is an ordered list of
 * shopper ids; member k stands on slot k of the current polyline, one slot
 * every QUEUE_SPACING_M. Used by both the fitting queue and the checkout
 * queue.
 */
import {
  FITTING_QUEUE_PATH, NAV_NODES, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, QUEUE_SPACING_M, WALKWAY, type Pt,
} from './layout'
import { dist, headingOf, queueSlots } from './geometry'
import { turnToward } from './movement'
import { DT_S, QUEUE } from './params'
import type { QueueLayout } from './types'
import { shopperById, type World } from './world'

export const FIT_SLOTS: Pt[] = queueSlots(FITTING_QUEUE_PATH, QUEUE_SPACING_M)

const LINE_END = QUEUE_PATH_LINE[QUEUE_PATH_LINE.length - 1]
/**
 * The straight line as people actually stand in it. The layout polyline
 * ends 0.6 m from the shopfront, so a line of more than 13 has nowhere to
 * go: it doubles back beside itself, one place to the west, up the walkway.
 */
export const LINE_PATH_WITH_OVERFLOW: Pt[] = [
  ...QUEUE_PATH_LINE,
  [LINE_END[0] - QUEUE_SPACING_M, LINE_END[1]],
  [LINE_END[0] - QUEUE_SPACING_M, WALKWAY.z0 + 0.1],
]
export const LINE_SLOTS: Pt[] = queueSlots(LINE_PATH_WITH_OVERFLOW, QUEUE_SPACING_M)
export const SERPENTINE_SLOTS: Pt[] = queueSlots(QUEUE_PATH_SERPENTINE, QUEUE_SPACING_M)

export function paySlots(layout: QueueLayout): Pt[] {
  return layout === 'line' ? LINE_SLOTS : SERPENTINE_SLOTS
}

/** Slot k, or the last slot when the queue is longer than its polyline. */
export function slotAt(slots: readonly Pt[], k: number): Pt {
  return slots[Math.min(k, slots.length - 1)]
}

/** True for a point at or beyond the walkway's inner edge: in the through-route or the door strip south of it. */
export function inThroughRoute(x: number, z: number): boolean {
  return z >= WALKWAY.z0 && x >= WALKWAY.x0 && x <= WALKWAY.x1
}

/** How many of the first `count` slots of a layout stand in the through-route. */
export function slotsInThroughRoute(slots: readonly Pt[], count: number): number {
  let n = 0
  for (let k = 0; k < Math.min(count, slots.length); k++) if (inThroughRoute(slots[k][0], slots[k][1])) n++
  return n
}

/**
 * Where a newcomer should walk to in order to join: a step to the side of
 * the next free slot, on the side people arrive from, so they walk up
 * beside the line and not down it. Writes into `out`.
 */
function approachPoint(slots: readonly Pt[], length: number, from: Pt, out: Pt): void {
  const k = Math.min(length, slots.length - 1)
  const here = slots[k]
  const a = slots[k > 0 ? k - 1 : 0]
  const b = slots[k > 0 ? k : 1]
  const tx = b[0] - a[0]
  const tz = b[1] - a[1]
  const tl = Math.hypot(tx, tz) || 1
  // The two normals of the queue direction; take the one facing the arrival side.
  let nx = -tz / tl
  let nz = tx / tl
  if (nx * (from[0] - here[0]) + nz * (from[1] - here[1]) < 0) { nx = -nx; nz = -nz }
  out[0] = here[0] + nx * QUEUE.approachOffsetM
  out[1] = here[1] + nz * QUEUE.approachOffsetM
}

/** Fitting shoppers arrive along the lane south of the queue. */
const FIT_ARRIVAL_SIDE: Pt = [(NAV_NODES.cLaneE[0] + NAV_NODES.cLaneW[0]) / 2, NAV_NODES.cLaneE[1] + 1.5]
/** Checkout shoppers arrive from the centre of the store. */
const PAY_ARRIVAL_SIDE: Pt = NAV_NODES.dWest

export function fitJoinPoint(w: World, out: Pt): void {
  approachPoint(FIT_SLOTS, w.fitting.queue.length, FIT_ARRIVAL_SIDE, out)
}

export function payJoinPoint(w: World, out: Pt): void {
  approachPoint(paySlots(w.checkout.layout), w.checkout.queue.length, PAY_ARRIVAL_SIDE, out)
}

/**
 * Moves every member one step toward its slot. Members go head first and
 * never close in on the person ahead, which gives the accordion wave of a
 * real line. A member far from its slot (the layout just changed) walks
 * there at a brisker pace.
 */
export function stepQueue(w: World, ids: readonly number[], slots: readonly Pt[]): void {
  let aheadX = 0
  let aheadZ = 0
  for (let k = 0; k < ids.length; k++) {
    const s = shopperById(w, ids[k])
    if (s === null) continue
    const slot = slotAt(slots, k)
    const dx = slot[0] - s.x
    const dz = slot[1] - s.z
    const d = Math.hypot(dx, dz)
    let moved = false
    if (d > 0.01) {
      const speed = d > QUEUE_SPACING_M * 1.6 ? QUEUE.reformSpeed : QUEUE.shuffleSpeed
      const step = Math.min(d, speed * DT_S)
      const nx = s.x + (dx / d) * step
      const nz = s.z + (dz / d) * step
      const gapNow = k > 0 ? dist(s.x, s.z, aheadX, aheadZ) : Infinity
      const gapNext = k > 0 ? dist(nx, nz, aheadX, aheadZ) : Infinity
      if (gapNext >= QUEUE.minGapM || gapNext >= gapNow) {
        s.vx = (nx - s.x) / DT_S
        s.vz = (nz - s.z) / DT_S
        s.x = nx
        s.z = nz
        moved = true
      }
    }
    if (!moved) {
      s.vx = 0
      s.vz = 0
    }
    // Face up the line: toward the slot ahead, and the head of the line faces where slot 0 points.
    const to = k > 0 ? slotAt(slots, k - 1) : slots[0]
    const fromPt = k > 0 ? slot : slots[1]
    const fx = to[0] - fromPt[0]
    const fz = to[1] - fromPt[1]
    if (moved && d > 0.3) s.heading = headingOf(dx, dz)
    else if (fx !== 0 || fz !== 0) turnToward(s, headingOf(fx, fz))
    aheadX = s.x
    aheadZ = s.z
  }
}
