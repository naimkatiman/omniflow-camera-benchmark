/**
 * Builds the world at t = 0: staff at their posts, counters 1 and 2 open,
 * and a store that already has people in it, because a scenario that opens
 * on an empty shop would spend its first minutes filling up.
 */
import { drawNextArrival } from './arrivals'
import { createCheckout } from './checkout'
import { primeControl } from './control'
import { createControl } from './controlState'
import { createFitting } from './fitting'
import { createSeries } from './history'
import { beginDwell, createShopper } from './journey'
import { COUNTERS, SCENARIO_DURATION_S, fittingRoomCentre, type Pt } from './layout'
import { ARRIVALS, DEFAULT_SPILL_THRESHOLD, SHOPPER } from './params'
import { STREAM, createRng, rand } from './rng'
import { SPOTS, pickSpot } from './spots'
import { createStaff } from './staff'
import type { SimConfig } from './types'
import { measureWalkway, createWalkway } from './walkway'
import { FIT_IN_ROOM, PAY_SERVE, PH, type World } from './world'
import { createHeat, createZones, measureZones } from './zones'

export function withDefaults(config: SimConfig): Required<SimConfig> {
  return {
    seed: config.seed,
    policy: config.policy,
    durationS: config.durationS ?? SCENARIO_DURATION_S,
    link: config.link ?? '5g',
    spillThreshold: config.spillThreshold ?? DEFAULT_SPILL_THRESHOLD,
    demandScale: config.demandScale ?? 1,
    standInPhones: config.standInPhones ?? false,
    countScale: config.countScale ?? 1,
    decideDelayS: config.decideDelayS ?? 0,
  }
}

/** Rooms and the counter that already have someone in them when the scenario opens (synthetic). */
const OPENING_ROOMS = [1, 4, 6]
const OPENING_COUNTER = 0

const tmp: Pt = [0, 0]

/**
 * Puts the opening crowd in place: most are part-way through browsing,
 * a few are in fitting rooms and one is paying. Each is an ordinary
 * shopper drawn from the same streams as later arrivals.
 */
function seedOpeningCrowd(w: World): void {
  const count = Math.round(ARRIVALS.initialInside * Math.min(1.5, w.config.demandScale))
  for (let i = 0; i < count; i++) {
    const s = createShopper(w)
    // How far through their current activity they already are.
    const done = rand(w.rng, STREAM.movement)
    if (i < OPENING_ROOMS.length) {
      const room = OPENING_ROOMS[i]
      const at = fittingRoomCentre(room)
      s.x = at[0]
      s.z = at[1]
      s.phase = PH.fitting
      s.sub = FIT_IN_ROOM
      s.room = room
      s.noclip = true
      s.wantsFit = true
      s.stopsLeft = 0
      s.timerS = s.fitS * (1 - done)
      s.heading = 0
      s.face = 0
      w.fitting.rooms[room] = { state: 'occupied', sinceS: 0, shopperId: s.id, claimedBy: null }
    } else if (i === OPENING_ROOMS.length) {
      const at = COUNTERS[OPENING_COUNTER].serve
      s.x = at[0]
      s.z = at[1]
      s.phase = PH.paying
      s.sub = PAY_SERVE
      s.counter = OPENING_COUNTER
      s.stopsLeft = 0
      s.timerS = s.payS * (1 - done)
      s.heading = Math.PI / 2
      s.face = Math.PI / 2
      w.checkout.counters[OPENING_COUNTER].shopperId = s.id
    } else {
      const spot = pickSpot(w.rng, w.spotUser, s.home, -1, tmp)
      s.spot = spot
      if (spot >= 0) w.spotUser[spot] = s.id
      s.x = tmp[0]
      s.z = tmp[1]
      s.heading = spot >= 0 ? SPOTS[spot].face : 0
      // Already past some of their stops, and part-way through this one.
      s.stopsLeft = Math.max(1, Math.round(s.stopsLeft * (1 - done)))
      beginDwell(s)
      s.timerS = s.stopS * (1 - rand(w.rng, STREAM.movement))
    }
    s.speedAvg = 0
    s.prevX = s.x
    w.shoppers.push(s)
    w.tally.entered++
  }
}

export function createWorld(config: SimConfig): World {
  const full = withDefaults(config)
  const staff = createStaff()
  const checkout = createCheckout()
  for (const s of staff) {
    const counter = s.task === 'counter1' ? 0 : s.task === 'counter2' ? 1 : -1
    if (counter >= 0) checkout.counters[counter] = { state: 'open', staffId: s.id, shopperId: 0 }
  }
  const w: World = {
    config: full,
    tick: 0,
    timeS: 0,
    carryS: 0,
    rng: createRng(full.seed),
    nextShopperId: 1,
    nextArrivalS: 0,
    shoppers: [],
    outside: [],
    staff,
    spotUser: new Int32Array(SPOTS.length),
    fitting: createFitting(),
    checkout,
    walkway: createWalkway(),
    sign: { armed: false, active: false, stockB: SHOPPER.stockB, divertedSoFar: 0 },
    zones: createZones(),
    tally: { entered: 0, left: 0, served: 0, staffMoves: 0 },
    heat: createHeat(),
    series: createSeries(),
    control: createControl(full.policy, full.link, full.spillThreshold, full.standInPhones, full.countScale, full.decideDelayS),
  }
  seedOpeningCrowd(w)
  drawNextArrival(w)
  measureZones(w)
  measureWalkway(w)
  // The first call counts a step's worth of time over capacity that has not happened yet.
  w.zones.overCapS.fill(0)
  w.walkway.blockedS = 0
  primeControl(w)
  return w
}
