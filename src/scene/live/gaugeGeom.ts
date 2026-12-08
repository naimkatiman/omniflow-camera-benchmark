/**
 * Screen geometry for placing the gauge pills: the outline a zone makes on
 * screen, and the tests a seat has to pass against it and against what must
 * stay visible. Plain numbers and typed arrays, nothing allocated at call
 * time, so everything here is safe inside the frame loop.
 */

export const MAX_POLY = 8

const order = new Uint8Array(MAX_POLY)
const chain = new Uint8Array(MAX_POLY * 2)

function turn(pts: Float32Array, a: number, b: number, c: number): number {
  return (pts[b * 2] - pts[a * 2]) * (pts[c * 2 + 1] - pts[a * 2 + 1]) - (pts[b * 2 + 1] - pts[a * 2 + 1]) * (pts[c * 2] - pts[a * 2])
}

/** Convex hull of the first n points of pts (x, y pairs, n up to MAX_POLY), written to out. Returns the number of corners. */
export function hullInto(pts: Float32Array, n: number, out: Float32Array): number {
  for (let i = 0; i < n; i++) order[i] = i
  for (let i = 1; i < n; i++) {
    const v = order[i]
    let j = i - 1
    while (j >= 0 && (pts[order[j] * 2] > pts[v * 2] || (pts[order[j] * 2] === pts[v * 2] && pts[order[j] * 2 + 1] > pts[v * 2 + 1]))) {
      order[j + 1] = order[j]
      j--
    }
    order[j + 1] = v
  }
  let k = 0
  for (let i = 0; i < n; i++) {
    while (k >= 2 && turn(pts, chain[k - 2], chain[k - 1], order[i]) <= 0) k--
    chain[k++] = order[i]
  }
  const lower = k + 1
  for (let i = n - 2; i >= 0; i--) {
    while (k >= lower && turn(pts, chain[k - 2], chain[k - 1], order[i]) <= 0) k--
    chain[k++] = order[i]
  }
  const count = Math.min(k - 1, MAX_POLY)
  for (let i = 0; i < count; i++) {
    out[i * 2] = pts[chain[i] * 2]
    out[i * 2 + 1] = pts[chain[i] * 2 + 1]
  }
  return count
}

/** Distance from a point inside a convex outline to its edge, along a direction. */
export function exitDistance(poly: Float32Array, n: number, x: number, y: number, dx: number, dy: number): number {
  let best = Infinity
  for (let i = 0; i < n; i++) {
    const ax = poly[i * 2], ay = poly[i * 2 + 1]
    const j = (i + 1) % n
    const ex = poly[j * 2] - ax, ey = poly[j * 2 + 1] - ay
    const den = dx * ey - dy * ex
    if (Math.abs(den) < 1e-6) continue
    const t = ((ax - x) * ey - (ay - y) * ex) / den
    const s = ((ax - x) * dy - (ay - y) * dx) / den
    if (t > 0 && s >= -1e-3 && s <= 1 + 1e-3 && t < best) best = t
  }
  return Number.isFinite(best) ? best : 0
}

/** Does an upright box touch a convex outline? Separating axes: the box's two and one per edge of the outline. */
export function boxHitsPoly(left: number, top: number, right: number, bottom: number, poly: Float32Array, n: number): boolean {
  if (n < 3) return false
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (let i = 0; i < n; i++) {
    const x = poly[i * 2], y = poly[i * 2 + 1]
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  if (maxX <= left || minX >= right || maxY <= top || minY >= bottom) return false
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const nx = poly[j * 2 + 1] - poly[i * 2 + 1]
    const ny = poly[i * 2] - poly[j * 2]
    let pMin = Infinity, pMax = -Infinity
    for (let v = 0; v < n; v++) {
      const d = poly[v * 2] * nx + poly[v * 2 + 1] * ny
      if (d < pMin) pMin = d
      if (d > pMax) pMax = d
    }
    const a = left * nx + top * ny, b = right * nx + top * ny, c = left * nx + bottom * ny, d = right * nx + bottom * ny
    const bMin = Math.min(a, b, c, d), bMax = Math.max(a, b, c, d)
    if (bMax <= pMin || bMin >= pMax) return false
  }
  return true
}

export function insidePoly(x: number, y: number, poly: Float32Array, n: number): boolean {
  let sign = 0
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const cross = (poly[j * 2] - poly[i * 2]) * (y - poly[i * 2 + 1]) - (poly[j * 2 + 1] - poly[i * 2 + 1]) * (x - poly[i * 2])
    if (cross === 0) continue
    const s = cross > 0 ? 1 : -1
    if (sign === 0) sign = s
    else if (s !== sign) return false
  }
  return true
}

/**
 * The point of an outline nearest to (x, y), written to out as x, y, the
 * index of the edge it lies on and how far along that edge it is (0 to 1).
 */
export function nearestOnPoly(poly: Float32Array, n: number, x: number, y: number, out: Float32Array): void {
  let best = Infinity
  for (let i = 0; i < n; i++) {
    const ax = poly[i * 2], ay = poly[i * 2 + 1]
    const j = (i + 1) % n
    const ex = poly[j * 2] - ax, ey = poly[j * 2 + 1] - ay
    const len2 = ex * ex + ey * ey
    const t = len2 > 0 ? Math.min(Math.max(((x - ax) * ex + (y - ay) * ey) / len2, 0), 1) : 0
    const px = ax + ex * t, py = ay + ey * t
    const d = (px - x) * (px - x) + (py - y) * (py - y)
    if (d < best) {
      best = d
      out[0] = px
      out[1] = py
      out[2] = i
      out[3] = t
    }
  }
}

/**
 * Rectangles as left, top, right, bottom and a weight, five numbers each.
 * Returns the summed weight of those a box touches, stopping at `enough`.
 */
export function weightTouching(rects: Float32Array, count: number, left: number, top: number, right: number, bottom: number, enough: number): number {
  let sum = 0
  for (let i = 0; i < count && sum < enough; i++) {
    const o = i * 5
    if (rects[o] < right && rects[o + 2] > left && rects[o + 1] < bottom && rects[o + 3] > top) sum += rects[o + 4]
  }
  return Math.min(sum, enough)
}

/** Does a straight line from (ax, ay) to (bx, by) pass through an upright box? */
export function segmentHitsBox(ax: number, ay: number, bx: number, by: number, left: number, top: number, right: number, bottom: number): boolean {
  let t0 = 0
  let t1 = 1
  const dx = bx - ax
  const dy = by - ay
  for (let axis = 0; axis < 2; axis++) {
    const d = axis === 0 ? dx : dy
    const from = axis === 0 ? ax : ay
    const lo = axis === 0 ? left : top
    const hi = axis === 0 ? right : bottom
    if (Math.abs(d) < 1e-9) {
      if (from <= lo || from >= hi) return false
      continue
    }
    let a = (lo - from) / d
    let b = (hi - from) / d
    if (a > b) { const s = a; a = b; b = s }
    if (a > t0) t0 = a
    if (b < t1) t1 = b
    if (t0 >= t1) return false
  }
  return true
}
