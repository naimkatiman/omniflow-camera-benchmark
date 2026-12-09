/**
 * Floor plan of the virtual store. Shared by the engine (where people can
 * stand and walk) and by the 3D scene (where things are drawn), so the two
 * can never disagree. Pure data, no imports.
 *
 * Metres. x: west (-15) to east (+15). z: north/back (-10) to south/shopfront (+10).
 *
 *   north wall  z = -10
 *   +----------------------------------------------------------+
 *   |  C  fitting rooms (8)        |   B  same sale stock      |
 *   |  [][][][][][][][]            |   racks                   |
 *   |  waiting lane                |                           |
 *   |------------------------------+              +------------|
 *   |  A  main sale                  centre aisle |  D checkout|
 *   |  racks                                      |  3 counters|
 *   |                                             |  queue     |
 *   |==========================================================|
 *   |  W  main walkway (through-route, 3 m wide)               |
 *   +--[ entrance ]--------------------------------[ exit ]----+
 *   shopfront   z = +10
 */

import type { LinkProfile, LinkProfileId, ZoneId } from './types'

export interface Rect { x0: number; z0: number; x1: number; z1: number }
export type Pt = [number, number]

export const STORE: Rect = { x0: -15, z0: -10, x1: 15, z1: 10 }
export const STORE_CAPACITY = 120

export const ENTRANCE = { x0: -13, x1: -9, z: 10, centre: [-11, 10] as Pt }
export const EXIT = { x0: 9, x1: 13, z: 10, centre: [11, 10] as Pt }

/** The through-route from entrance to exit. A queue standing here obstructs it. */
export const WALKWAY: Rect = { x0: -14.5, z0: 5.5, x1: 14.5, z1: 8.5 }
export const WALKWAY_WIDTH_M = 3
/**
 * Where the marshal stands to re-lay the stanchions: on the walkway's inner
 * edge, a step outside the serpentine's south rope. Not at the zone's west
 * corner: the strip between that rope and the corner is the way north to
 * zone B, and one person standing in it stops everyone.
 */
export const MARSHAL_POINT: Pt = [8.4, WALKWAY.z0 + 0.4]

export interface ZoneDef {
  id: ZoneId
  name: string
  rect: Rect
  capacity: number
  /** Where the big floor letter and the 3D gauge sit. */
  anchor: Pt
}

export const ZONES: Record<ZoneId, ZoneDef> = {
  A: { id: 'A', name: 'Main sale', rect: { x0: -14, z0: -3, x1: -1.5, z1: 4.5 }, capacity: 24, anchor: [-7.75, 0.75] },
  B: { id: 'B', name: 'Same sale stock', rect: { x0: 0.5, z0: -9.3, x1: 9, z1: -3 }, capacity: 20, anchor: [4.75, -6.1] },
  C: { id: 'C', name: 'Fitting', rect: { x0: -14, z0: -9.5, x1: -2, z1: -4 }, capacity: 8, anchor: [-8, -5.4] },
  D: { id: 'D', name: 'Checkout', rect: { x0: 5, z0: -2, x1: 14.3, z1: 5.2 }, capacity: 12, anchor: [9.6, 1.6] },
}

export const ZONE_ORDER: ZoneId[] = ['A', 'B', 'C', 'D']

/** Clothing racks. Each is an axis-aligned box people walk around and browse beside. */
export interface RackDef { id: string; zone: ZoneId; x: number; z: number; w: number; d: number; kind: 'rail' | 'table' }

export const RACKS: RackDef[] = [
  // zone A: three rows of sale rails with two feature tables near the walkway
  { id: 'A1', zone: 'A', x: -11.6, z: -1.6, w: 2.6, d: 0.7, kind: 'rail' },
  { id: 'A2', zone: 'A', x: -7.8, z: -1.6, w: 2.6, d: 0.7, kind: 'rail' },
  { id: 'A3', zone: 'A', x: -4.0, z: -1.6, w: 2.6, d: 0.7, kind: 'rail' },
  { id: 'A4', zone: 'A', x: -11.6, z: 0.9, w: 2.6, d: 0.7, kind: 'rail' },
  { id: 'A5', zone: 'A', x: -7.8, z: 0.9, w: 2.6, d: 0.7, kind: 'rail' },
  { id: 'A6', zone: 'A', x: -4.0, z: 0.9, w: 2.6, d: 0.7, kind: 'rail' },
  { id: 'A7', zone: 'A', x: -10.2, z: 3.3, w: 2.2, d: 1.2, kind: 'table' },
  { id: 'A8', zone: 'A', x: -5.4, z: 3.3, w: 2.2, d: 1.2, kind: 'table' },
  // zone B: two rows carrying the same promotion
  { id: 'B1', zone: 'B', x: 2.4, z: -8.0, w: 2.4, d: 0.7, kind: 'rail' },
  { id: 'B2', zone: 'B', x: 6.0, z: -8.0, w: 2.4, d: 0.7, kind: 'rail' },
  { id: 'B3', zone: 'B', x: 2.4, z: -5.6, w: 2.4, d: 0.7, kind: 'rail' },
  { id: 'B4', zone: 'B', x: 6.0, z: -5.6, w: 2.4, d: 0.7, kind: 'rail' },
  { id: 'B5', zone: 'B', x: 4.2, z: -3.9, w: 2.2, d: 1.1, kind: 'table' },
]

