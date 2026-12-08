/**
 * Forecasts, from observed data only. Nothing in this file reads the
 * store: the inputs are the last delivered counts and the rate estimates.
 *
 * Head counts use the fluid model N(t+h) = max(0, N + (in - out) * h)
 * (research, topic queue-sim). A point forecast is never given alone: the
 * 10 to 90 percent band comes from the Poisson spread of arrivals and
 * departures over the horizon plus the uncertainty of the rate estimates,
 * and it widens with the age of the inputs. The checkout adds a Monte
 * Carlo chance of the queue reaching the walkway, because the fluid model
 * alone under-warns near saturation.
 */
import { NODE } from './controlState'
import { rateVariance, ratePerMin } from './estimate'
import { CLEAR_WIDTH_AMBER_M, COUNTERS, ZONES, ZONE_ORDER } from './layout'
import { ageOfNode, observedFittingCount } from './observe'
import { FORECAST } from './params'
import { inThroughRoute, paySlots } from './queues'
import type { QueueLayout, ZoneForecast, ZoneState } from './types'
import { ZONE_A, ZONE_B, ZONE_C, ZONE_D, type World } from './world'
import { ZONE_NUMBER, checkoutState, fillState, fittingState, storeState } from './zones'

export const STATE_LADDER: readonly ZoneState[] = ['clear', 'building', 'spilling', 'blocked']
const STATE_INDEX: Record<ZoneState, number> = { clear: 0, building: 1, spilling: 2, blocked: 3 }
export const SERVICE_PRIOR_EVENTS = FORECAST.servicePriorPerMin * FORECAST.servicePriorLaneMin
/** Below this variance a band would claim a certainty no count has. */
const MIN_VARIANCE = 0.25

/** Fluid projection of a head count `minutes` ahead. */
export function fluid(now: number, inPerMin: number, outPerMin: number, minutes: number): number {
  return Math.max(0, now + (inPerMin - outPerMin) * minutes)
}

/** How much wider a band is drawn when its inputs are `ageS` seconds old. */
export function staleWiden(ageS: number): number {
  return Math.min(FORECAST.widenCap, 1 + FORECAST.widenPerAgeS * Math.max(0, ageS))
}

/**
 * Half-width of the 10 to 90 percent band of a fluid projection. Over the
 * horizon the arrivals and departures are Poisson counts, and each rate is
 * itself only known to within its own variance.
 */
export function bandHalfWidth(
  inPerMin: number, outPerMin: number, varIn: number, varOut: number, minutes: number, ageS: number,
): number {
  const variance = (inPerMin + outPerMin) * minutes + (varIn + varOut) * minutes * minutes
  return FORECAST.bandZ * Math.sqrt(Math.max(MIN_VARIANCE, variance)) * staleWiden(ageS)
}

/** Queue length at which `threshold` members stand in the walkway. Infinite for a layout that never reaches it. */
export function spillLength(layout: QueueLayout, threshold: number): number {
  if (threshold <= 0) return 0
  const slots = paySlots(layout)
  let count = 0
  for (let n = 0; n < slots.length; n++) {
    if (inThroughRoute(slots[n][0], slots[n][1])) count++
    if (count >= threshold) return n + 1
  }
  return Infinity
}

/** Smallest number of lanes whose combined service rate keeps up with arrivals. */
export function lanesNeeded(arrivalPerMin: number, servicePerMinPerLane: number, maxLanes: number): number {
  if (!(servicePerMinPerLane > 0)) return maxLanes
  return Math.min(maxLanes, Math.max(1, Math.ceil(arrivalPerMin / servicePerMinPerLane - 1e-9)))
}

export interface SpillForecast { pSpill: number; q5: number; lo: number; hi: number }

// The paths reuse one fixed table of random numbers on every call (common
// random numbers), so the probability moves only when its inputs move and
// never flickers. The table is drawn once: this runs every simulated second.
const SPILL_STEPS = Math.round(FORECAST.spillHorizonS / FORECAST.spillStepS)
const SPILL_STEP_MIN = FORECAST.spillStepS / 60
const pathNormals = new Float64Array(FORECAST.spillPaths * 2)
const stepUniforms = new Float64Array(FORECAST.spillPaths * SPILL_STEPS * 2)
{
  let x = 0x2f6e2b1
  const uniform = (): number => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) / 4294967296
  }
  for (let i = 0; i < pathNormals.length; i++) {
    pathNormals[i] = Math.sqrt(-2 * Math.log(Math.max(uniform(), 1e-12))) * Math.cos(2 * Math.PI * uniform())
  }
  for (let i = 0; i < stepUniforms.length; i++) stepUniforms[i] = uniform()
}

/** Poisson count by inversion of one uniform number. `none` is exp(-mean), worked out once per path. */
function poissonFrom(u: number, mean: number, none: number): number {
  let k = 0
  let term = none
  let cdf = none
  // The cap only guards against a uniform so close to 1 that rounding never reaches it.
  while (u > cdf && k < 60) {
    k++
    term *= mean / k
    cdf += term
  }
  return k
}

const ends = new Float64Array(FORECAST.spillPaths)

/**
 * Chance that the queue reaches `spillAt` people within the horizon, and
 * the 10 to 90 percent band of its length at the end of it. Each path draws
 * its own arrival and service rate from the estimates' spread, then steps
 * the fluid model with Poisson arrivals and departures.
 */
