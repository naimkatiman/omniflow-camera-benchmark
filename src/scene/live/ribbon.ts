/**
 * A flat ribbon along a polyline on the floor, with mitred corners. Used for
 * dispatch routes and the sign's chevron path. Buffers are allocated once and
 * rewritten in place, so a route can follow a walking staff member every frame.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three'
import type { Pt } from '../../sim/layout'

/** Longest mitre, as a multiple of the half width, before a sharp corner is squared off. */
const MITRE_LIMIT = 2.5

/**
 * Geometry for up to maxPoints polyline points. Attributes: position, and
 * aLine = (distance along the line in metres, side from -1 to 1).
 */
export function createRibbonGeometry(maxPoints: number): BufferGeometry {
  const geo = new BufferGeometry()
  const position = new BufferAttribute(new Float32Array(maxPoints * 2 * 3), 3)
  const line = new BufferAttribute(new Float32Array(maxPoints * 2 * 2), 2)
  position.setUsage(DynamicDrawUsage)
  line.setUsage(DynamicDrawUsage)
  const index = new Uint16Array((maxPoints - 1) * 6)
  for (let i = 0; i < maxPoints - 1; i++) {
    const a = i * 2
    // Wound so the ribbon faces up: the first vertex of each pair is on the left of the direction of travel.
    index.set([a, a + 2, a + 1, a + 1, a + 2, a + 3], i * 6)
  }
  geo.setAttribute('position', position)
  geo.setAttribute('aLine', line)
  geo.setIndex(new BufferAttribute(index, 1))
  geo.setDrawRange(0, 0)
  return geo
}

/**
 * Writes n points (x, z pairs in pts) into the ribbon. Consecutive points must
 * not coincide. Returns the length of the line in metres.
 */
export function writeRibbon(geo: BufferGeometry, pts: Float32Array, n: number, halfWidth: number, y: number): number {
  const position = geo.getAttribute('position') as BufferAttribute
  const line = geo.getAttribute('aLine') as BufferAttribute
  const pos = position.array as Float32Array
  const ln = line.array as Float32Array
  if (n < 2) {
    geo.setDrawRange(0, 0)
    return 0
  }
  let dist = 0
  for (let i = 0; i < n; i++) {
    const x = pts[i * 2]
    const z = pts[i * 2 + 1]
    // Unit directions of the segments before and after this point.
    let ax = 0, az = 0, bx = 0, bz = 0
    if (i > 0) {
      ax = x - pts[i * 2 - 2]; az = z - pts[i * 2 - 1]
      const l = Math.hypot(ax, az) || 1
      dist += l
      ax /= l; az /= l
    }
    if (i < n - 1) {
      bx = pts[i * 2 + 2] - x; bz = pts[i * 2 + 3] - z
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
    const o = i * 6
    pos[o] = x + mx * k; pos[o + 1] = y; pos[o + 2] = z + mz * k
    pos[o + 3] = x - mx * k; pos[o + 4] = y; pos[o + 5] = z - mz * k
    const u = i * 4
    ln[u] = dist; ln[u + 1] = 1
    ln[u + 2] = dist; ln[u + 3] = -1
  }
  position.needsUpdate = true
  line.needsUpdate = true
  geo.setDrawRange(0, (n - 1) * 6)
  return dist
}

/** Replaces each corner of a path with a short arc so a pattern can run round it without kinking. Allocates: for static paths only. */
export function roundCorners(path: Pt[], radius: number, steps: number): Pt[] {
  if (path.length < 3) return path.slice()
  const out: Pt[] = [path[0]]
  for (let i = 1; i < path.length - 1; i++) {
    const [px, pz] = path[i - 1]
    const [cx, cz] = path[i]
    const [nx, nz] = path[i + 1]
    const inLen = Math.hypot(cx - px, cz - pz)
    const outLen = Math.hypot(nx - cx, nz - cz)
    const r = Math.min(radius, inLen / 2, outLen / 2)
    const ax = cx + ((px - cx) / inLen) * r, az = cz + ((pz - cz) / inLen) * r
    const bx = cx + ((nx - cx) / outLen) * r, bz = cz + ((nz - cz) / outLen) * r
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const u = 1 - t
      // Quadratic curve through the corner as control point.
      out.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * az + 2 * u * t * cz + t * t * bz])
    }
  }
  out.push(path[path.length - 1])
  return out
}

/**
 * The same rounding for a path that changes every frame: reads n points (x, z pairs) from src and writes the
 * rounded path into out without allocating. Returns the number of points written; out must hold
 * 2 + (n - 2) * (steps + 1) of them.
 */
export function roundCornersInto(src: Float32Array, n: number, radius: number, steps: number, out: Float32Array): number {
  if (n < 3) {
    for (let i = 0; i < n * 2; i++) out[i] = src[i]
    return n
  }
  out[0] = src[0]
  out[1] = src[1]
  let m = 1
  for (let i = 1; i < n - 1; i++) {
    const px = src[i * 2 - 2], pz = src[i * 2 - 1]
    const cx = src[i * 2], cz = src[i * 2 + 1]
    const nx = src[i * 2 + 2], nz = src[i * 2 + 3]
    const inLen = Math.hypot(cx - px, cz - pz)
    const outLen = Math.hypot(nx - cx, nz - cz)
    const r = Math.min(radius, inLen / 2, outLen / 2)
    const ax = cx + ((px - cx) / inLen) * r, az = cz + ((pz - cz) / inLen) * r
    const bx = cx + ((nx - cx) / outLen) * r, bz = cz + ((nz - cz) / outLen) * r
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const u = 1 - t
      out[m * 2] = u * u * ax + 2 * u * t * cx + t * t * bx
      out[m * 2 + 1] = u * u * az + 2 * u * t * cz + t * t * bz
      m++
    }
  }
  out[m * 2] = src[n * 2 - 2]
  out[m * 2 + 1] = src[n * 2 - 1]
  return m + 1
}

/** Point at a distance along a polyline. Past the end it keeps going straight along the last segment. */
export function pointAlong(path: readonly (readonly [number, number])[], dist: number, out: [number, number]): void {
  let left = dist
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i]
    const [bx, bz] = path[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    if (left <= len || i === path.length - 2) {
      const t = len > 0 ? left / len : 0
      out[0] = ax + (bx - ax) * t
      out[1] = az + (bz - az) * t
      return
    }
    left -= len
  }
  out[0] = path[0][0]
  out[1] = path[0][1]
}
