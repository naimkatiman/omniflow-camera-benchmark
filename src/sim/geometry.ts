/** Plane geometry helpers shared by the engine modules. Pure functions, metres. */
import type { Pt, Rect } from './layout'

export function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az)
}

export function inRect(x: number, z: number, r: Rect): boolean {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
}

export function grow(r: Rect, by: number): Rect {
  return { x0: r.x0 - by, z0: r.z0 - by, x1: r.x1 + by, z1: r.z1 + by }
}

export function rectArea(r: Rect): number {
  return (r.x1 - r.x0) * (r.z1 - r.z0)
}

/** True when the segment passes through the open interior of the rectangle. Touching an edge does not count. */
export function segmentHitsRect(ax: number, az: number, bx: number, bz: number, r: Rect): boolean {
  let t0 = 0
  let t1 = 1
  const dx = bx - ax
  const dz = bz - az
  if (Math.abs(dx) < 1e-12) {
    if (ax <= r.x0 || ax >= r.x1) return false
  } else {
    let ta = (r.x0 - ax) / dx
    let tb = (r.x1 - ax) / dx
    if (ta > tb) { const s = ta; ta = tb; tb = s }
    if (ta > t0) t0 = ta
    if (tb < t1) t1 = tb
    if (t0 >= t1) return false
  }
  if (Math.abs(dz) < 1e-12) {
    if (az <= r.z0 || az >= r.z1) return false
  } else {
    let ta = (r.z0 - az) / dz
    let tb = (r.z1 - az) / dz
    if (ta > tb) { const s = ta; ta = tb; tb = s }
    if (ta > t0) t0 = ta
    if (tb < t1) t1 = tb
    if (t0 >= t1) return false
  }
  return t1 - t0 > 1e-9
}

/**
 * If the point is inside the rectangle, moves it to the nearest edge.
 * Writes into `out` and returns true when it moved.
 */
export function pushOutOfRect(x: number, z: number, r: Rect, out: Pt): boolean {
  if (x <= r.x0 || x >= r.x1 || z <= r.z0 || z >= r.z1) return false
  const left = x - r.x0
  const right = r.x1 - x
  const up = z - r.z0
  const down = r.z1 - z
  const m = Math.min(left, right, up, down)
  out[0] = x
  out[1] = z
  if (m === left) out[0] = r.x0
  else if (m === right) out[0] = r.x1
  else if (m === up) out[1] = r.z0
  else out[1] = r.z1
  return true
}

export function polylineLength(path: readonly Pt[]): number {
  let total = 0
  for (let i = 0; i < path.length - 1; i++) total += dist(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1])
  return total
}

/** Point at arc length `s` from the head of the polyline. Clamped to both ends. */
export function pointAlong(path: readonly Pt[], s: number): Pt {
  if (s <= 0 || path.length === 1) return [path[0][0], path[0][1]]
  let left = s
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]
    const b = path[i + 1]
    const len = dist(a[0], a[1], b[0], b[1])
    if (left <= len && len > 0) return [a[0] + ((b[0] - a[0]) * left) / len, a[1] + ((b[1] - a[1]) * left) / len]
    left -= len
  }
  const end = path[path.length - 1]
  return [end[0], end[1]]
}

/**
 * Standing places along a queue polyline: slot 0 at the head, then one every
 * `spacing` metres for as long as the polyline lasts.
 */
export function queueSlots(path: readonly Pt[], spacing: number): Pt[] {
  const total = polylineLength(path)
  const slots: Pt[] = []
  for (let s = 0; s <= total + 1e-6; s += spacing) slots.push(pointAlong(path, s))
  return slots
}

/** Shortest signed difference between two headings, radians. */
export function angleDelta(from: number, to: number): number {
  let d = (to - from) % (2 * Math.PI)
  if (d > Math.PI) d -= 2 * Math.PI
  if (d < -Math.PI) d += 2 * Math.PI
  return d
}

/** Heading in the contract's convention: radians, 0 faces +z. */
export function headingOf(dx: number, dz: number): number {
  return Math.atan2(dx, dz)
}
