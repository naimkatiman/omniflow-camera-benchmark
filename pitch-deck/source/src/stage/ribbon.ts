// A flat ribbon along a polyline on the floor, with mitred corners. Ported from the product's src/scene/live/ribbon.ts.
import { BufferAttribute, BufferGeometry } from 'three'
import type { Pt } from './layout'

/** Longest mitre, as a multiple of the half width, before a sharp corner is squared off. */
const MITRE_LIMIT = 2.5

export interface Ribbon {
  geometry: BufferGeometry
  /** Length of the line in metres. */
  length: number
  /** Distance along the line of each point given. */
  distances: number[]
}

/** Geometry with `position` and `aLine` = (distance along the line in metres, side from -1 to 1). */
export function createRibbon(path: readonly Pt[], halfWidth: number, y: number): Ribbon {
  const n = path.length
  const geometry = new BufferGeometry()
  const pos = new Float32Array(Math.max(n, 2) * 6)
  const ln = new Float32Array(Math.max(n, 2) * 4)
  const distances: number[] = []
  let dist = 0
  for (let i = 0; i < n; i++) {
    const [x, z] = path[i] as Pt
    let ax = 0, az = 0, bx = 0, bz = 0
    if (i > 0) {
      const p = path[i - 1] as Pt
      ax = x - p[0]; az = z - p[1]
      const l = Math.hypot(ax, az) || 1
      dist += l
      ax /= l; az /= l
    }
    if (i < n - 1) {
      const q = path[i + 1] as Pt
      bx = q[0] - x; bz = q[1] - z
      const l = Math.hypot(bx, bz) || 1
      bx /= l; bz /= l
    }
    if (i === 0) { ax = bx; az = bz }
    if (i === n - 1) { bx = ax; bz = az }
    // Mitre: the average of the two segment normals, lengthened so the ribbon keeps its width.
    let mx = -(az + bz), mz = ax + bx
    const ml = Math.hypot(mx, mz)
    if (ml < 1e-4) { mx = -az; mz = ax } else { mx /= ml; mz /= ml }
    const cos = mx * -az + mz * ax
    const k = halfWidth * Math.min(MITRE_LIMIT, 1 / Math.max(cos, 1e-3))
    pos.set([x + mx * k, y, z + mz * k, x - mx * k, y, z - mz * k], i * 6)
    ln.set([dist, 1, dist, -1], i * 4)
    distances.push(dist)
  }
  const index: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2
    // Wound so the ribbon faces up: the first vertex of each pair is on the left of the direction of travel.
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
  }
  geometry.setAttribute('position', new BufferAttribute(pos, 3))
  geometry.setAttribute('aLine', new BufferAttribute(ln, 2))
  geometry.setIndex(index)
  return { geometry, length: dist, distances }
}

/**
 * Replaces each corner of a path with a short arc so a pattern can run round it without kinking. Also returns, for
 * each point of the path given, the index of the rounded point that stands for it (the middle of its arc).
 */
export function roundCorners(path: readonly Pt[], radius: number, steps: number): { points: Pt[]; indexOf: number[] } {
  if (path.length < 3) return { points: path.slice(), indexOf: path.map((_, i) => i) }
  const points: Pt[] = [path[0] as Pt]
  const indexOf: number[] = [0]
  for (let i = 1; i < path.length - 1; i++) {
    const [px, pz] = path[i - 1] as Pt
    const [cx, cz] = path[i] as Pt
    const [nx, nz] = path[i + 1] as Pt
    const inLen = Math.hypot(cx - px, cz - pz)
    const outLen = Math.hypot(nx - cx, nz - cz)
    const r = Math.min(radius, inLen / 2, outLen / 2)
    const ax = cx + ((px - cx) / inLen) * r, az = cz + ((pz - cz) / inLen) * r
    const bx = cx + ((nx - cx) / outLen) * r, bz = cz + ((nz - cz) / outLen) * r
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const u = 1 - t
      // Quadratic curve with the corner as control point.
      const p: Pt = [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * az + 2 * u * t * cz + t * t * bz]
      // Where two corners share a leg end to end, an arc starts on the point the last one ended on: drop the
      // repeat, a leg of zero length has no direction for the ribbon to follow.
      const last = points[points.length - 1] as Pt
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-4) points.push(p)
      if (s === Math.round(steps / 2)) indexOf.push(points.length - 1)
    }
  }
  indexOf.push(points.length)
  points.push(path[path.length - 1] as Pt)
  return { points, indexOf }
}
