/**
 * What the console knows. Each delivered reading replaces the last value
 * from its node and feeds the rate estimates; nothing here ever looks at
 * the store itself. When no reading arrives the values simply stay as they
 * were, which is why the manager's numbers freeze during an outage while
 * the store carries on. A reading that arrives late after an outage goes
 * into the history at the time it was captured, flagged as backfilled, and
 * is never shown as the present.
 */
import { NODE, NODES, type ObsSim } from './controlState'
import { observeRate } from './estimate'
import { CLEAR_WIDTH_AMBER_M, LOST_AFTER_S, STALE_AFTER_S } from './layout'
import { SENSE, SERIES } from './params'
import type { DataQuality, Series, SimEvent } from './types'
import { ZONE_A, ZONE_B, ZONE_C, ZONE_D, ZONE_W, type World } from './world'

const NODE_OF: Record<string, number> = Object.fromEntries(NODES.map((name, i) => [name, i]))
const EXPOSURE_MIN = SENSE.everyS / 60
/** Zone number counted by each camera node. */
const ZONE_OF_NODE = [ZONE_A, ZONE_B, ZONE_C, ZONE_D, ZONE_W]

function num(payload: SimEvent['payload'], key: string): number {
  const v = payload[key]
  return typeof v === 'number' ? v : 0
}

function isRed(clearWidthM: number): boolean {
  return clearWidthM < CLEAR_WIDTH_AMBER_M
}

/** Writes a late reading into the history row of its capture time. */
function backfill(series: Series, node: number, r: SimEvent): void {
  const p = r.payload
  // A walkway reading marks the sample that closes its 10 s window; counts land on their own sample time.
  if (node === NODE.camW && isRed(num(p, 'clearCm') / 100)) {
    const row = Math.ceil(r.captureS / SERIES.everyS - 1e-9)
    if (row < series.t.length) series.blocked[row] = 1
  }
  const at = r.captureS / SERIES.everyS
  const row = Math.round(at)
  if (Math.abs(at - row) > 1e-6 || row >= series.t.length) return
  if (node === NODE.camA) series.zoneA[row] = num(p, 'count')
  else if (node === NODE.camB) series.zoneB[row] = num(p, 'count')
  else if (node === NODE.camC) series.fitQueue[row] = num(p, 'waiting')
  else if (node === NODE.camD) series.payQueue[row] = num(p, 'queueLen')
  else if (node === NODE.door) series.inside[row] = num(p, 'inside')
  else return
  series.backfilled[row] = 1
}

function seeRooms(obs: ObsSim, rooms: string, captureS: number): void {
  for (let i = 0; i < rooms.length; i++) if (rooms[i] !== obs.rooms[i]) obs.roomSinceS[i] = captureS
  obs.rooms = rooms
}

/** Takes one delivered reading into the observed state and the rate estimates. */
export function applyReading(w: World, r: SimEvent): void {
  const node = NODE_OF[r.source]
  if (node === undefined) return
  const ctl = w.control
  const p = r.payload
  if (p.backfilled === true) {
    backfill(w.series, node, r)
    return
  }
  const obs = ctl.obs
  const est = ctl.est
  // Jitter can put a reading behind a newer one: its counts still feed the rates, its state is ignored.
  const newest = r.captureS > obs.capS[node]
  const elapsedS = newest && obs.capS[node] >= 0 ? r.captureS - obs.capS[node] : 0
  if (node <= NODE.camW) {
    const zn = ZONE_OF_NODE[node]
    observeRate(est.zoneIn[zn], num(p, 'arrivals'), EXPOSURE_MIN, elapsedS)
    observeRate(est.zoneOut[zn], num(p, 'departures'), EXPOSURE_MIN, elapsedS)
    if (node === NODE.camD) observeRate(est.payJoin, num(p, 'arrivals'), EXPOSURE_MIN, elapsedS)
  } else if (node === NODE.door) {
    observeRate(est.storeIn, num(p, 'arrivals'), EXPOSURE_MIN, elapsedS)
    observeRate(est.storeOut, num(p, 'departures'), EXPOSURE_MIN, elapsedS)
  } else if (node === NODE.pos) {
    observeRate(est.payDone, num(p, 'completions'), num(p, 'busy') * EXPOSURE_MIN, elapsedS)
  }
  if (!newest) return
  obs.capS[node] = r.captureS
  obs.lagS[node] = Math.max(0, r.arriveS - r.captureS)
  if (node <= NODE.camW) {
    const zn = ZONE_OF_NODE[node]
    obs.count[zn] = num(p, 'count')
    obs.confidence[zn] = num(p, 'confidence')
  }
  if (node === NODE.camC) {
    obs.fitQueue = num(p, 'waiting')
    obs.fitWaitS = num(p, 'waitS')
  } else if (node === NODE.camD) {
    obs.payQueue = num(p, 'queueLen')
    obs.payWaitS = num(p, 'waitS')
  } else if (node === NODE.camW) {
    obs.spill = num(p, 'spill')
    obs.overlapPct = num(p, 'overlapPct')
    obs.clearWidthM = num(p, 'clearCm') / 100
    obs.passPerMin = num(p, 'passPerMin')
    if (isRed(obs.clearWidthM)) obs.redSinceSample = true
  } else if (node === NODE.door) {
    obs.inside = num(p, 'inside')
  } else if (node === NODE.rooms) {
    if (typeof p.rooms === 'string') seeRooms(obs, p.rooms, r.captureS)
  } else if (node === NODE.pos) {
    obs.lanesOpen = num(p, 'lanesOpen')
    obs.lanesBusy = num(p, 'busy')
  }
}

/** Seconds since the newest delivered reading of a node was captured. Never less than its own travel time. */
export function ageOfNode(w: World, node: number): number {
  const obs = w.control.obs
  if (obs.capS[node] < 0) return 0
  return Math.max(w.timeS - obs.capS[node], obs.lagS[node])
}

export function qualityOfAge(ageS: number): DataQuality {
  if (ageS > LOST_AFTER_S) return 'lost'
  if (ageS > STALE_AFTER_S) return 'stale'
  return 'good'
}

/** The oldest observation across the zone cameras and the door counter. */
export function oldestAgeS(w: World): number {
  let oldest = 0
  for (let node = 0; node <= NODE.door; node++) oldest = Math.max(oldest, ageOfNode(w, node))
  return oldest
}

/** Observed head count of zone C: the lane as the camera counts it plus the rooms the door sensors report in use. */
export function observedFittingCount(obs: ObsSim): number {
  let occupied = 0
  for (let i = 0; i < obs.rooms.length; i++) if (obs.rooms[i] === 'o') occupied++
  return obs.count[ZONE_C] + occupied
}

/**
 * Appends one history sample from the observed state. During an outage this
 * repeats the last known values; the backfill puts the real ones in later.
 */
export function sampleObserved(w: World): void {
  const s = w.series
  const obs = w.control.obs
  s.t.push(w.timeS)
  s.inside.push(obs.inside)
  s.payQueue.push(obs.payQueue)
  s.fitQueue.push(obs.fitQueue)
  s.zoneA.push(obs.count[ZONE_A])
  s.zoneB.push(obs.count[ZONE_B])
  s.blocked.push(obs.redSinceSample ? 1 : 0)
  s.backfilled.push(0)
  obs.redSinceSample = false
}
