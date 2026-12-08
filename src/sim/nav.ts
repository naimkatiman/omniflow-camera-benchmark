/**
 * Where people can walk.
 *
 * Two layers:
 *
 * 1. Fixtures (racks, the counter block, the fitting room block, sign posts,
 *    and the queue stanchions) as rectangles, and a visibility graph over
 *    their corners pushed out by a walking clearance. `detour` returns the
 *    shortest fixture-free polyline between any two points.
 * 2. The aisle graph from layout.ts (NAV_NODES, NAV_EDGES). Long trips follow
 *    it so people use the aisles like shoppers do. Each edge is stored as a
 *    fixture-free polyline, because two of the layout's edges (the zone A
 *    spine at x = -7.8) run straight through racks A2 and A5.
 *
 * The stanchions stand differently for each queue layout, so there is one
 * complete map per layout, all built once when the module loads. A caller
 * asks for the map of the store it is walking in: `navFor(layout)`.
 */
import {
  CHECKOUT_SCREEN, COUNTERS, COUNTER_SIZE, FITTING_DISPLAY, FITTING_ROOM, FITTING_ROOM_COUNT,
  NAV_EDGES, NAV_NODES, PRIVACY_NOTICE, RACKS, SALE_SIGN, STORE, type Pt, type Rect,
} from './layout'
import { dist, grow, pushOutOfRect, segmentHitsRect } from './geometry'
import { MOVE } from './params'
import { railsOf } from './rails'
import type { QueueLayout } from './types'

const EPS = 1e-4
const POST_HALF_M = 0.15
/** Two ways round a fixture count as equally short when they differ by less than this, metres. */
const SAME_LENGTH_M = 1e-6

function postRect(p: Pt): Rect {
  return { x0: p[0] - POST_HALF_M, z0: p[1] - POST_HALF_M, x1: p[0] + POST_HALF_M, z1: p[1] + POST_HALF_M }
}

/** Solid fixtures that never move. The three counters are one block so nobody slips between them. */
export const FIXTURES: Rect[] = [
  ...RACKS.map((r) => ({ x0: r.x - r.w / 2, z0: r.z - r.d / 2, x1: r.x + r.w / 2, z1: r.z + r.d / 2 })),
  {
    x0: COUNTERS[0].x - COUNTER_SIZE.w / 2,
    x1: COUNTERS[0].x + COUNTER_SIZE.w / 2,
    z0: Math.min(...COUNTERS.map((c) => c.z)) - COUNTER_SIZE.d / 2,
    z1: Math.max(...COUNTERS.map((c) => c.z)) + COUNTER_SIZE.d / 2,
  },
  {
    x0: FITTING_ROOM.firstX,
    x1: FITTING_ROOM.firstX + FITTING_ROOM.w * FITTING_ROOM_COUNT,
    z0: STORE.z0,
    z1: FITTING_ROOM.z0 + FITTING_ROOM.d,
  },
  postRect(SALE_SIGN), postRect(FITTING_DISPLAY), postRect(CHECKOUT_SCREEN), postRect(PRIVACY_NOTICE),
]

const WALK_AREA: Rect = grow(STORE, -MOVE.bodyRadiusM)

function strictlyInside(x: number, z: number, r: Rect): boolean {
  return x > r.x0 + EPS && x < r.x1 - EPS && z > r.z0 + EPS && z < r.z1 - EPS
}

export function pathLength(from: Pt, pts: readonly Pt[]): number {
  let total = 0
  let px = from[0]
  let pz = from[1]
  for (const p of pts) {
    total += dist(px, pz, p[0], p[1])
    px = p[0]
    pz = p[1]
  }
  return total
}

export const NAV_NAMES: string[] = Object.keys(NAV_NODES)
const NN = NAV_NAMES.length
const navIndex = new Map<string, number>(NAV_NAMES.map((n, i) => [n, i]))
const navPt: Pt[] = NAV_NAMES.map((n) => NAV_NODES[n])

function nodeIndex(name: string): number {
  const i = navIndex.get(name)
  if (i === undefined) throw new Error(`unknown nav node: ${name}`)
  return i
}

