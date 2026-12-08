/**
 * The whole state of one simulated store as a single plain object.
 *
 * Rules that keep clone() a faithful deep copy (structuredClone):
 * - only plain objects, arrays, numbers, strings, booleans, null and typed arrays
 * - no functions, class instances, Maps or references shared between fields
 *   (queues hold shopper ids, never shopper objects)
 * - nothing the next step depends on may live outside this object
 *
 * The sensing, uplink, forecasting, incident and policy layers keep their
 * state under `control` (see controlState.ts).
 */
import type { ControlSim } from './controlState'
import type { Pt } from './layout'
import type { RngState } from './rng'
import type {
  CounterState, QueueLayout, RoomState, Series, SimConfig, StaffTask, StaffTaskState,
} from './types'

/** Index into SHOPPER_PHASES, spelled out so the hot loops compare numbers. */
export const PH = {
  entering: 0, browsing: 1, toFitting: 2, fitQueue: 3, fitting: 4, toCheckout: 5, payQueue: 6, paying: 7, exiting: 8,
} as const

/** Step inside a phase. */
export const SUB_WALK = 0
export const SUB_DWELL = 1
export const FIT_TO_DOOR = 0
export const FIT_ENTER = 1
export const FIT_IN_ROOM = 2
export const FIT_LEAVE = 3
export const PAY_TO_COUNTER = 0
export const PAY_SERVE = 1

/** Zone numbers as used by ShopperView.zone. */
export const ZONE_NONE = 0
export const ZONE_A = 1
export const ZONE_B = 2
export const ZONE_C = 3
export const ZONE_D = 4
export const ZONE_W = 5

/** Anything that walks: shoppers and staff share the steering code. */
export interface Mover {
  x: number
  z: number
  vx: number
  vz: number
  /** Radians, 0 faces +z. */
  heading: number
  /** Remaining waypoints. Empty when standing. */
  path: Pt[]
  freeSpeed: number
  /** Seconds spent nearly still while trying to walk, and seconds of slipping through left. */
  stuckS: number
  slipS: number
  /** Seconds without getting anywhere, through sidesteps and shouldering both. Long enough, and people standing in the way make room. */
  jamS: number
  /** True on the scripted hop through a fitting room door, where fixtures do not apply. */
  noclip: boolean
}

export interface Shopper extends Mover {
  /** Internal only. Lets the renderer interpolate. Never shown, logged or exported. */
  id: number
  phase: number
  sub: number
  /** Countdown of the current dwell or service, seconds. */
  timerS: number
  /** Speed averaged over about 5 s, for the stationary rule. */
  speedAvg: number
  /** Heading to hold while standing. */
  face: number
  // Fixed at the door (identical in every arm of a comparison):
  variant: number
  /** Zone browsed: ZONE_A or ZONE_B. */
  home: number
  diverted: boolean
  wantsFit: boolean
  buyU: number
  patienceU: number
  stopS: number
  stopsLeft: number
  fitS: number
  payS: number
  /** Sideways offset inside a door opening, metres. */
  doorOff: number
  // Runtime:
  /** Index into SPOTS, or -1 when standing free or not browsing. */
  spot: number
  room: number
  counter: number
  /** Simulated time the current queue wait began. */
  waitFromS: number
  /** Sent round by a re-laid queue to join it again: keeps the wait already served and does not think twice about joining. */
  rejoining: boolean
  tried: boolean
  /** Where the current trip was planned to end. Used to re-plan when a queue tail moves away. */
  goalX: number
  goalZ: number
  /** x at the previous step, for counting passes through the walkway gate. */
  prevX: number
  /** Zone number at the previous measurement, or -1 before the first: zone entries and exits are counted from it. */
  zn: number
  gone: boolean
}

/** What a staff member is physically doing right now. */
export type StaffDuty =
  | 'post' // standing at the place the task is done
  | 'travel' // walking to the task
  | 'setup' // at the task, getting it ready (cashier log-in, re-laying the queue)
  | 'toRoom' // walking to a vacated fitting room
  | 'verify' // checking a vacated fitting room
  | 'inspect' // looking at an area in person
  | 'sign' // walking to the customer sign and switching it
  | 'door' // walking to the entrance to hold the door
  | 'host' // holding the door: watching the way in, and pacing it once the store is at its limit
  | 'back' // walking back to the post after a round or a look
  | 'closing' // finishing the last customer before leaving a counter

export interface StaffMember extends Mover {
  /** Role id, S1 to S6. Staff are never named. */
  id: string
  cashier: boolean
  fitting: boolean
  task: StaffTask
  taskState: StaffTaskState
  incidentId: string | null
  duty: StaffDuty
  timerS: number
  /** Floor post index into STAFF_POSTS, or -1 for staff who start on a counter. */
  post: number
  /** Fitting room being walked to or checked, or -1. */
  room: number
  face: number
}

