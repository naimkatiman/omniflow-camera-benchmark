/**
 * Where the queue stanchions stand for a given queue layout. Posts keep
 * their index from one layout to the next so they can glide into the new
 * arrangement; posts a layout does not need are put away at the store point.
 */
import { ZONES, type Pt } from '../../sim/layout'
import type { QueueLayout } from '../../sim/types'

export const MAX_POSTS = 28
export const MAX_BELTS = 30

export interface StanchionPlan {
  /** x, z pairs for MAX_POSTS posts: the first `used` are in the layout, the rest wait at the store point, unseen. */
  posts: Float32Array
  used: number
  /** Index pairs of posts joined by a belt. */
  belts: Uint8Array
  beltCount: number
}

const MAX_SPACING_M = 1.6
const RAIL_OFFSET_M = 0.72
/** The roped lane never reaches into the walkway: anyone past this line is standing in the through-route. */
const D = ZONES.D.rect
const SOUTH_LIMIT_Z = D.z1 + 0.1
/** Where spare posts come out from and go back to: the quiet north-west corner of the checkout zone. */
const STORE_POINT: Pt = [D.x0 + 0.6, D.z0 + 0.5]

class Builder {
  readonly posts: number[] = []
  readonly belts: number[] = []

  private post(x: number, z: number): number {
    for (let i = 0; i < this.posts.length / 2; i++) {
      if (Math.hypot(this.posts[i * 2] - x, this.posts[i * 2 + 1] - z) < 0.06) return i
    }
    this.posts.push(x, z)
    return this.posts.length / 2 - 1
  }

  /** A run of posts joined by belts, with extra posts so no belt is longer than MAX_SPACING_M. */
  chain(points: Pt[]): void {
    let prev = this.post(points[0][0], points[0][1])
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1]
      const [bx, bz] = points[i]
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / MAX_SPACING_M))
      for (let s = 1; s <= steps; s++) {
        const next = this.post(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps)
        if (next !== prev) this.belts.push(prev, next)
        prev = next
      }
    }
  }
}

/** Straight line: one rail on the side away from the counters, from the head to the edge of the zone. */
function planLine(b: Builder, path: readonly Pt[]): void {
  const [hx, hz] = path[0]
  const tail = path[path.length - 1]
  const southward = tail[1] >= hz
  const endZ = southward ? Math.min(tail[1], SOUTH_LIMIT_Z - 0.15) : Math.max(tail[1], D.z0 + 0.2)
  // Listed from the far end to the head so these posts pair up with the nearest serpentine posts.
  b.chain([[hx - RAIL_OFFSET_M, endZ], [hx - RAIL_OFFSET_M, hz - (southward ? 0.4 : -0.4)]])
}

/**
 * Serpentine: belts between neighbouring runs with a gap at each turn, an
 * outer boundary along the walkway side, and the last lane left open where
 * people join. The side toward the counters stays open so the head of the
 * queue can walk to any counter.
 */
function planSerpentine(b: Builder, path: readonly Pt[]): boolean {
  const runs: number[] = []
  for (const [x] of path) if (runs.length === 0 || Math.abs(runs[runs.length - 1] - x) > 0.05) runs.push(x)
  if (runs.length < 4) return false
  let zSouth = -Infinity
  let zNorth = Infinity
  for (const [, z] of path.slice(1)) {
    zSouth = Math.max(zSouth, z)
    zNorth = Math.min(zNorth, z)
  }
  const h = Math.abs(runs[0] - runs[1]) / 2
  const dir = Math.sign(runs[1] - runs[0])
  const edge = (i: number): number => runs[i] + dir * h
  const south = Math.min(zSouth + h, SOUTH_LIMIT_Z)
  const last = runs.length - 1
  // Dividers after runs 0 and 2 hang from the north boundary; the one after run 1 stands on the south boundary.
  b.chain([[edge(0), zSouth - h], [edge(0), zNorth - h], [edge(2), zNorth - h], [edge(2), zSouth - h]])
  b.chain([[runs[0] - dir * h, zSouth - h], [runs[0] - dir * h, south], [edge(last), south], [edge(last), zNorth]])
  b.chain([[edge(1), south], [edge(1), zNorth + h]])
  return true
}

export function planStanchions(layout: QueueLayout, path: readonly Pt[]): StanchionPlan {
  const b = new Builder()
  if (path.length >= 2) {
    const done = layout === 'serpentine' && planSerpentine(b, path)
    if (!done) planLine(b, path)
  }
  const used = Math.min(b.posts.length / 2, MAX_POSTS)
  const posts = new Float32Array(MAX_POSTS * 2)
  for (let i = 0; i < MAX_POSTS; i++) {
    if (i < used) {
      posts[i * 2] = b.posts[i * 2]
      posts[i * 2 + 1] = b.posts[i * 2 + 1]
    } else {
      posts[i * 2] = STORE_POINT[0]
      posts[i * 2 + 1] = STORE_POINT[1]
    }
  }
  const belts = new Uint8Array(MAX_BELTS * 2)
  let beltCount = 0
  for (let i = 0; i < b.belts.length / 2 && beltCount < MAX_BELTS; i++) {
    const a = b.belts[i * 2]
    const c = b.belts[i * 2 + 1]
    if (a >= used || c >= used) continue
    belts[beltCount * 2] = a
    belts[beltCount * 2 + 1] = c
    beltCount++
  }
  return { posts, used, belts, beltCount }
}
