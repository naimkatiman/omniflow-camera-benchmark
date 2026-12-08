/**
 * Browsing spots: the places beside each rack where a shopper stands to
 * look. Fixed geometry derived from the floor plan, so two shoppers never
 * pick the same place and nobody stands inside a fixture.
 */
import { NAV_NODES, RACKS, ZONES, type Pt, type Rect } from './layout'
import { dist, grow, headingOf, inRect } from './geometry'
import { FIXTURES, insideFixtureBody, insideFixtureClearance } from './nav'
import { BROWSE } from './params'
import { STREAM, rand, randRange, type RngState } from './rng'
import { ZONE_A, ZONE_B } from './world'

export interface Spot {
  x: number
  z: number
  /** ZONE_A or ZONE_B. */
  zone: number
  /** Index into RACKS. */
  rack: number
  /** Heading that faces the rack. */
  face: number
  table: boolean
}

/** Spots closer than this to each other, or to an aisle node, are dropped so aisles stay passable. */
const MIN_SPOT_GAP_M = 0.58
const NODE_KEEP_CLEAR_M = 0.55
/** No spot with another fixture this close behind it: the gap left would be too narrow for anyone to pass (design). */
const PASS_BEHIND_M = 0.8

function distToRect(x: number, z: number, r: Rect): number {
  return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1))
}
/** Tables draw more lookers than rails: that is where the sale bins are (synthetic). */
const TABLE_WEIGHT = 1.5
/** Chance weight of staying at the rack one is already at. */
const SAME_RACK_WEIGHT = 0.2

function buildSpots(): Spot[] {
  const spots: Spot[] = []
  const nodes = Object.values(NAV_NODES)
  const accept = (x: number, z: number, zone: number, rack: number, fx: number, fz: number, table: boolean): void => {
    const rect: Rect = grow(zone === ZONE_A ? ZONES.A.rect : ZONES.B.rect, -0.1)
    if (!inRect(x, z, rect) || insideFixtureBody(x, z)) return
    if (nodes.some((n) => dist(x, z, n[0], n[1]) < NODE_KEEP_CLEAR_M)) return
    if (spots.some((s) => dist(x, z, s.x, s.z) < MIN_SPOT_GAP_M)) return
    // Someone standing here must leave room to walk past behind them, between their back and the next fixture.
    if (FIXTURES.some((f, i) => i !== rack && distToRect(x, z, f) < PASS_BEHIND_M)) return
    spots.push({ x, z, zone, rack, face: headingOf(fx - x, fz - z), table })
  }
  RACKS.forEach((r, rack) => {
    if (r.zone !== 'A' && r.zone !== 'B') return
    const zone = r.zone === 'A' ? ZONE_A : ZONE_B
    const table = r.kind === 'table'
    const off = BROWSE.standOffM
    const along = (len: number): number[] => {
      const n = Math.max(1, Math.floor((len - 0.5) / BROWSE.spotSpacingM) + 1)
      const span = (n - 1) * BROWSE.spotSpacingM
      return Array.from({ length: n }, (_, i) => -span / 2 + i * BROWSE.spotSpacingM)
    }
    for (const dx of along(r.w)) {
      accept(r.x + dx, r.z - r.d / 2 - off, zone, rack, r.x + dx, r.z, table)
      accept(r.x + dx, r.z + r.d / 2 + off, zone, rack, r.x + dx, r.z, table)
    }
    if (table) {
      for (const dz of along(r.d)) {
        accept(r.x - r.w / 2 - off, r.z + dz, zone, rack, r.x, r.z + dz, table)
        accept(r.x + r.w / 2 + off, r.z + dz, zone, rack, r.x, r.z + dz, table)
      }
    }
  })
  return spots
}

export const SPOTS: Spot[] = buildSpots()
const BY_ZONE: Record<number, number[]> = {
  [ZONE_A]: SPOTS.map((s, i) => (s.zone === ZONE_A ? i : -1)).filter((i) => i >= 0),
  [ZONE_B]: SPOTS.map((s, i) => (s.zone === ZONE_B ? i : -1)).filter((i) => i >= 0),
}

export function spotCount(zone: number): number {
  return BY_ZONE[zone].length
}

/**
 * Chooses a free spot in the zone by weighted chance and returns its index,
 * or -1 with a free-standing place in `out` when every spot is taken.
 * Draws from the movement stream: how many draws happen depends on the crowd.
 */
export function pickSpot(rng: RngState, spotUser: Int32Array, zone: number, currentRack: number, out: Pt): number {
  const list = BY_ZONE[zone]
  let total = 0
  for (let k = 0; k < list.length; k++) {
    const s = SPOTS[list[k]]
    if (spotUser[list[k]] !== 0) continue
    total += (s.table ? TABLE_WEIGHT : 1) * (s.rack === currentRack ? SAME_RACK_WEIGHT : 1)
  }
  if (total > 0) {
    let pick = rand(rng, STREAM.movement) * total
    let last = -1
    for (let k = 0; k < list.length; k++) {
      const s = SPOTS[list[k]]
      if (spotUser[list[k]] !== 0) continue
      last = list[k]
      pick -= (s.table ? TABLE_WEIGHT : 1) * (s.rack === currentRack ? SAME_RACK_WEIGHT : 1)
      if (pick <= 0) break
    }
    out[0] = SPOTS[last].x
    out[1] = SPOTS[last].z
    return last
  }
  // Zone packed beyond its spots: stand somewhere open in the aisles.
  const rect = grow(zone === ZONE_A ? ZONES.A.rect : ZONES.B.rect, -0.6)
  for (let tries = 0; tries < 16; tries++) {
    const x = randRange(rng, STREAM.movement, rect.x0, rect.x1)
    const z = randRange(rng, STREAM.movement, rect.z0, rect.z1)
    if (insideFixtureClearance(x, z)) continue
    out[0] = x
    out[1] = z
    return -1
  }
  // The zone anchors sit under fixtures, so fall back to the zone's aisle node.
  const node = zone === ZONE_A ? NAV_NODES.aCentre : NAV_NODES.bCentre
  out[0] = node[0]
  out[1] = node[1]
  return -1
}