/** One walkable map: the fixed fixtures plus the stanchions of one queue layout. */
export interface Nav {
  /**
   * True when a person can walk the straight segment. A point that already
   * stands inside a fixture's clearance (a browsing spot beside a rack, a room
   * door, a cashier's place) may leave or reach it: for that fixture only the
   * solid body counts.
   */
  clearBetween(ax: number, az: number, bx: number, bz: number): boolean
  /** Moves a point out of any fixture body and back inside the walls. Writes into `out`. */
  resolveFixtures(x: number, z: number, out: Pt): void
  insideFixtureClearance(x: number, z: number): boolean
  insideFixtureBody(x: number, z: number): boolean
  /**
   * True when one step from a to b would pass through a stanchion belt. A
   * belt is thin enough to step over in a single stride of the clock, which
   * pushing a point out of it cannot notice.
   */
  crossesRope(ax: number, az: number, bx: number, bz: number): boolean
  /**
   * Shortest fixture-free polyline from a to b. Returns the points after a, up
   * to and including b. If no clear way exists (a point walled in by fixtures)
   * it returns the straight hop, and collision keeps the walker out of solids.
   */
  detour(a: Pt, b: Pt): Pt[]
  /**
   * Walking route from a to b: the points after a, up to and including b.
   * Short hops go straight (around fixtures). Longer trips join the aisle
   * graph at the best node, follow it, and leave at the best node, with the
   * first and last aisle nodes skipped when the walker can see past them.
   */
  route(a: Pt, b: Pt): Pt[]
  /** Node names along the shortest aisle route, both ends included. Empty when the two are not connected. */
  navPath(from: string, to: string): string[]
  /** Walking distance along the aisle graph, metres. */
  navDistance(from: string, to: string): number
}

