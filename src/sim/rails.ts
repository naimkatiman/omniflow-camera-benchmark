/**
 * The queue stanchions as the engine sees them: where the posts stand and
 * where the belts run for each queue layout, so that walkers go round the
 * rope and not through it.
 *
 * The 3D scene draws the same posts from src/scene/live/stanchions.ts. The
 * rules here are the same rules, and rails.test.ts fails if the two ever
 * disagree about a single post.
 */
import { QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, ZONES, type Pt, type Rect } from './layout'
import type { QueueLayout } from './types'

/** The rail of the straight line stands this far to the side of it, metres. */
export const RAIL_OFFSET_M = 0.72
/** No belt is longer than this: longer runs get posts in between. */
const MAX_SPACING_M = 1.6
const D = ZONES.D.rect
/** The roped lane never reaches into the walkway. */
const SOUTH_LIMIT_Z = D.z1 + 0.1
/** Half the thickness of a belt as an obstacle, metres. With a body radius on top no walker's centre comes within 0.28 m of a post. */
export const RAIL_HALF_M = 0.06

export interface Rails {
  /** Runs of belt, each a polyline from post to post. */
  chains: Pt[][]
  /** Every post, corner posts and the ones in between. */
  posts: Pt[]
  /** One thin axis-aligned box per straight piece of belt. */
  rects: Rect[]
}

/** Straight line: one rail on the side away from the counters, from the edge of the zone to just past the head. */
function lineChains(path: readonly Pt[]): Pt[][] {
  const [hx, hz] = path[0]
  const tail = path[path.length - 1]
  const southward = tail[1] >= hz
  const endZ = southward ? Math.min(tail[1], SOUTH_LIMIT_Z - 0.15) : Math.max(tail[1], D.z0 + 0.2)
  return [[[hx - RAIL_OFFSET_M, endZ], [hx - RAIL_OFFSET_M, hz - (southward ? 0.4 : -0.4)]]]
}

/**
 * Serpentine: belts between neighbouring runs with a gap at each turn, an
 * outer boundary along the walkway side, and the last lane left open at its
 * far end, which is where people join.
 */
function serpentineChains(path: readonly Pt[]): Pt[][] {
  const runs: number[] = []
  for (const [x] of path) if (runs.length === 0 || Math.abs(runs[runs.length - 1] - x) > 0.05) runs.push(x)
  if (runs.length < 4) return lineChains(path)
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
  return [
    [[edge(0), zSouth - h], [edge(0), zNorth - h], [edge(2), zNorth - h], [edge(2), zSouth - h]],
    [[runs[0] - dir * h, zSouth - h], [runs[0] - dir * h, south], [edge(last), south], [edge(last), zNorth]],
    [[edge(1), south], [edge(1), zNorth + h]],
  ]
}

function postsOf(chains: readonly Pt[][]): Pt[] {
  const posts: Pt[] = []
  const add = (x: number, z: number): void => {
    if (!posts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 0.06)) posts.push([x, z])
  }
  for (const chain of chains) {
    add(chain[0][0], chain[0][1])
    for (let i = 1; i < chain.length; i++) {
      const [ax, az] = chain[i - 1]
      const [bx, bz] = chain[i]
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / MAX_SPACING_M))
      for (let s = 1; s <= steps; s++) add(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps)
    }
  }
  return posts
}

function rectsOf(chains: readonly Pt[][]): Rect[] {
  const rects: Rect[] = []
  for (const chain of chains) {
    for (let i = 1; i < chain.length; i++) {
      const [ax, az] = chain[i - 1]
      const [bx, bz] = chain[i]
      rects.push({
        x0: Math.min(ax, bx) - RAIL_HALF_M, z0: Math.min(az, bz) - RAIL_HALF_M,
        x1: Math.max(ax, bx) + RAIL_HALF_M, z1: Math.max(az, bz) + RAIL_HALF_M,
      })
    }
  }
  return rects
}

function build(chains: Pt[][]): Rails {
  return { chains, posts: postsOf(chains), rects: rectsOf(chains) }
}

const RAILS: Record<QueueLayout, Rails> = {
  line: build(lineChains(QUEUE_PATH_LINE)),
  serpentine: build(serpentineChains(QUEUE_PATH_SERPENTINE)),
}

export function railsOf(layout: QueueLayout): Rails {
  return RAILS[layout]
}

/** Distance from a point to the nearest post of a layout, metres. */
export function nearestPostM(layout: QueueLayout, x: number, z: number): number {
  let best = Infinity
  for (const p of RAILS[layout].posts) best = Math.min(best, Math.hypot(p[0] - x, p[1] - z))
  return best
}