export interface RoomSim {
  state: RoomState
  /** Simulated time of the last state change. */
  sinceS: number
  shopperId: number
  /** Staff id on the way to check this room, or null. */
  claimedBy: string | null
}

export interface FittingSim {
  rooms: RoomSim[]
  /** Shopper ids, head first. */
  queue: number[]
  /** Countdown before the head of the queue walks to a free room. Negative when not running. */
  noticeS: number
  /** Next time a floor member starts a reset round when nobody is posted as attendant. */
  nextRoundS: number
  waitSumS: number
  waitCount: number
  recentWaits: number[]
  balked: number
}

export interface CounterSim {
  state: CounterState
  staffId: string | null
  /** Shopper being served or walking up, 0 when free. */
  shopperId: number
}

export interface CheckoutSim {
  counters: CounterSim[]
  queue: number[]
  layout: QueueLayout
  /** Every completed queue wait, seconds, for the average and the 90th percentile. */
  waits: number[]
  recentWaits: number[]
  maxQueue: number
  /** Everyone who has joined the queue so far. The queue camera reports the change each second. */
  joins: number
  balked: number
}

export interface WalkwaySim {
  clearWidthM: number
  blockedPct: number
  /** 0 green, 1 amber, 2 red. */
  light: number
  blockedS: number
  /** People standing in the through-route. */
  spill: number
  /**
   * Southern edge of the straight line's footprint inside the walkway, and
   * whether a person can still get past it. Zero when the line stays out.
   */
  lineEndZ: number
  passable: boolean
  /** Times of recent passes through the gate line where the queue crosses. */
  passTimes: number[]
}

export interface SignSim {
  /**
   * Switched on by a member of staff. An armed sign shows the redirect
   * (`active`) while zone B has room and pauses itself while B is nearly
   * full; it stays armed until the console stands it down or stock runs low.
   */
  armed: boolean
  active: boolean
  stockB: number
  divertedSoFar: number
}

export interface ZoneSim {
  /** True head counts: index by ZONE_* (0 is everyone outside any zone). */
  counts: number[]
  /** Seconds above capacity for A, B, C, D (index by ZONE_*; 0 and 5 unused). */
  overCapS: number[]
  /** People who have walked into and out of each zone so far (index by ZONE_*). */
  arrivals: number[]
  departures: number[]
}

export interface Tally {
  entered: number
  left: number
  served: number
  staffMoves: number
}

export interface World {
  config: Required<SimConfig>
  /** Completed fixed steps, and the simulated time they add up to. */
  tick: number
  timeS: number
  /** Time handed to step() that did not yet fill a whole fixed step. */
  carryS: number
  rng: RngState
  nextShopperId: number
  /** Time of the next arrival at the entrance (already drawn). */
  nextArrivalS: number
  shoppers: Shopper[]
  /**
   * People the door host is holding outside while the store is at its limit, in the order they arrived. They are
   * not inside: no zone, no sensor and no view counts them until they are let in.
   */
  outside: Shopper[]
  staff: StaffMember[]
  /** Shopper id standing at each browsing spot, 0 when free. */
  spotUser: Int32Array
  fitting: FittingSim
  checkout: CheckoutSim
  walkway: WalkwaySim
  sign: SignSim
  zones: ZoneSim
  tally: Tally
  /** Smoothed crowd pressure, HEAT_COLS by HEAT_ROWS, already in snapshot units. */
  heat: Float32Array
  series: Series
  control: ControlSim
}

// Shopper lookup by id. A scratch index rebuilt at the top of every step; a
// stale entry (another sim stepped in between) is detected and falls back to
// a scan, so callers outside the step loop are safe too.
let slotOf = new Int32Array(1024)

export function indexShoppers(w: World): void {
  if (slotOf.length <= w.nextShopperId) slotOf = new Int32Array(Math.max(w.nextShopperId + 1, slotOf.length * 2))
  const list = w.shoppers
  for (let i = 0; i < list.length; i++) slotOf[list[i].id] = i
}

export function shopperById(w: World, id: number): Shopper | null {
  const list = w.shoppers
  if (id < slotOf.length) {
    const hit = list[slotOf[id]]
    if (hit !== undefined && hit.id === id) return hit
  }
  for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i]
  return null
}

export function staffById(w: World, id: string | null): StaffMember | null {
  if (id === null) return null
  for (const s of w.staff) if (s.id === id) return s
  return null
}