function buildNav(extra: readonly Rect[]): Nav {
  const all: Rect[] = [...FIXTURES, ...extra]
  /** Fixture plus a body radius: where a person's centre cannot be. */
  const BODY: Rect[] = all.map((r) => grow(r, MOVE.bodyRadiusM))
  /** Fixture plus planning clearance: where planned paths do not go. */
  const WIDE: Rect[] = all.map((r) => grow(r, MOVE.clearanceM))
  const BODY_TEST: Rect[] = BODY.map((r) => grow(r, -EPS))
  const WIDE_TEST: Rect[] = WIDE.map((r) => grow(r, -EPS))

  function clearBetween(ax: number, az: number, bx: number, bz: number): boolean {
    const loX = ax < bx ? ax : bx
    const hiX = ax < bx ? bx : ax
    const loZ = az < bz ? az : bz
    const hiZ = az < bz ? bz : az
    for (let i = 0; i < all.length; i++) {
      const wide = WIDE[i]
      // Wholly to one side of this fixture's clearance: it neither starts in it nor crosses it. Most fixtures, most calls.
      if (hiX <= wide.x0 || loX >= wide.x1 || hiZ <= wide.z0 || loZ >= wide.z1) continue
      if (strictlyInside(ax, az, wide) || strictlyInside(bx, bz, wide)) {
        const body = BODY[i]
        if (strictlyInside(ax, az, body) || strictlyInside(bx, bz, body)) continue
        if (segmentHitsRect(ax, az, bx, bz, BODY_TEST[i])) return false
      } else if (segmentHitsRect(ax, az, bx, bz, WIDE_TEST[i])) return false
    }
    return true
  }

  function resolveFixtures(x: number, z: number, out: Pt): void {
    let px = x
    let pz = z
    for (let i = 0; i < BODY.length; i++) {
      if (pushOutOfRect(px, pz, BODY[i], out)) { px = out[0]; pz = out[1] }
    }
    out[0] = Math.min(WALK_AREA.x1, Math.max(WALK_AREA.x0, px))
    out[1] = Math.min(WALK_AREA.z1, Math.max(WALK_AREA.z0, pz))
  }

  function insideFixtureClearance(x: number, z: number): boolean {
    for (let i = 0; i < WIDE.length; i++) if (strictlyInside(x, z, WIDE[i])) return true
    return false
  }

  function insideFixtureBody(x: number, z: number): boolean {
    for (let i = 0; i < BODY.length; i++) if (strictlyInside(x, z, BODY[i])) return true
    return false
  }

  function crossesRope(ax: number, az: number, bx: number, bz: number): boolean {
    for (const r of extra) if (segmentHitsRect(ax, az, bx, bz, r)) return true
    return false
  }

  // ---- corner visibility graph ----

  const cornerX: number[] = []
  const cornerZ: number[] = []
  for (let i = 0; i < WIDE.length; i++) {
    const r = WIDE[i]
    for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]] as Pt[]) {
      if (x < WALK_AREA.x0 || x > WALK_AREA.x1 || z < WALK_AREA.z0 || z > WALK_AREA.z1) continue
      if (WIDE.some((o, k) => k !== i && strictlyInside(x, z, o))) continue
      cornerX.push(x)
      cornerZ.push(z)
    }
  }
  const NC = cornerX.length
  const cornerDist = new Float64Array(NC * NC).fill(Infinity)
  const cornerNext = new Int16Array(NC * NC).fill(-1)
  for (let i = 0; i < NC; i++) {
    cornerDist[i * NC + i] = 0
    cornerNext[i * NC + i] = i
    for (let j = i + 1; j < NC; j++) {
      if (!clearBetween(cornerX[i], cornerZ[i], cornerX[j], cornerZ[j])) continue
      const d = dist(cornerX[i], cornerZ[i], cornerX[j], cornerZ[j])
      cornerDist[i * NC + j] = d
      cornerDist[j * NC + i] = d
      cornerNext[i * NC + j] = j
      cornerNext[j * NC + i] = i
    }
  }
  for (let k = 0; k < NC; k++) {
    for (let i = 0; i < NC; i++) {
      const ik = cornerDist[i * NC + k]
      if (ik === Infinity) continue
      for (let j = 0; j < NC; j++) {
        const through = ik + cornerDist[k * NC + j]
        if (through < cornerDist[i * NC + j] - 1e-12) {
          cornerDist[i * NC + j] = through
          cornerNext[i * NC + j] = cornerNext[i * NC + k]
        }
      }
    }
  }

  // Scratch lists of corners visible from the two ends of a query. Fully rewritten by every call.
  const visA = new Int16Array(NC)
  const visB = new Int16Array(NC)
  const dA = new Float64Array(NC)
  const dB = new Float64Array(NC)

  function visibleCorners(x: number, z: number, idx: Int16Array, d: Float64Array): number {
    let n = 0
    for (let i = 0; i < NC; i++) {
      if (!clearBetween(x, z, cornerX[i], cornerZ[i])) continue
      idx[n] = i
      d[n] = dist(x, z, cornerX[i], cornerZ[i])
      n++
    }
    return n
  }

  /** With `otherWay`, where two ways round are equally short it takes the one the plain call would not. */
  function detour(a: Pt, b: Pt, otherWay = false): Pt[] {
    if (clearBetween(a[0], a[1], b[0], b[1])) return [[b[0], b[1]]]
    const na = visibleCorners(a[0], a[1], visA, dA)
    const nb = visibleCorners(b[0], b[1], visB, dB)
    let best = Infinity
    let bi = -1
    let bj = -1
    for (let i = 0; i < na; i++) {
      for (let j = 0; j < nb; j++) {
        const c = dA[i] + cornerDist[visA[i] * NC + visB[j]] + dB[j]
        if (otherWay ? c <= best + SAME_LENGTH_M : c < best - SAME_LENGTH_M) { best = Math.min(best, c); bi = visA[i]; bj = visB[j] }
      }
    }
    if (bi < 0) return [[b[0], b[1]]]
    const out: Pt[] = [[cornerX[bi], cornerZ[bi]]]
    let k = bi
    while (k !== bj) {
      k = cornerNext[k * NC + bj]
      out.push([cornerX[k], cornerZ[k]])
    }
    out.push([b[0], b[1]])
    return out
  }

  // ---- aisle graph ----

  /** Fixture-free polyline of each edge, keyed from * NN + to: the points after `from`, ending on `to`. */
  const edgePts = new Map<number, Pt[]>()
  const navDist = new Float64Array(NN * NN).fill(Infinity)
  const navNext = new Int16Array(NN * NN).fill(-1)
  for (let i = 0; i < NN; i++) {
    navDist[i * NN + i] = 0
    navNext[i * NN + i] = i
  }
  for (const [fromName, toName] of NAV_EDGES) {
    const i = navIndex.get(fromName)
    const j = navIndex.get(toName)
    if (i === undefined || j === undefined) throw new Error(`nav edge names an unknown node: ${fromName} to ${toName}`)
    const forward = detour(navPt[i], navPt[j])
    // Where an aisle has to go round a fixture and both sides are as short, the two directions take a side each,
    // so the stream going one way does not meet the stream coming back in the same gap.
    const back = detour(navPt[j], navPt[i], true)
    edgePts.set(i * NN + j, forward)
    edgePts.set(j * NN + i, back)
    navDist[i * NN + j] = pathLength(navPt[i], forward)
    navDist[j * NN + i] = pathLength(navPt[j], back)
    navNext[i * NN + j] = j
    navNext[j * NN + i] = i
  }
  for (let k = 0; k < NN; k++) {
    for (let i = 0; i < NN; i++) {
      const ik = navDist[i * NN + k]
      if (ik === Infinity) continue
      for (let j = 0; j < NN; j++) {
        const through = ik + navDist[k * NN + j]
        if (through < navDist[i * NN + j] - 1e-12) {
          navDist[i * NN + j] = through
          navNext[i * NN + j] = navNext[i * NN + k]
        }
      }
    }
  }

  function navPath(from: string, to: string): string[] {
    let i = nodeIndex(from)
    const j = nodeIndex(to)
    if (navNext[i * NN + j] < 0) return []
    const names = [NAV_NAMES[i]]
    while (i !== j) {
      i = navNext[i * NN + j]
      names.push(NAV_NAMES[i])
    }
    return names
  }

  function navDistance(from: string, to: string): number {
    return navDist[nodeIndex(from) * NN + nodeIndex(to)]
  }

  const costFrom = new Float64Array(NN)
  const costTo = new Float64Array(NN)

  /** Cost of stepping between a free point and each aisle node: straight when clear, otherwise unreachable. */
  function accessCosts(p: Pt, out: Float64Array): boolean {
    let any = false
    for (let n = 0; n < NN; n++) {
      if (clearBetween(p[0], p[1], navPt[n][0], navPt[n][1])) {
        out[n] = dist(p[0], p[1], navPt[n][0], navPt[n][1])
        any = true
      } else out[n] = Infinity
    }
    return any
  }

  function route(a: Pt, b: Pt): Pt[] {
    if (dist(a[0], a[1], b[0], b[1]) <= MOVE.directMaxM) return detour(a, b)
    if (!accessCosts(a, costFrom) || !accessCosts(b, costTo)) return detour(a, b)
    let best = Infinity
    let bi = -1
    let bj = -1
    for (let i = 0; i < NN; i++) {
      if (costFrom[i] === Infinity) continue
      for (let j = 0; j < NN; j++) {
        const c = costFrom[i] + navDist[i * NN + j] + costTo[j]
        if (c < best) { best = c; bi = i; bj = j }
      }
    }
    if (bi < 0) return detour(a, b)
    const pts: Pt[] = [[navPt[bi][0], navPt[bi][1]]]
    let k = bi
    while (k !== bj) {
      const next = navNext[k * NN + bj]
      for (const p of edgePts.get(k * NN + next) ?? []) pts.push([p[0], p[1]])
      k = next
    }
    pts.push([b[0], b[1]])
    // Cut the corner at each end when the walker can see past the aisle node.
    for (let cut = 0; cut < 2 && pts.length >= 2 && clearBetween(a[0], a[1], pts[1][0], pts[1][1]); cut++) pts.shift()
    for (let cut = 0; cut < 2 && pts.length >= 2; cut++) {
      const prev = pts.length >= 3 ? pts[pts.length - 3] : a
      if (!clearBetween(prev[0], prev[1], b[0], b[1])) break
      pts.splice(pts.length - 2, 1)
    }
    return pts
  }

  return {
    clearBetween, resolveFixtures, insideFixtureClearance, insideFixtureBody, crossesRope, detour, route, navPath, navDistance,
  }
}

/** The store without any stanchions: used where the queue layout does not matter (browsing spots, fixed places). */
const BARE: Nav = buildNav([])
const BY_LAYOUT: Record<QueueLayout, Nav> = {
  line: buildNav(railsOf('line').rects),
  serpentine: buildNav(railsOf('serpentine').rects),
}

/** The walkable map of a store whose checkout queue is laid out this way. */
export function navFor(layout: QueueLayout): Nav {
  return BY_LAYOUT[layout]
}

export function insideFixtureClearance(x: number, z: number): boolean {
  return BARE.insideFixtureClearance(x, z)
}

export function insideFixtureBody(x: number, z: number): boolean {
  return BARE.insideFixtureBody(x, z)
}

export function navPath(from: string, to: string): string[] {
  return BARE.navPath(from, to)
}

export function navDistance(from: string, to: string): number {
  return BARE.navDistance(from, to)
}