export function spillForecast(
  queue: number, arrivalPerMin: number, capacityPerMin: number, sdArrival: number, sdCapacity: number, spillAt: number,
): SpillForecast {
  const q5 = fluid(queue, arrivalPerMin, capacityPerMin, FORECAST.spillHorizonS / 60)
  const paths = FORECAST.spillPaths
  let spilled = 0
  let at = 0
  for (let k = 0; k < paths; k++) {
    const joins = Math.max(0, arrivalPerMin + sdArrival * pathNormals[k * 2]) * SPILL_STEP_MIN
    const served = Math.max(0, capacityPerMin + sdCapacity * pathNormals[k * 2 + 1]) * SPILL_STEP_MIN
    const noJoin = Math.exp(-joins)
    const noneServed = Math.exp(-served)
    let q = queue
    let hit = q >= spillAt
    for (let s = 0; s < SPILL_STEPS; s++) {
      q += poissonFrom(stepUniforms[at], joins, noJoin) - poissonFrom(stepUniforms[at + 1], served, noneServed)
      at += 2
      if (q < 0) q = 0
      else if (q >= spillAt) hit = true
    }
    if (hit) spilled++
    ends[k] = q
  }
  ends.sort()
  const lo = ends[Math.floor((paths - 1) * 0.1)]
  const hi = ends[Math.ceil((paths - 1) * 0.9)]
  return { pSpill: spilled / paths, q5, lo: Math.min(lo, q5), hi: Math.max(hi, q5) }
}

function zoneForecast(count: number, inRate: number, outRate: number, varIn: number, varOut: number, ageS: number): ZoneForecast {
  const h5 = fluid(count, inRate, outRate, 5)
  const half = bandHalfWidth(inRate, outRate, varIn, varOut, 5, ageS)
  return {
    h2: fluid(count, inRate, outRate, 2), h5, h10: fluid(count, inRate, outRate, 10),
    lo5: Math.max(0, h5 - half), hi5: h5 + half,
  }
}

/** A state rises at once and steps down only after the calmer reading has held. */
function ladder(w: World, slot: number, raw: ZoneState): void {
  const fc = w.control.fc
  const r = STATE_INDEX[raw]
  if (r >= fc.state[slot]) {
    fc.state[slot] = r
    fc.calmerSinceS[slot] = -1
    return
  }
  if (fc.calmerSinceS[slot] < 0) fc.calmerSinceS[slot] = w.timeS
  if (w.timeS - fc.calmerSinceS[slot] >= FORECAST.stateHoldS) {
    fc.state[slot] = r
    fc.calmerSinceS[slot] = -1
  }
}

const CAM_OF_ZONE = [-1, NODE.camA, NODE.camB, NODE.camC, NODE.camD]

/** Recomputes every forecast and the state ladder from the observed state. Once per sensor tick. */
export function updateForecasts(w: World): void {
  const ctl = w.control
  const { obs, est, fc } = ctl
  for (const id of ZONE_ORDER) {
    const zn = ZONE_NUMBER[id]
    const count = zn === ZONE_C ? observedFittingCount(obs) : obs.count[zn]
    fc.zone[zn] = zoneForecast(
      count, ratePerMin(est.zoneIn[zn]), ratePerMin(est.zoneOut[zn]),
      rateVariance(est.zoneIn[zn]), rateVariance(est.zoneOut[zn]), ageOfNode(w, CAM_OF_ZONE[zn]),
    )
  }

  fc.storeIn = ratePerMin(est.storeIn)
  fc.storeOut = ratePerMin(est.storeOut)
  fc.store5 = fluid(obs.inside, fc.storeIn, fc.storeOut, 5)
  const storeHalf = bandHalfWidth(
    fc.storeIn, fc.storeOut, rateVariance(est.storeIn), rateVariance(est.storeOut), 5, ageOfNode(w, NODE.door),
  )
  fc.storeLo = Math.max(0, fc.store5 - storeHalf)
  fc.storeHi = fc.store5 + storeHalf

  const lambda = ratePerMin(est.payJoin)
  const mu = ratePerMin(est.payDone, SERVICE_PRIOR_EVENTS, FORECAST.servicePriorLaneMin)
  const lanes = Math.max(1, obs.lanesOpen)
  const spillAt = spillLength(w.checkout.layout, ctl.spillThreshold)
  const sdLambda = Math.sqrt(rateVariance(est.payJoin))
  const sdCap = lanes * Math.sqrt(rateVariance(est.payDone, SERVICE_PRIOR_EVENTS, FORECAST.servicePriorLaneMin))
  const spill = spillForecast(obs.payQueue, lambda, lanes * mu, sdLambda, sdCap, spillAt)
  const widen = staleWiden(ageOfNode(w, NODE.camD))
  fc.q5 = spill.q5
  fc.q5Lo = Math.max(0, spill.q5 - (spill.q5 - spill.lo) * widen)
  fc.q5Hi = spill.q5 + (spill.hi - spill.q5) * widen
  // People already standing in the walkway are not a forecast: the spill is here.
  fc.pSpill5 = ctl.spillThreshold > 0 && obs.spill >= ctl.spillThreshold ? 1 : spill.pSpill
  fc.payArrivalPerMin = lambda
  fc.servicePerMinPerLane = mu
  fc.lanesNeeded = lanesNeeded(lambda, mu, COUNTERS.length)

  ladder(w, 0, storeState(obs.inside))
  ladder(w, ZONE_A, fillState(obs.count[ZONE_A], ZONES.A.capacity))
  ladder(w, ZONE_B, fillState(obs.count[ZONE_B], ZONES.B.capacity))
  ladder(w, ZONE_C, fittingState(obs.fitQueue))
  ladder(w, ZONE_D, checkoutState(obs.payQueue, obs.spill, obs.clearWidthM < CLEAR_WIDTH_AMBER_M, ctl.spillThreshold))
}
