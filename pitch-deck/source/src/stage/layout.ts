// Floor plan of the virtual store, ported from the product's src/sim/layout.ts and src/scene/dims.ts.
// Metres. x: west (-15) to east (+15). z: back wall (-10) to shopfront (+10). y is up.
import type { AnchorName, ZoneId } from '../contracts'

export interface Rect { x0: number; z0: number; x1: number; z1: number }
export type Pt = readonly [number, number]
export type Vec3 = readonly [number, number, number]

export const STORE: Rect = { x0: -15, z0: -10, x1: 15, z1: 10 }
/** Outer footprint of the base slab, and the table it stands on. */
export const SLAB_RECT: Rect = { x0: -15.58, z0: -10.58, x1: 15.58, z1: 10.58 }
export const SLAB_CORNER_RADIUS = 0.7

export const ENTRANCE = { x0: -13, x1: -9, z: 10, centre: [-11, 10] as Pt }
export const EXIT = { x0: 9, x1: 13, z: 10, centre: [11, 10] as Pt }
/** The through-route from entrance to exit. A queue standing here obstructs it. */
export const WALKWAY: Rect = { x0: -14.5, z0: 5.5, x1: 14.5, z1: 8.5 }

export const ZONE_ORDER: readonly ZoneId[] = ['A', 'B', 'C', 'D']
export const ZONES: Record<ZoneId, { rect: Rect; anchor: Pt }> = {
  A: { rect: { x0: -14, z0: -3, x1: -1.5, z1: 4.5 }, anchor: [-7.75, 0.75] },
  B: { rect: { x0: 0.5, z0: -9.3, x1: 9, z1: -3 }, anchor: [4.75, -6.1] },
  C: { rect: { x0: -14, z0: -9.5, x1: -2, z1: -4 }, anchor: [-8, -5.4] },
  D: { rect: { x0: 5, z0: -2, x1: 14.3, z1: 5.2 }, anchor: [9.6, 1.6] },
}

/** The stretch of walkway the straight checkout line stands in (the product's QUEUE_PATH_LINE at x 10.4, one body either side). */
export const HATCH_RECT: Rect = { x0: 9.7, z0: 5.5, x1: 11.1, z1: 8.5 }

/** The customer sign at the corner of zone A, and how its panel hangs (the product's SaleSign.tsx). */
export const SALE_SIGN = { at: [-1.2, 2.6] as Pt, width: 1.16, height: 1.54, depth: 0.05, bottomY: 1.06, turn: -0.2 }
/** Where the chevrons to zone B run: along the cross aisle of zone A, up the centre aisle, and into zone B beside its first rail. */
export const GUIDE_PATH: readonly Pt[] = [[-4.8, 2.05], [-0.6, 2.05], [-0.6, -2.7], [1.7, -4.7]]

export const FITTING_DISPLAY: Pt = [-2.4, -6.2]
/** Counter 3: the body, and the place its cashier stands east of it. */
export const COUNTER_3 = { x: 12.6, z: 3.6, cashier: [13.5, 3.6] as Pt, width: 1.2, depth: 1.6, top: 1.0 }

/**
 * The shopper's route through the store: in at the entrance, up between the two feature tables into zone A, along
 * its cross aisle and up between two rows of rails to the fitting lane, east along the lane past the room doors,
 * down the centre aisle to the checkout, and on to the staff area in the back corner. Every leg follows an aisle of
 * the plan; none crosses a rack, a table or a wall. Each station is a point on a straight leg (or the end), so the
 * rounded line passes exactly through it.
 */
export const JOURNEY_PATH: readonly Pt[] = [
  [-11, 9.85],
  [-11, 8.5], // Enter: just inside the people counter
  [-11, 7],
  [-7.8, 7],
  [-7.8, 3.3], // Browse: between the two feature tables of zone A
  [-7.8, 2.05],
  [-9.7, 2.05],
  [-9.7, -4.65],
  [-6.6, -4.65], // Try on: the waiting lane in front of the room doors
  [-2.3, -4.65],
  [-0.6, -3.3],
  [-0.6, 0.2],
  [4.4, 1.6],
  [7.4, 1.6], // Pay: inside zone D, at the tail of the line
  [8.4, 1.6],
  [8.4, -2.9],
  [12.2, -6.2], // Operate: the staff area behind the counters
]
/** Index into JOURNEY_PATH of each station, in the order Enter, Browse, Try on, Pay, Operate. */
export const JOURNEY_STATION_AT: readonly number[] = [1, 4, 8, 13, 16]

/** Used when the model carries no staff track to read the dispatch route from: the product's own route for this task. */
export const DISPATCH_FALLBACK: readonly Pt[] = [[-1.0, 4.6], [4.4, 1.6], [8.6, -2.7], [13.5, -2.7], [13.5, 3.6]]

const station = (i: number): Vec3 => {
  const p = JOURNEY_PATH[JOURNEY_STATION_AT[i] ?? 0] ?? [0, 0]
  return [p[0], 0, p[1]]
}

/** World position of every anchor the shell can ask for. Zone anchors are the product's gauge anchors, on the floor. */
export const ANCHORS: Record<AnchorName, Vec3> = {
  zoneA: [ZONES.A.anchor[0], 0, ZONES.A.anchor[1]],
  zoneB: [ZONES.B.anchor[0], 0, ZONES.B.anchor[1]],
  zoneC: [ZONES.C.anchor[0], 0, ZONES.C.anchor[1]],
  zoneD: [ZONES.D.anchor[0], 0, ZONES.D.anchor[1]],
  entrance: [ENTRANCE.centre[0], 0, ENTRANCE.centre[1]],
  exit: [EXIT.centre[0], 0, EXIT.centre[1]],
  walkway: [0, 0, (WALKWAY.z0 + WALKWAY.z1) / 2],
  // Top edge of the sign panel, top of the room display, top of counter 3.
  saleSign: [SALE_SIGN.at[0], SALE_SIGN.bottomY + SALE_SIGN.height + 0.06, SALE_SIGN.at[1]],
  fittingDisplay: [FITTING_DISPLAY[0], 2.3, FITTING_DISPLAY[1]],
  counter3: [COUNTER_3.x, COUNTER_3.top + 0.1, COUNTER_3.z],
  stationEnter: station(0),
  stationBrowse: station(1),
  stationTryOn: station(2),
  stationPay: station(3),
  stationOperate: station(4),
}

/** Heights of the flat floor layers, lowest first, a few millimetres apart so the depth buffer orders them. */
export const LAYER = {
  wash: 0.02,
  heat: 0.025,
  chevron: 0.034,
  obstruction: 0.038,
  disc: 0.046,
  route: 0.05,
  mark: 0.054,
} as const
