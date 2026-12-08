/**
 * Queue geometry, where people join, and the shuffle forward. A queue is an
 * ordered list of shopper ids; member k stands on slot k of the current
 * polyline, one slot every QUEUE_SPACING_M. Used by both the fitting queue
 * and the checkout queue.
 *
 * The checkout queue is roped. People join the straight line from behind its
 * tail, along the line, and the roped serpentine at the open end of its last
 * lane, from where they walk the lanes to their place. When the queue is
 * re-laid, whoever is left outside the new ropes walks round and joins again
 * the same way (setQueueLayout in checkout.ts).
 */
import {
  FITTING_QUEUE_PATH, NAV_NODES, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, QUEUE_SPACING_M, WALKWAY, type Pt,
} from './layout'
import { dist, headingOf, pointAlong, polylineLength, queueSlots } from './geometry'
import { turnToward } from './movement'
import { DT_S, QUEUE } from './params'
import type { QueueLayout } from './types'
import { shopperById, type Mover, type World } from './world'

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

const LINE_LENGTH_M = polylineLength(LINE_PATH_WITH_OVERFLOW)
const SERPENTINE_END = QUEUE_PATH_SERPENTINE[QUEUE_PATH_SERPENTINE.length - 1]
const SERPENTINE_BEFORE_END = QUEUE_PATH_SERPENTINE[QUEUE_PATH_SERPENTINE.length - 2]
/** How far outside the open end of the last lane a newcomer steps into the serpentine, metres. */
const MOUTH_OUTSIDE_M = 0.55
/**
 * Where people enter the roped serpentine: just outside the open end of its
 * last lane, on the lane's own line, clear of the posts either side.
 */
export const SERPENTINE_MOUTH: Pt = ((): Pt => {
  const dx = SERPENTINE_END[0] - SERPENTINE_BEFORE_END[0]
  const dz = SERPENTINE_END[1] - SERPENTINE_BEFORE_END[1]
  const len = Math.hypot(dx, dz) || 1
  return [SERPENTINE_END[0] + (dx / len) * MOUTH_OUTSIDE_M, SERPENTINE_END[1] + (dz / len) * MOUTH_OUTSIDE_M]
})()
/** A newcomer has entered the serpentine once this close to its mouth, metres. */
const MOUTH_REACH_M = 0.35
/** A member this close to a polyline is walking on it, metres. */
const ON_PATH_M = 0.08
/** A member further than this from their place is walking to it, not shuffling up, metres. */
const FAR_M = QUEUE_SPACING_M * 1.6
/** Two members count as standing the other way round in a lane only when they are further apart along it than this, metres. */
const ORDER_SLACK_M = 0.1

export function paySlots(layout: QueueLayout): Pt[] {
  return layout === 'line' ? LINE_SLOTS : SERPENTINE_SLOTS
}

/** The polyline the checkout queue stands on in a layout. */
export function payPath(layout: QueueLayout): Pt[] {
  return layout === 'line' ? LINE_PATH_WITH_OVERFLOW : QUEUE_PATH_SERPENTINE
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
 * Where a newcomer should walk to in order to join an open queue: a step to
 * the side of the next free slot, on the side people arrive from, so they
 * walk up beside the line and not down it. Writes into `out`.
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

export function fitJoinPoint(w: World, out: Pt): void {
  approachPoint(FIT_SLOTS, w.fitting.queue.length, FIT_ARRIVAL_SIDE, out)
}

/**
 * Where a newcomer walks to in order to join the checkout queue. Straight
 * line: a step behind the next free place, on the line itself, so nobody
 * comes at it through the rope. Serpentine: its mouth.
 */
export function payJoinPoint(w: World, out: Pt): void {
  if (w.checkout.layout === 'serpentine') {
    out[0] = SERPENTINE_MOUTH[0]
    out[1] = SERPENTINE_MOUTH[1]
    return
  }
  const k = Math.min(w.checkout.queue.length, LINE_SLOTS.length - 1)
  const behind = pointAlong(LINE_PATH_WITH_OVERFLOW, Math.min(LINE_LENGTH_M, k * QUEUE_SPACING_M + QUEUE.approachOffsetM))
  out[0] = behind[0]
  out[1] = behind[1]
}

/** True once a walker heading for the checkout queue is where they become part of it. */
export function payJoinReached(w: World, x: number, z: number): boolean {
  if (w.checkout.layout === 'serpentine') return dist(x, z, SERPENTINE_MOUTH[0], SERPENTINE_MOUTH[1]) <= MOUTH_REACH_M
  const slot = slotAt(LINE_SLOTS, w.checkout.queue.length)
  return dist(x, z, slot[0], slot[1]) <= QUEUE.joinRadiusM
}

// Result of the last nearestOnPath call.
let nearS = 0
let nearX = 0
let nearZ = 0
let nearD = 0

/** The point of a polyline nearest to (x, z): its arc length from the head, the point, and the distance to it. */
function nearestOnPath(path: readonly Pt[], x: number, z: number): void {
  nearD = Infinity
  let walked = 0
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]
    const b = path[i + 1]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const len2 = dx * dx + dz * dz
    const len = Math.sqrt(len2)
    const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / len2)) : 0
    const px = a[0] + dx * t
    const pz = a[1] + dz * t
    const d = Math.hypot(x - px, z - pz)
    if (d < nearD - 1e-9) {
      nearD = d
      nearS = walked + len * t
      nearX = px
      nearZ = pz
    }
    walked += len
  }
}

