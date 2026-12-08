/**
 * Where a gauge pill sits on screen: beside the zone it describes, never on
 * it, joined to the zone's edge by a short line. Each frame the zone's
 * outline is projected to the screen; the pill takes the best free seat
 * around it (clear of the window edge, the interface panels, the other pills
 * and, as far as possible, the other zones) and keeps that seat until another
 * is clearly better, so it does not hop about while the camera moves.
 */
import { Vector3, type Camera, type Object3D } from 'three'
import type { Rect } from '../../sim/layout'
import { SAFE_MARGIN_PX, panelRects } from '../../ui/lib/layout'
import type { GaugeSink } from './gaugeParts'

export interface GaugeSubject {
  /** Floor outline of what the gauge describes, in the model's metres. */
  rect: Rect
  /** Height of what stands on it and must not be covered. 0 for an open floor zone, whose outline is the floor inlay. */
  height: number
  /**
   * How unwelcome each seat is, as seen on screen: right, upper right, above,
   * upper left, left, lower left, below, lower right. 0 is the favourite.
   * In the same unit as the other costs: 80 is a pill lying wholly on another zone.
   */
  sides: readonly number[]
}

/** Clear space kept between a pill and a panel, between two pills, and between a pill and its own zone. */
const PANEL_GAP_PX = 10
const PILL_GAP_PX = 6
const ZONE_GAP_PX = 6
/** A pill that has not been placed for this long is off the page and no longer in anyone's way. */
const STALE_MS = 250
/** Share of the zone that must be on screen for its pill to show, and the larger share at which a hidden one comes back. */
const VISIBLE_SHARE = 0.35
const VISIBLE_AGAIN_SHARE = 0.45
/** A seat is tried further out, in steps, until the pill clears its zone. */
const PUSH_STEP_PX = 10
const PUSH_STEPS = 7
const COST_PER_PUSH_PX = 0.4
const COST_PER_CLAMP_PX = 1.5
const COST_ON_OTHER_ZONE = 80
/** The seat a pill already has is this much better than it looks: it only moves for a clear gain. */
const KEEP_BONUS = 18
const UNUSABLE = 1000
/** Time a pill takes to glide to a new seat. */
const MOVE_S = 0.3
const SEATS = 8
const DIR_X = [1, Math.SQRT1_2, 0, -Math.SQRT1_2, -1, -Math.SQRT1_2, 0, Math.SQRT1_2]
const DIR_Y = [0, -Math.SQRT1_2, -1, -Math.SQRT1_2, 0, Math.SQRT1_2, 1, Math.SQRT1_2]
const MAX_POLY = 8

export interface GaugePlacer {
  /** Position callback for the gauge's Html wrapper. Returns the pill's top left corner. */
  place: (el: Object3D, camera: Camera, size: { width: number; height: number }) => number[]
  /** Call when the gauge leaves the page: its place stops being an obstacle and its slot is reused. */
  release: () => void
}

interface Placed {
  left: number; top: number; right: number; bottom: number
  /** When the pill was last drawn at that place. */
  at: number
  /** Screen outline of the zone, as x, y pairs, and when it was last projected. */
  poly: Float32Array
  polyN: number
  polyAt: number
  free: boolean
}

/** Where every pill last landed and what every zone covers. A pill gives way to those in earlier slots, so two never swap places. */
const placed: Placed[] = []

function claim(): number {
  const spare = placed.findIndex((p) => p.free)
  if (spare >= 0) {
    placed[spare].free = false
    return spare
  }
  return placed.push({
    left: 0, top: 0, right: 0, bottom: 0, at: -Infinity, poly: new Float32Array(MAX_POLY * 2), polyN: 0, polyAt: -Infinity, free: false,
  }) - 1
}

function clamp(v: number, lo: number, hi: number): number {
  return hi < lo ? lo : Math.min(Math.max(v, lo), hi)
}

const projected = new Vector3()
const pts = new Float32Array(MAX_POLY * 2)
const order = new Uint8Array(MAX_POLY)
const chain = new Uint8Array(MAX_POLY * 2)

function turn(a: number, b: number, c: number): number {
  return (pts[b * 2] - pts[a * 2]) * (pts[c * 2 + 1] - pts[a * 2 + 1]) - (pts[b * 2 + 1] - pts[a * 2 + 1]) * (pts[c * 2] - pts[a * 2])
}

