/**
 * The main walkway: how much of its width is left for people passing the
 * checkout queue, and how many get through.
 *
 * Clear width follows the rule in the research file (topic queue-sim):
 * walkway width, minus 0.2 m at each wall, minus the queue's intrusion,
 * where each standing person is a 0.3 m disc with 0.5 m of room around the
 * queue, and leftover gaps under 0.6 m are unusable. Thresholds are
 * borrowed footway guidance, not a Malaysian standard.
 */
import {
  CLEAR_WIDTH_AMBER_M, CLEAR_WIDTH_GREEN_M, QUEUE_PATH_LINE, WALKWAY, WALKWAY_WIDTH_M,
} from './layout'
import { DT_S, WALK } from './params'
import { inThroughRoute } from './queues'
import type { WalkwayLight } from './types'
import { PH, shopperById, type WalkwaySim, type World } from './world'

/** Width a walker can use when nobody stands in the walkway. */
export const USABLE_WIDTH_M = WALKWAY_WIDTH_M - WALK.wallBufferM
/** Half-extent of one standing person's footprint across the walkway: disc plus buffer. */
const REACH_M = WALK.discRadiusM + WALK.lateralBufferM
const BAND_LO = WALKWAY.z0 + WALK.wallBufferM / 2
const BAND_HI = WALKWAY.z1 - WALK.wallBufferM / 2
const LINE_X = QUEUE_PATH_LINE[0][0]
const LIGHTS: WalkwayLight[] = ['green', 'amber', 'red']

export function createWalkway(): WalkwaySim {
  return {
    clearWidthM: USABLE_WIDTH_M, blockedPct: 0, light: 0, blockedS: 0, spill: 0,
    lineEndZ: 0, passable: true, passTimes: [], redSinceSample: false,
  }
}

/**
 * Clear width at one cross-section of the walkway, metres. `zs` are the
 * positions across the walkway of the people standing at that section.
 * The answer is the widest free gap; a gap too narrow to walk counts as none.
 */
export function clearWidthAcross(zs: readonly number[]): number {
  const sorted = [...zs].sort((a, b) => a - b)
  let widest = 0
  let cursor = BAND_LO
  for (const z of sorted) {
    const lo = z - REACH_M
    const hi = z + REACH_M
    if (hi <= BAND_LO || lo >= BAND_HI) continue
    if (lo - cursor > widest) widest = lo - cursor
    if (hi > cursor) cursor = hi
  }
  if (BAND_HI - cursor > widest) widest = BAND_HI - cursor
  return widest < WALK.minGapM ? 0 : Math.min(widest, USABLE_WIDTH_M)
}

/** 0 green (2.0 m or more), 1 amber (1.5 to 2.0 m), 2 red (below 1.5 m: two people can no longer pass). */
export function lightIndex(clearWidthM: number): number {
  if (clearWidthM >= CLEAR_WIDTH_GREEN_M) return 0
  if (clearWidthM >= CLEAR_WIDTH_AMBER_M) return 1
  return 2
}

export function lightName(index: number): WalkwayLight {
  return LIGHTS[index]
}

/** Share of the usable width taken by the queue, 0 to 100. */
export function blockedPercent(clearWidthM: number): number {
  return Math.round(100 * (1 - Math.min(1, clearWidthM / USABLE_WIDTH_M)))
}

// Scratch, rewritten on every call.
const memberX: number[] = []
const memberZ: number[] = []
const section: number[] = []

/** Re-measures the walkway from where checkout queue members stand right now. One call per fixed step. */
export function measureWalkway(w: World): void {
  const wk = w.walkway
  memberX.length = 0
  memberZ.length = 0
  let spill = 0
  let lineEndZ = 0
  for (const id of w.checkout.queue) {
    const s = shopperById(w, id)
    if (s === null || s.phase !== PH.payQueue) continue
    if (inThroughRoute(s.x, s.z)) spill++
    if (s.x < WALKWAY.x0 || s.x > WALKWAY.x1 || s.z + REACH_M <= BAND_LO || s.z - REACH_M >= BAND_HI) continue
    memberX.push(s.x)
    memberZ.push(s.z)
    if (Math.abs(s.x - LINE_X) < 0.5 && s.z + REACH_M > lineEndZ) lineEndZ = s.z + REACH_M
  }
  // The narrowest cross-section decides. A section is taken at each member and
  // includes everyone whose footprint reaches it along the walkway.
  let clear = USABLE_WIDTH_M
  for (let i = 0; i < memberX.length; i++) {
    section.length = 0
    for (let j = 0; j < memberX.length; j++) if (Math.abs(memberX[j] - memberX[i]) <= REACH_M) section.push(memberZ[j])
    const c = clearWidthAcross(section)
    if (c < clear) clear = c
  }
  wk.spill = spill
  wk.clearWidthM = clear
  wk.blockedPct = blockedPercent(clear)
  wk.light = lightIndex(clear)
  wk.lineEndZ = lineEndZ
  wk.passable = clear >= WALK.minGapM
  if (wk.light === 2) {
    wk.blockedS += DT_S
    wk.redSinceSample = true
  }
  let drop = 0
  while (drop < wk.passTimes.length && wk.passTimes[drop] < w.timeS - WALK.flowWindowS) drop++
  if (drop > 0) wk.passTimes.splice(0, drop)
}

/**
 * Notes a shopper who walked through the gate line during this step: the
 * line the queue stands on, from the walkway's inner edge to the shopfront.
 * The exit door straddles that line, so both people leaving along the
 * walkway and people leaving the counters cross it.
 */
export function notePass(w: World, prevX: number, x: number, z: number): void {
  if ((prevX - LINE_X) * (x - LINE_X) >= 0) return
  if (!inThroughRoute(x, z)) return
  w.walkway.passTimes.push(w.timeS)
}

/**
 * Passers per minute per metre of clear width over the rolling window.
 * When the walkway is fully cut the width is floored at the narrowest
 * usable gap, so the figure stays finite while people squeeze through.
 */
export function flowPerMinPerM(wk: WalkwaySim): number {
  const perMin = (wk.passTimes.length * 60) / WALK.flowWindowS
  return perMin / Math.max(wk.clearWidthM, WALK.minGapM)
}