/**
 * Where a member far from their place steps next. They keep to the roped
 * lanes: along the queue's polyline toward their place. Someone not on it
 * yet (a newcomer at the mouth) first steps straight onto it. Writes into `out`.
 */
function laneStep(path: readonly Pt[], x: number, z: number, slotS: number, step: number, out: Pt): void {
  nearestOnPath(path, x, z)
  if (nearD <= ON_PATH_M) {
    const next = pointAlong(path, nearS + Math.min(step, Math.max(-step, slotS - nearS)))
    out[0] = next[0]
    out[1] = next[1]
    return
  }
  const move = Math.min(step, nearD)
  out[0] = x + ((nearX - x) / nearD) * move
  out[1] = z + ((nearZ - z) / nearD) * move
}

const next: Pt = [0, 0]

/** How far a member still has to go along the queue line, from the head: further for someone not yet at its far end. */
function lineOrderM(path: readonly Pt[], x: number, z: number): number {
  nearestOnPath(path, x, z)
  return nearS + nearD
}

/**
 * Two people who stepped into a roped lane almost together walk it in the order they stand in, whoever was counted
 * first: nobody overtakes inside a lane. Looks at neighbours in the order who are both still walking to their
 * places, and swaps the pair that stands the other way round.
 */
function keepLaneOrder(w: World, ids: number[], slots: readonly Pt[], path: readonly Pt[]): void {
  for (let k = 1; k < ids.length; k++) {
    const ahead = shopperById(w, ids[k - 1])
    const behind = shopperById(w, ids[k])
    if (ahead === null || behind === null) continue
    const aSlot = slotAt(slots, k - 1)
    const bSlot = slotAt(slots, k)
    if (dist(ahead.x, ahead.z, aSlot[0], aSlot[1]) <= FAR_M || dist(behind.x, behind.z, bSlot[0], bSlot[1]) <= FAR_M) continue
    if (lineOrderM(path, behind.x, behind.z) < lineOrderM(path, ahead.x, ahead.z) - ORDER_SLACK_M) {
      ids[k - 1] = behind.id
      ids[k] = ahead.id
    }
  }
}

/**
 * Moves every member one step toward its slot. Members go head first and
 * never close in on the person ahead, which gives the accordion wave of a
 * real line. A member far from its slot (they have just entered the
 * serpentine) walks there at a brisker pace, along the lanes when the
 * queue's polyline is given. Someone who joined from beside the person
 * ahead goes round them at the distance they already are, not through.
 * `lead` is whoever has just been called out of the queue and is still
 * walking away from its head: the new head keeps the same gap to them.
 */
export function stepQueue(
  w: World, ids: number[], slots: readonly Pt[], path: readonly Pt[] | null = null, lead: Mover | null = null,
): void {
  if (path !== null) keepLaneOrder(w, ids, slots, path)
  let aheadX = lead === null ? 0 : lead.x
  let aheadZ = lead === null ? 0 : lead.z
  let hasAhead = lead !== null
  for (let k = 0; k < ids.length; k++) {
    const s = shopperById(w, ids[k])
    if (s === null) continue
    const slot = slotAt(slots, k)
    const dx = slot[0] - s.x
    const dz = slot[1] - s.z
    const d = Math.hypot(dx, dz)
    let moved = false
    if (d > 0.01) {
      const far = d > FAR_M
      const step = Math.min(d, (far ? QUEUE.reformSpeed : QUEUE.shuffleSpeed) * DT_S)
      if (far && path !== null) {
        laneStep(path, s.x, s.z, Math.min(k, slots.length - 1) * QUEUE_SPACING_M, step, next)
      } else {
        next[0] = s.x + (dx / d) * step
        next[1] = s.z + (dz / d) * step
      }
      const gapNow = hasAhead ? dist(s.x, s.z, aheadX, aheadZ) : Infinity
      let gapNext = hasAhead ? dist(next[0], next[1], aheadX, aheadZ) : Infinity
      if (gapNext < QUEUE.minGapM && gapNext < gapNow && gapNext > 1e-6 && gapNow < QUEUE.minGapM) {
        // Already inside the gap, beside the person ahead: go round them at this distance, if that leads to the place.
        const roundX = aheadX + ((next[0] - aheadX) * gapNow) / gapNext
        const roundZ = aheadZ + ((next[1] - aheadZ) * gapNow) / gapNext
        if (dist(roundX, roundZ, slot[0], slot[1]) < d - 1e-6) {
          next[0] = roundX
          next[1] = roundZ
          gapNext = gapNow
        }
      }
      if (gapNext >= QUEUE.minGapM || gapNext >= gapNow) {
        s.vx = (next[0] - s.x) / DT_S
        s.vz = (next[1] - s.z) / DT_S
        s.x = next[0]
        s.z = next[1]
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
    if (moved && d > 0.3) s.heading = headingOf(s.vx, s.vz)
    else if (fx !== 0 || fz !== 0) turnToward(s, headingOf(fx, fz))
    aheadX = s.x
    aheadZ = s.z
    hasAhead = true
  }
}