/** Convex hull of the first n points of pts, written to out as x, y pairs. Returns the number of corners. */
function hullInto(n: number, out: Float32Array): number {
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
    while (k >= 2 && turn(chain[k - 2], chain[k - 1], order[i]) <= 0) k--
    chain[k++] = order[i]
  }
  const lower = k + 1
  for (let i = n - 2; i >= 0; i--) {
    while (k >= lower && turn(chain[k - 2], chain[k - 1], order[i]) <= 0) k--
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
function exitDistance(poly: Float32Array, n: number, x: number, y: number, dx: number, dy: number): number {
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
function boxHitsPoly(left: number, top: number, right: number, bottom: number, poly: Float32Array, n: number): boolean {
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

function insidePoly(x: number, y: number, poly: Float32Array, n: number): boolean {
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

/** Share of a box (sampled at nine points) that lies on any zone other than the pill's own. */
function shareOnOtherZones(left: number, top: number, w: number, h: number, own: number, now: number): number {
  let hits = 0
  for (let sy = 0; sy < 3; sy++) {
    for (let sx = 0; sx < 3; sx++) {
      const x = left + (w * (sx + 0.5)) / 3
      const y = top + (h * (sy + 0.5)) / 3
      for (let i = 0; i < placed.length; i++) {
        const p = placed[i]
        if (i === own || p.free || now - p.polyAt > STALE_MS) continue
        if (insidePoly(x, y, p.poly, p.polyN)) { hits++; break }
      }
    }
  }
  return hits / 9
}

/**
 * Places one gauge beside its subject. leadPx is the length of the line
 * between the pill and the zone's edge.
 */
export function createGaugePlacer(sink: GaugeSink, subject: GaugeSubject, leadPx: () => number): GaugePlacer {
  let w = 0
  let h = 0
  /**
   * The pill's size is read when the browser reports a change of it (a number gains a digit, the compact look comes
   * on, the pill is hidden behind its card), never on a timer: a stale width lets two pills overlap.
   */
  let observed: HTMLDivElement | null = null
  const measure = (): void => {
    w = observed ? observed.offsetWidth : 0
    h = observed ? observed.offsetHeight : 0
  }
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
  let away = false
  /** The seat taken, or -1 before the first placement. */
  let seat = -1
  /** Pill centre relative to the middle of the zone on screen: now, and where it glides from after a change of seat. */
  let offX = 0
  let offY = 0
  let fromX = 0
  let fromY = 0
  let glide = 1
  let lastMs = 0
  let leadKey = ''
  // The slot is taken at the first placement and again after a release: React's development mode runs every
  // cleanup once straight after mounting, and a placer that stayed released would be invisible to the others.
  let rank = -1
  let own: Placed | null = null
  const { rect, height, sides } = subject
  const corners = height > 0 ? 8 : 4

  const setAway = (root: HTMLDivElement, next: boolean): void => {
    if (next === away) return
    away = next
    root.dataset.away = next ? '1' : '0'
  }

  const place: GaugePlacer['place'] = (el, camera, size) => {
    if (own === null) {
      rank = claim()
      own = placed[rank]
    }
    const now = performance.now()
    const dt = Math.min((now - lastMs) / 1000, 0.1)
    lastMs = now

    // The zone's outline on screen.
    let behind = false
    for (let i = 0; i < corners; i++) {
      projected.set(i & 1 ? rect.x1 : rect.x0, i & 4 ? height : 0, i & 2 ? rect.z1 : rect.z0)
      if (el.parent) projected.applyMatrix4(el.parent.matrixWorld)
      projected.project(camera)
      if (projected.z > 1 || projected.z < -1) behind = true
      pts[i * 2] = (projected.x * 0.5 + 0.5) * size.width
      pts[i * 2 + 1] = (-projected.y * 0.5 + 0.5) * size.height
    }
    const n = hullInto(corners, own.poly)
    own.polyN = n
    own.polyAt = now
    const poly = own.poly
    let cx = 0, cy = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (let i = 0; i < n; i++) {
      const x = poly[i * 2], y = poly[i * 2 + 1]
      cx += x / n
      cy += y / n
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    }
    const idle = [Math.round(cx), Math.round(cy)]

    const root = sink.root
    if (!root) return idle
    if (root !== observed) {
      sizes?.disconnect()
      observed = root
      sizes?.observe(root)
      measure()
    }
    // Not laid out (hidden while its detail card is open): nothing to place.
    if (w === 0) {
      own.at = -Infinity
      seat = -1
      return idle
    }

    // A zone that is mostly off screen is another part of the store: its pill leaves instead of crowding the edge.
    const seenW = Math.max(Math.min(maxX, size.width) - Math.max(minX, 0), 0)
    const seenH = Math.max(Math.min(maxY, size.height) - Math.max(minY, 0), 0)
    const share = (seenW * seenH) / Math.max((maxX - minX) * (maxY - minY), 1)
    if (behind || n < 3 || share < (away ? VISIBLE_AGAIN_SHARE : VISIBLE_SHARE)) {
      setAway(root, true)
      own.at = -Infinity
      seat = -1
      return idle
    }

    const lead = leadPx()
    const minLeft = SAFE_MARGIN_PX
    const maxLeft = size.width - SAFE_MARGIN_PX - w
    const minTop = SAFE_MARGIN_PX
    const maxTop = size.height - SAFE_MARGIN_PX - h
    const panels = panelRects()

    let best = -1
    let bestCost = Infinity
    let bestLeft = 0
    let bestTop = 0
    for (let k = 0; k < SEATS; k++) {
      const dx = DIR_X[k]
      const dy = DIR_Y[k]
      const reach = exitDistance(poly, n, cx, cy, dx, dy)
      const span = Math.max(Math.abs(dx), Math.abs(dy))
      let cost = sides[k] - (k === seat ? KEEP_BONUS : 0)
      let left = 0
      let top = 0
      let clear = false
      for (let step = 0; step < PUSH_STEPS && !clear; step++) {
        const out = reach + lead + step * PUSH_STEP_PX
        left = cx + dx * out + ((dx / span) * w) / 2 - w / 2
        top = cy + dy * out + ((dy / span) * h) / 2 - h / 2
        clear = !boxHitsPoly(left - ZONE_GAP_PX, top - ZONE_GAP_PX, left + w + ZONE_GAP_PX, top + h + ZONE_GAP_PX, poly, n)
        if (clear) cost += step * PUSH_STEP_PX * COST_PER_PUSH_PX
      }
      if (!clear) continue
      const inLeft = clamp(left, minLeft, maxLeft)
      const inTop = clamp(top, minTop, maxTop)
      const moved = Math.abs(inLeft - left) + Math.abs(inTop - top)
      if (moved > 0) {
        if (boxHitsPoly(inLeft - ZONE_GAP_PX, inTop - ZONE_GAP_PX, inLeft + w + ZONE_GAP_PX, inTop + h + ZONE_GAP_PX, poly, n)) continue
        cost += moved * COST_PER_CLAMP_PX
        left = inLeft
        top = inTop
      }
      let blocked = false
      for (let i = 0; i < panels.length + rank && !blocked; i++) {
        const isPanel = i < panels.length
        const p = isPanel ? panels[i] : placed[i - panels.length]
        if (!isPanel && (now - (p as Placed).at > STALE_MS || (p as Placed).free)) continue
        const gap = isPanel ? PANEL_GAP_PX : PILL_GAP_PX
        blocked = left < p.right + gap && left + w > p.left - gap && top < p.bottom + gap && top + h > p.top - gap
      }
      if (blocked) continue
      cost += shareOnOtherZones(left, top, w, h, rank, now) * COST_ON_OTHER_ZONE
      if (cost < bestCost) {
        bestCost = cost
        best = k
        bestLeft = left
        bestTop = top
      }
    }

    // Nowhere beside the zone is free: no pill is better than one lying on a panel or on its own zone.
    if (best < 0 || bestCost >= UNUSABLE) {
      setAway(root, true)
      own.at = -Infinity
      seat = -1
      return idle
    }
    setAway(root, false)

    const wantX = bestLeft + w / 2 - cx
    const wantY = bestTop + h / 2 - cy
    if (best !== seat) {
      // The first seat is taken at once; a later change is a short glide from where the pill is.
      glide = seat < 0 ? 1 : 0
      fromX = offX
      fromY = offY
      seat = best
    }
    if (glide < 1) glide = Math.min(glide + dt / MOVE_S, 1)
    const e = glide * glide * (3 - 2 * glide)
    offX = fromX + (wantX - fromX) * e
    offY = fromY + (wantY - fromY) * e
    const left = Math.round(cx + offX - w / 2)
    const top = Math.round(cy + offY - h / 2)
    // A store gauge that is faded out takes no room: the others may sit where it would be.
    own.at = root.dataset.show === '0' ? -Infinity : now
    own.left = left
    own.top = top
    own.right = left + w
    own.bottom = top + h

    // The line: from the nearest point of the pill's rounded outline to the zone's edge on the side of the seat.
    if (sink.lead) {
      const reach = exitDistance(poly, n, cx, cy, DIR_X[best], DIR_Y[best])
      const px = cx + DIR_X[best] * reach
      const py = cy + DIR_Y[best] * reach
      const r = h / 2
      const ax = clamp(px, left + r, left + w - r)
      const ay = top + r
      const dist = Math.hypot(px - ax, py - ay)
      const len = Math.max(Math.round(dist - r), 0)
      const sx = Math.round(ax + ((px - ax) / Math.max(dist, 1e-3)) * r) - left - 1
      const sy = Math.round(ay + ((py - ay) / Math.max(dist, 1e-3)) * r) - top - 1
      const deg = Math.round((Math.atan2(py - ay, px - ax) * 1800) / Math.PI) / 10
      const key = `${sx},${sy},${len},${deg}`
      if (key !== leadKey) {
        leadKey = key
        sink.lead.style.transform = `translate(${sx}px,${sy}px) rotate(${deg}deg)`
        sink.lead.style.width = `${len}px`
      }
    }
    return [left, top]
  }
  const release = (): void => {
    sizes?.disconnect()
    observed = null
    if (own === null) return
    own.at = -Infinity
    own.polyAt = -Infinity
    own.free = true
    own = null
    rank = -1
  }
  return { place, release }
}