/** Eight fitting rooms along the north wall. Door faces south. No camera is ever placed here. */
export const FITTING_ROOM_COUNT = 8
export const FITTING_ROOM = { w: 1.35, d: 1.9, z0: -9.8, firstX: -13.6 }
export function fittingRoomCentre(i: number): Pt {
  return [FITTING_ROOM.firstX + FITTING_ROOM.w * (i + 0.5), FITTING_ROOM.z0 + FITTING_ROOM.d / 2]
}
export function fittingRoomDoor(i: number): Pt {
  return [FITTING_ROOM.firstX + FITTING_ROOM.w * (i + 0.5), FITTING_ROOM.z0 + FITTING_ROOM.d + 0.35]
}
/** Fitting queue: head near the room doors, tail running east along the lane. */
export const FITTING_QUEUE_PATH: Pt[] = [[-12.6, -6.6], [-3.2, -6.6], [-3.2, -5.0], [-12.6, -5.0]]
/**
 * Where the fitting attendant stands: beside the first room, past the head of the queue and facing down it, more
 * than a metre from the queue places and from the room doors so they are not taken for someone in the line.
 */
export const FITTING_ATTENDANT_POST: Pt = [-13.9, -7.0]
/** The display at the fitting area entrance that shows free rooms. */
export const FITTING_DISPLAY: Pt = [-2.4, -6.2]

/** Three checkout counters on the east wall. Counter 3 starts closed. */
export const COUNTERS: { id: number; x: number; z: number; cashier: Pt; serve: Pt }[] = [
  { id: 1, x: 12.6, z: -0.8, cashier: [13.5, -0.8], serve: [11.6, -0.8] },
  { id: 2, x: 12.6, z: 1.4, cashier: [13.5, 1.4], serve: [11.6, 1.4] },
  { id: 3, x: 12.6, z: 3.6, cashier: [13.5, 3.6], serve: [11.6, 3.6] },
]
export const COUNTER_SIZE = { w: 1.2, d: 1.6, h: 1.0 }

/** One pooled line feeding all open counters. */
export const QUEUE_SPACING_M = 0.75
/**
 * Default line: runs straight south from the head. After about 7 people it
 * crosses z = 5.5 and stands in the walkway. This is the obstruction the
 * product exists to catch.
 */
export const QUEUE_PATH_LINE: Pt[] = [[10.4, 0.2], [10.4, 9.4]]
/** Reorganised line: a serpentine that stays inside zone D. Needs a staff member to set up. */
export const QUEUE_PATH_SERPENTINE: Pt[] = [
  [10.4, 0.2], [10.4, 4.7], [9.0, 4.7], [9.0, -1.4], [7.6, -1.4], [7.6, 4.7], [6.2, 4.7], [6.2, -1.4],
]
export const CHECKOUT_SCREEN: Pt = [10.4, -1.6]

/** The customer sign in zone A that can point to the same promotion in zone B. */
export const SALE_SIGN: Pt = [-1.2, 2.6]
/** Bilingual privacy notice at the entrance. */
export const PRIVACY_NOTICE: Pt = [-8.4, 9.2]
/** Entrance people counter (overhead sensor). */
export const ENTRANCE_SENSOR: Pt = [-11, 9.6]
/** Where a member of staff stands to hold the door: just inside, west of the opening, out of the way in. */
export const ENTRANCE_HOST: Pt = [-13.6, 9.0]
/** Ceiling camera nodes that count heads per zone. Zone C is counted at its lane only, never inside rooms. */
export const CAMERA_NODES: { id: string; area: ZoneId | 'W'; x: number; z: number }[] = [
  { id: 'cam-A', area: 'A', x: -7.75, z: 0.75 },
  { id: 'cam-B', area: 'B', x: 4.75, z: -6.1 },
  { id: 'cam-C', area: 'C', x: -8, z: -4.6 },
  { id: 'cam-D', area: 'D', x: 9.6, z: 1.6 },
  { id: 'cam-W', area: 'W', x: 10.4, z: 7 },
]

