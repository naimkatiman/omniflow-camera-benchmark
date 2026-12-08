/**
 * How likely somebody is to stand or walk at a point of the floor, from the
 * floor plan alone: the through-route and the aisles most, the zones where
 * people browse and queue next, the dead corners least, and nothing at all
 * outside the walls except in front of the two doors. A marker that sits over
 * floor nobody uses never has to get out of anybody's way, so it never hops.
 * Worked out once into a grid; reading it costs one lookup.
 */
import { ENTRANCE, EXIT, FITTING_ROOM, NAV_EDGES, NAV_NODES, STORE, WALKWAY, ZONES, type Rect } from '../../sim/layout'

export const TRAFFIC = {
  /** Outside the walls: nobody. */
  none: 0,
  /** Floor of the store that no path and no zone uses. */
  dead: 0.4,
  /** The strip along a wall, where the shelving stands. */
  wall: 0.5,
  /** Inside a fitting cubicle. */
  cubicle: 0.6,
  /** A zone: people browse and queue here. */
  zone: 1,
  /** Outside a door, where people arrive and leave. */
  door: 1.5,
  /** Within a step of a walking path. */
  path: 1.6,
  /** The through-route. */
  walkway: 2,
} as const

const CELL_M = 0.5
/** The grid reaches this far outside the walls, so the ground in front of the doors is on it. */
const MARGIN_M = 3
const X0 = STORE.x0 - MARGIN_M
const Z0 = STORE.z0 - MARGIN_M
const COLS = Math.round((STORE.x1 - STORE.x0 + MARGIN_M * 2) / CELL_M)
const ROWS = Math.round((STORE.z1 - STORE.z0 + MARGIN_M * 2) / CELL_M)
const WALL_STRIP_M = 0.9
const PATH_REACH_M = 0.8
const DOOR_SIDE_M = 0.6
const DOOR_DEPTH_M = 2.2

function inRect(r: Rect, x: number, z: number): boolean {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
}

function atDoor(x: number): boolean {
  return (x >= ENTRANCE.x0 - DOOR_SIDE_M && x <= ENTRANCE.x1 + DOOR_SIDE_M) || (x >= EXIT.x0 - DOOR_SIDE_M && x <= EXIT.x1 + DOOR_SIDE_M)
}

function distanceToSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const ex = bx - ax
  const ez = bz - az
  const len2 = ex * ex + ez * ez
  const t = len2 > 0 ? Math.min(Math.max(((x - ax) * ex + (z - az) * ez) / len2, 0), 1) : 0
  return Math.hypot(x - ax - ex * t, z - az - ez * t)
}

function weigh(x: number, z: number): number {
  if (!inRect(STORE, x, z)) {
    return z > STORE.z1 && z < STORE.z1 + DOOR_DEPTH_M && atDoor(x) ? TRAFFIC.door : TRAFFIC.none
  }
  if (inRect(WALKWAY, x, z)) return TRAFFIC.walkway
  // Between the through-route and a door people cross all the time.
  if (z > WALKWAY.z1 && atDoor(x)) return TRAFFIC.walkway
  let w: number = TRAFFIC.dead
  if (x < STORE.x0 + WALL_STRIP_M || x > STORE.x1 - WALL_STRIP_M || z < STORE.z0 + WALL_STRIP_M) w = TRAFFIC.wall
  if (inRect(ZONES.A.rect, x, z) || inRect(ZONES.B.rect, x, z) || inRect(ZONES.D.rect, x, z)) w = TRAFFIC.zone
  if (inRect(ZONES.C.rect, x, z)) w = z < FITTING_ROOM.z0 + FITTING_ROOM.d ? TRAFFIC.cubicle : TRAFFIC.zone
  for (const [from, to] of NAV_EDGES) {
    const a = NAV_NODES[from]
    const b = NAV_NODES[to]
    if (distanceToSegment(x, z, a[0], a[1], b[0], b[1]) < PATH_REACH_M) return Math.max(w, TRAFFIC.path)
  }
  return w
}

const grid = new Float32Array(COLS * ROWS)
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) grid[r * COLS + c] = weigh(X0 + (c + 0.5) * CELL_M, Z0 + (r + 0.5) * CELL_M)
}

/** How much the floor at (x, z), in the model's metres, is used by people. 0 where nobody ever stands. */
export function trafficAt(x: number, z: number): number {
  const c = Math.floor((x - X0) / CELL_M)
  const r = Math.floor((z - Z0) / CELL_M)
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return TRAFFIC.none
  return grid[r * COLS + c]
}
