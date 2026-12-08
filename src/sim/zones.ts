/**
 * Zone head counts, time over capacity, the heat layer and the crowd state
 * ladder. Counts here are ground truth in the simulated store: the sensing
 * layer decides what the manager actually sees.
 */
import {
  HEAT_CELL_M, HEAT_COLS, HEAT_ROWS, STORE, STORE_CAPACITY, ZONES, ZONE_ORDER, type Rect,
} from './layout'
import { DT_S, HEAT, SHOPPER, SIGN, STATES } from './params'
import { inThroughRoute } from './queues'
import type { ZoneId, ZoneState } from './types'
import {
  FIT_ENTER, PH, ZONE_A, ZONE_B, ZONE_C, ZONE_D, ZONE_NONE, ZONE_W, type World, type ZoneSim,
} from './world'

export const ZONE_NUMBER: Record<ZoneId, number> = { A: ZONE_A, B: ZONE_B, C: ZONE_C, D: ZONE_D }
const RECTS: Rect[] = ZONE_ORDER.map((id) => ZONES[id].rect)
const NUMBERS: number[] = ZONE_ORDER.map((id) => ZONE_NUMBER[id])
const CAPACITY: number[] = [0, ZONES.A.capacity, ZONES.B.capacity, ZONES.C.capacity, ZONES.D.capacity, 0]
/** Zone B head count at which the customer sign stops sending people there. */
export const SIGN_OFF_AT_B = Math.floor(ZONES.B.capacity * SIGN.offAtShareB)
/** A paused sign starts again once zone B is back down to this head count. */
export const SIGN_ON_AGAIN_AT_B = Math.floor(ZONES.B.capacity * SIGN.onAgainAtShareB)

export function createZones(): ZoneSim {
  return {
    counts: [0, 0, 0, 0, 0, 0], overCapS: [0, 0, 0, 0, 0, 0], arrivals: [0, 0, 0, 0, 0, 0], departures: [0, 0, 0, 0, 0, 0],
  }
}

/** Zone number of a point: 1 A, 2 B, 3 C, 4 D, 5 the walkway through-route, 0 anywhere else. */
export function zoneAt(x: number, z: number): number {
  for (let i = 0; i < RECTS.length; i++) {
    const r = RECTS[i]
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return NUMBERS[i]
  }
  return inThroughRoute(x, z) ? ZONE_W : ZONE_NONE
}

/**
 * Counts heads per zone, notes who crossed into or out of a zone since the
 * last call, and adds to each zone's time above its limit. One call per
 * fixed step.
 *
 * Someone standing in the checkout queue is counted at the checkout
 * wherever the tail of the line has got to. The line is the checkout's own
 * load (the deck shows zone D at 16 of 12 and its line spilling into the
 * aisle). Counted by floor position alone, a line across the walkway would
 * take its people off the checkout's count, and the store that lets its
 * line block the walkway would look less crowded than the one that folds
 * the same line inside the zone.
 */
export function measureZones(w: World): void {
  const z = w.zones
  const counts = z.counts
  counts.fill(0)
  for (const s of w.shoppers) {
    const zn = s.phase === PH.payQueue ? ZONE_D : zoneAt(s.x, s.z)
    counts[zn]++
    if (zn !== s.zn) {
      if (s.zn >= 0) z.departures[s.zn]++
      z.arrivals[zn]++
      s.zn = zn
    }
  }
  for (let zn = ZONE_A; zn <= ZONE_D; zn++) if (counts[zn] > CAPACITY[zn]) w.zones.overCapS[zn] += DT_S
}

/** Total zone-seconds above capacity across A, B, C and D. */
export function totalOverCapS(zones: ZoneSim): number {
  return zones.overCapS[ZONE_A] + zones.overCapS[ZONE_B] + zones.overCapS[ZONE_C] + zones.overCapS[ZONE_D]
}

// ---- heat ----