/** Where idle floor staff stand, and the break point behind the counters. */
export const STAFF_POSTS: Pt[] = [[-9.6, 2.0], [-5.0, -0.4], [3.4, -6.8], [-1.0, 4.6]]
export const STAFF_BREAK_POINT: Pt = [13.6, -8.6]
export const STAFF_COUNT = 6
/**
 * People who always keep the floor task (design). One, because four floor staff have three postings to cover at
 * the peak (counter 3, the fitting attendant, the queue marshal). Measured with two, seeds 7 and 101 to 110: the
 * marshal cannot be posted, the walkway at seed 7 is obstructed 308 s against 435 s without OmniFlow, and the mean
 * is 91 s against 54 s. Whoever holds the door keeps the floor task but is never the last one on it (actions.ts).
 */
export const MIN_FLOOR_COVERAGE = 1

/**
 * Walking graph. People move along straight segments between these nodes and
 * then to a free spot inside the destination. Keep aisles clear of racks.
 */
export const NAV_NODES: Record<string, Pt> = {
  entrance: [-11, 9.4],
  walkW: [-11, 7],
  walkMidW: [-5, 7],
  walkMid: [0, 7],
  walkMidE: [5.5, 7],
  walkE: [11, 7],
  exit: [11, 9.4],
  aSouth: [-7.8, 5.0],
  aCentre: [-7.8, -0.35],
  aNorth: [-7.8, -3.4],
  aisleS: [-0.6, 5.0],
  aisleMid: [-0.6, -0.4],
  aisleN: [-0.6, -3.5],
  cLaneE: [-2.6, -4.4],
  cLaneW: [-12.6, -4.4],
  bSouth: [4.6, -2.6],
  bCentre: [4.6, -6.8],
  dWest: [4.4, 1.6],
  dQueueTail: [10.4, 5.0],
  dExitLane: [12.0, 5.6],
}
export const NAV_EDGES: [string, string][] = [
  ['entrance', 'walkW'], ['walkW', 'walkMidW'], ['walkMidW', 'walkMid'], ['walkMid', 'walkMidE'],
  ['walkMidE', 'walkE'], ['walkE', 'exit'],
  ['walkMidW', 'aSouth'], ['aSouth', 'aCentre'], ['aCentre', 'aNorth'], ['aNorth', 'cLaneW'],
  ['walkMid', 'aisleS'], ['aisleS', 'aisleMid'], ['aisleMid', 'aisleN'], ['aisleN', 'cLaneE'],
  ['aCentre', 'aisleMid'], ['aNorth', 'aisleN'], ['cLaneE', 'cLaneW'],
  ['aisleN', 'bSouth'], ['bSouth', 'bCentre'], ['aisleMid', 'dWest'], ['bSouth', 'dWest'],
  ['dWest', 'dQueueTail'], ['walkMidE', 'dQueueTail'], ['dQueueTail', 'walkE'], ['walkMidE', 'dWest'],
  ['dExitLane', 'walkE'], ['dExitLane', 'exit'],
]

/** Heat grid resolution over STORE. Cell size 0.5 m. */
export const HEAT_COLS = 60
export const HEAT_ROWS = 40
export const HEAT_CELL_M = 0.5

/** Uplink profiles: four synthetic settings plus two empirical trace replays (SIGCOMM 2022 walking 5G and 4G LTE). */
export const LINK_PROFILES: Record<LinkProfileId, LinkProfile> = {
  '5g': { id: '5g', label: '5G', rttMs: 31, jitterMs: 6, lossPct: 0, upMbps: 34, provenance: 'illustrative assumption' },
  '5g_trace': { id: '5g_trace', label: '5G trace', rttMs: 14.5, jitterMs: 4.5, lossPct: 0, upMbps: 135, provenance: 'SIGCOMM 2022 mmWave walking trace', trace: '5g' },
  '4g': { id: '4g', label: '4G', rttMs: 85, jitterMs: 20, lossPct: 0.5, upMbps: 9, provenance: 'sitespeed throttle convention' },
  '4g_trace': { id: '4g_trace', label: '4G trace', rttMs: 34.2, jitterMs: 46.5, lossPct: 0, upMbps: 45.2, provenance: 'SIGCOMM 2022 LTE walking trace', trace: '4g' },
  poor4g: { id: 'poor4g', label: 'Poor 4G', rttMs: 150, jitterMs: 60, lossPct: 2, upMbps: 0.75, provenance: 'Lighthouse mobile preset' },
  wifi: { id: 'wifi', label: 'Busy Wi-Fi', rttMs: 250, jitterMs: 150, lossPct: 3, upMbps: 1, provenance: 'illustrative assumption' },
}

/** Observation freshness thresholds, seconds. Design choices, shown as tunable. */
export const STALE_AFTER_S = 3
export const LOST_AFTER_S = 15

/** Walkway clear-width traffic light, metres. */
export const CLEAR_WIDTH_GREEN_M = 2.0
export const CLEAR_WIDTH_AMBER_M = 1.5

/** Default scenario length, simulated seconds (30 minutes of a festive sale surge). */
export const SCENARIO_DURATION_S = 1800