const KERNEL_R = 3
const KERNEL_W = KERNEL_R * 2 + 1
const kernel = new Float32Array(KERNEL_W * KERNEL_W)
{
  let sum = 0
  for (let dz = -KERNEL_R; dz <= KERNEL_R; dz++) {
    for (let dx = -KERNEL_R; dx <= KERNEL_R; dx++) {
      const d2 = (dx * dx + dz * dz) * HEAT_CELL_M * HEAT_CELL_M
      const v = Math.exp(-d2 / (2 * HEAT.sigmaM * HEAT.sigmaM))
      kernel[(dz + KERNEL_R) * KERNEL_W + dx + KERNEL_R] = v
      sum += v
    }
  }
  for (let i = 0; i < kernel.length; i++) kernel[i] /= sum
}
const HEAT_STEP_S = HEAT.everySteps * DT_S
const HEAT_DECAY = Math.exp(-HEAT_STEP_S / HEAT.tauS)
/** Chosen so a steady standing crowd at the reference density settles at 1.0. */
const HEAT_GAIN = (1 - HEAT_DECAY) / (HEAT.refDensity * HEAT_CELL_M * HEAT_CELL_M)

export function createHeat(): Float32Array {
  return new Float32Array(HEAT_COLS * HEAT_ROWS)
}

/**
 * Lets the old heat fade and adds everyone's presence, weighted by how
 * slowly they move: a standing queue heats the floor, people walking
 * through barely do. Smoothed in space by a small Gaussian per person and
 * in time by the fade. Values can pass 1 in a crush; the snapshot clamps.
 */
export function updateHeat(w: World): void {
  const heat = w.heat
  for (let i = 0; i < heat.length; i++) heat[i] *= HEAT_DECAY
  for (const s of w.shoppers) {
    // People inside a fitting room are behind a curtain and are not part of the crowd picture.
    if (s.phase === PH.fitting && s.sub >= FIT_ENTER) continue
    const slowness = 1 - Math.min(1, s.speedAvg / SHOPPER.freeSpeedMin)
    const weight = (HEAT.movingWeight + (1 - HEAT.movingWeight) * slowness) * HEAT_GAIN
    const cx = Math.floor((s.x - STORE.x0) / HEAT_CELL_M)
    const cz = Math.floor((s.z - STORE.z0) / HEAT_CELL_M)
    for (let dz = -KERNEL_R; dz <= KERNEL_R; dz++) {
      const z = cz + dz
      if (z < 0 || z >= HEAT_ROWS) continue
      for (let dx = -KERNEL_R; dx <= KERNEL_R; dx++) {
        const x = cx + dx
        if (x < 0 || x >= HEAT_COLS) continue
        heat[z * HEAT_COLS + x] += weight * kernel[(dz + KERNEL_R) * KERNEL_W + dx + KERNEL_R]
      }
    }
  }
}

// ---- crowd state ladder (design choices, see STATES in params.ts) ----

/** Zones A and B, and the store as a whole: by how full they are. Over the limit reads as blocked. */
export function fillState(count: number, capacity: number): ZoneState {
  if (count > capacity) return 'blocked'
  const share = count / capacity
  if (share >= STATES.spillingAt) return 'spilling'
  if (share >= STATES.buildingAt) return 'building'
  return 'clear'
}

/** Fitting: by the length of the queue beside the rooms. */
export function fittingState(queue: number): ZoneState {
  if (queue >= STATES.fitBlockedAt) return 'blocked'
  if (queue >= STATES.fitSpillingAt) return 'spilling'
  if (queue >= STATES.fitBuildingAt) return 'building'
  return 'clear'
}

/** Checkout: spilling once the queue has left the zone, blocked once the walkway is red. */
export function checkoutState(queue: number, spill: number, walkwayRed: boolean, spillThreshold: number): ZoneState {
  if (walkwayRed && spill >= spillThreshold) return 'blocked'
  if (spill > 0) return 'spilling'
  if (queue >= STATES.payBuildingAt) return 'building'
  return 'clear'
}

export function storeState(inside: number): ZoneState {
  return fillState(inside, STORE_CAPACITY)
}
