/**
 * Where a gauge pill sits on screen: beside the zone it describes, never on
 * it, joined to the zone's edge by a short line. Each frame the zone's
 * outline is projected to the screen; the pill takes the best free seat
 * around it (clear of the window edge, the interface panels, the signs and
 * screens on the model, the other pills and, as far as possible, people, the
 * other zones and the floor marks) and keeps that seat until another is
 * clearly better, so it does not hop about.
 */
import { Vector3, type Camera, type Object3D } from 'three'
import type { Rect } from '../../sim/layout'
import { SAFE_MARGIN_PX, panelRects } from '../../ui/lib/layout'
import { MAX_POLY, boxHitsPoly, exitDistance, hullInto, insidePoly, nearestOnPoly, segmentHitsBox, weightTouching } from './gaugeGeom'
import type { Obstacles } from './gaugeObstacles'
import type { GaugeSink } from './gaugeParts'
import type { CameraMotion } from './travel'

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

export interface GaugeSetting {
  /** Length of the line between the pill and the zone's edge. */
  leadPx: () => number
  /** What the pill must stay off, for the store model it belongs to. */
  obstacles: () => Obstacles
  /** Lower places first: a pill gives way to every pill with a lower number. */
  priority: () => number
  motion: () => CameraMotion
  /** True for the place the selected stage is about: no other pill may lie on it. */
  guarded: () => boolean
  /** The other store model on the page, when two are shown side by side: a pill stays off its floor. */
  neighbour: () => Obstacles | null
}

/** Clear space kept between a pill and a panel, a prop, another pill, and its own zone. */
const PANEL_GAP_PX = 10
const PROP_GAP_PX = 5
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
/** Each seat is also tried slid along the zone's edge by these many steps, so a sign on the edge does not cost the whole side. */
const SLIDES = [0, 1, -1, 2, -2]
const SLIDE_STEP_PX = 46
const COST_PER_SLIDE = 5
/** A person under the pill, or a floor mark, costs this much for each unit of its weight, up to a ceiling. */
const COST_PER_COVERED = 6
const COVERED_ENOUGH = 8
/** The seat a pill already has is this much better than it looks: it only moves for a clear gain. */
const KEEP_BONUS = 18
/** A pill that has just taken a seat keeps it this long, whatever walks past, as long as the seat stays usable. */
const DWELL_MS = 1500
/** After a cut (another view, a jump in the store clock) the page is still arriving: for this long a pill takes the best seat at once. */
const SETTLE_MS = 700
const LOOK_EVERY = 4
const UNUSABLE = 1000
/** Time a pill takes to glide to a new seat. */
const MOVE_S = 0.3
const SEATS = 8
const DIR_X = [1, Math.SQRT1_2, 0, -Math.SQRT1_2, -1, -Math.SQRT1_2, 0, Math.SQRT1_2]
const DIR_Y = [0, -Math.SQRT1_2, -1, -Math.SQRT1_2, 0, Math.SQRT1_2, 1, Math.SQRT1_2]
/** The dot at the zone's edge moves along the edge by these many pixels to get out from under a person. */
const DOT_SHIFTS = [0, 14, -14, 28, -28, 42, -42, 58, -58, 76, -76]
const DOT_HALF_PX = 5

export interface GaugePlacer {
  /** Position callback for the gauge's Html wrapper. Returns the pill's top left corner. */
  place: (el: Object3D, camera: Camera, size: { width: number; height: number }) => number[]
  /** Call when the gauge leaves the page: its place stops being an obstacle and its slot is reused. */
  release: () => void
  /** Call after a cut: what the pill sat beside a moment ago is no reason to stay there. */
  reset: () => void
}

interface Placed {
  left: number; top: number; right: number; bottom: number
  /** When the pill was last drawn at that place. */
  at: number
  /** Screen outline of the zone, as x, y pairs, and when it was last projected. */
  poly: Float32Array
  polyN: number
  polyAt: number
  /** Lower places first. */
  priority: number
  /** The selected stage is about this zone: other pills stay off it. */
  guarded: boolean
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
    left: 0, top: 0, right: 0, bottom: 0, at: -Infinity, poly: new Float32Array(MAX_POLY * 2), polyN: 0, polyAt: -Infinity, priority: 1, guarded: false, free: false,
  }) - 1
}

function clamp(v: number, lo: number, hi: number): number {
  return hi < lo ? lo : Math.min(Math.max(v, lo), hi)
}

const projected = new Vector3()
const pts = new Float32Array(MAX_POLY * 2)
const near = new Float32Array(4)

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

/** What one seat would cost, and where the pill would be in it. */
const trial = { cost: 0, left: 0, top: 0 }

/** Places one gauge beside its subject. */
export function createGaugePlacer(sink: GaugeSink, subject: GaugeSubject, setting: GaugeSetting): GaugePlacer {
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
  /** The seat taken (direction times slides, plus slide), or -1 before the first placement, and when it was taken. */
  let seat = -1
  let seatAt = 0
  let settleUntil = 0
  let look = 0
  /** Fading out for a camera glide, at the place it last had. */
  let fading = false
  /** Pill centre relative to the middle of the zone on screen: now, and where it glides from after a change of seat. */
  let offX = 0
  let offY = 0
  let fromX = 0
  let fromY = 0
  let glide = 1
  let lastMs = 0
  let leadKey = ''
  /** Which of DOT_SHIFTS the dot at the zone's edge is using. */
  let dotShift = 0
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

  /**
   * Tries one seat: direction k, slid along the edge by `slide` steps. Fills `trial` and returns true when the
   * pill fits there without touching its own zone, a panel, a prop or a pill that places before it.
   */
  const tryAt = (
    k: number, slide: number, poly: Float32Array, n: number, cx: number, cy: number, lead: number,
    size: { width: number; height: number }, obstacles: Obstacles, now: number,
  ): boolean => {
    const dx = DIR_X[k]
    const dy = DIR_Y[k]
    // Slid seats start from a point moved across the direction of the seat; it has to be on the zone still.
    const sx = cx - dy * slide * SLIDE_STEP_PX
    const sy = cy + dx * slide * SLIDE_STEP_PX
    if (slide !== 0 && !insidePoly(sx, sy, poly, n)) return false
    const reach = exitDistance(poly, n, sx, sy, dx, dy)
    const span = Math.max(Math.abs(dx), Math.abs(dy))
    let cost = sides[k] + Math.abs(slide) * COST_PER_SLIDE
    let left = 0
    let top = 0
    let clear = false
    for (let step = 0; step < PUSH_STEPS && !clear; step++) {
      const out = reach + lead + step * PUSH_STEP_PX
      left = sx + dx * out + ((dx / span) * w) / 2 - w / 2
      top = sy + dy * out + ((dy / span) * h) / 2 - h / 2
      clear = !boxHitsPoly(left - ZONE_GAP_PX, top - ZONE_GAP_PX, left + w + ZONE_GAP_PX, top + h + ZONE_GAP_PX, poly, n)
      if (clear) cost += step * PUSH_STEP_PX * COST_PER_PUSH_PX
    }
    if (!clear) return false
    const inLeft = clamp(left, SAFE_MARGIN_PX, size.width - SAFE_MARGIN_PX - w)
    const inTop = clamp(top, SAFE_MARGIN_PX, size.height - SAFE_MARGIN_PX - h)
    const moved = Math.abs(inLeft - left) + Math.abs(inTop - top)
    if (moved > 0) {
      if (boxHitsPoly(inLeft - ZONE_GAP_PX, inTop - ZONE_GAP_PX, inLeft + w + ZONE_GAP_PX, inTop + h + ZONE_GAP_PX, poly, n)) return false
      cost += moved * COST_PER_CLAMP_PX
      left = inLeft
      top = inTop
    }
    const right = left + w
    const bottom = top + h
    const panels = panelRects()
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i]
      if (left < p.right + PANEL_GAP_PX && right > p.left - PANEL_GAP_PX && top < p.bottom + PANEL_GAP_PX && bottom > p.top - PANEL_GAP_PX) return false
    }
    const mine = placed[rank]
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i]
      if (i === rank || p.free) continue
      if (p.guarded && now - p.polyAt <= STALE_MS && boxHitsPoly(left - ZONE_GAP_PX, top - ZONE_GAP_PX, right + ZONE_GAP_PX, bottom + ZONE_GAP_PX, p.poly, p.polyN)) return false
      if (now - p.at > STALE_MS) continue
      // Gives way to pills that rank before it; among equals, to those in earlier slots, so two never swap places.
      if (p.priority > mine.priority || (p.priority === mine.priority && i > rank)) continue
      if (left < p.right + PILL_GAP_PX && right > p.left - PILL_GAP_PX && top < p.bottom + PILL_GAP_PX && bottom > p.top - PILL_GAP_PX) return false
    }
    const other = setting.neighbour()
    if (other !== null && now - other.floorAt <= STALE_MS && boxHitsPoly(left, top, right, bottom, other.floor, other.floorN)) return false
    // Signs and screens: neither the pill nor its line may lie on one.
    nearestOnPoly(poly, n, left + w / 2, top + h / 2, near)
    for (let i = 0; i < obstacles.propN; i++) {
      const o = i * 4
      const pl = obstacles.props[o] - PROP_GAP_PX, pt = obstacles.props[o + 1] - PROP_GAP_PX
      const pr = obstacles.props[o + 2] + PROP_GAP_PX, pb = obstacles.props[o + 3] + PROP_GAP_PX
      if (left < pr && right > pl && top < pb && bottom > pt) return false
      if (segmentHitsBox(left + w / 2, top + h / 2, near[0], near[1], pl, pt, pr, pb)) return false
    }
    cost += shareOnOtherZones(left, top, w, h, rank, now) * COST_ON_OTHER_ZONE
    cost += weightTouching(obstacles.soft, obstacles.softN, left, top, right, bottom, COVERED_ENOUGH) * COST_PER_COVERED
    trial.cost = cost
    trial.left = left
    trial.top = top
    return true
  }

  const place: GaugePlacer['place'] = (el, camera, size) => {
    if (own === null) {
      rank = claim()
      own = placed[rank]
    }
    own.priority = setting.priority()
    own.guarded = setting.guarded()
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
    const n = hullInto(pts, corners, own.poly)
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
    const motion = setting.motion()
    // Not laid out (hidden while its detail card is open), or faded out while the camera travels: nothing to place,
    // and the next seat is chosen afresh.
    if (w === 0 || motion === 'travel') {
      // A pill that was on the page fades where it stood instead of riding the glide.
      fading = w > 0 && (seat >= 0 || fading)
      own.at = -Infinity
      seat = -1
      return fading ? [own.left, own.top] : idle
    }
    fading = false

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

    const lead = setting.leadPx()
    const obstacles = setting.obstacles()
    let best = -1
    let bestCost = Infinity
    let bestLeft = 0
    let bestTop = 0
    // The seat it has is kept while it is usable and new, and for as long as the user is moving the camera.
    const kept = seat >= 0 && tryAt((seat / SLIDES.length) | 0, SLIDES[seat % SLIDES.length], poly, n, cx, cy, lead, size, obstacles, now)
    if (kept) {
      best = seat
      bestCost = trial.cost - KEEP_BONUS
      bestLeft = trial.left
      bestTop = trial.top
    }
    const settling = now < settleUntil
    // A pill with a usable seat looks for a better one only every few frames: nothing on the floor moves that fast.
    look = (look + 1) % LOOK_EVERY
    if (!kept || settling || (motion === 'rest' && now - seatAt > DWELL_MS && look === 0)) {
      for (let k = 0; k < SEATS; k++) {
        for (let s = 0; s < SLIDES.length; s++) {
          const id = k * SLIDES.length + s
          if (id === seat || !tryAt(k, SLIDES[s], poly, n, cx, cy, lead, size, obstacles, now)) continue
          if (trial.cost < bestCost) {
            bestCost = trial.cost
            best = id
            bestLeft = trial.left
            bestTop = trial.top
          }
        }
      }
    }

    // Nowhere beside the zone is free: no pill is better than one lying on a panel, a sign or its own zone.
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
      glide = seat < 0 || settling ? 1 : 0
      fromX = offX
      fromY = offY
      seat = best
      seatAt = now
    }
    if (glide < 1) glide = Math.min(glide + dt / MOVE_S, 1)
    const e = glide * glide * (3 - 2 * glide)
    offX = fromX + (wantX - fromX) * e
    offY = fromY + (wantY - fromY) * e
    const left = Math.round(cx + offX - w / 2)
    const top = Math.round(cy + offY - h / 2)
    own.at = now
    own.left = left
    own.top = top
    own.right = left + w
    own.bottom = top + h

    // The line: from the pill's rounded outline to the nearest point of the zone's edge, moved along the edge when
    // a person stands on that point, so the dot never reads as marking somebody.
    if (sink.lead) {
      nearestOnPoly(poly, n, left + w / 2, top + h / 2, near)
      const edge = near[2]
      const next = (edge + 1) % n
      const ex = poly[next * 2] - poly[edge * 2]
      const ey = poly[next * 2 + 1] - poly[edge * 2 + 1]
      const len = Math.max(Math.hypot(ex, ey), 1)
      let px = near[0]
      let py = near[1]
      // The shift in use is tried first, so the dot stays put while its place is free; with no free place it
      // goes back to the nearest point.
      for (let i = -1; i < DOT_SHIFTS.length; i++) {
        if (i >= 0 && DOT_SHIFTS[i] === dotShift) continue
        const shift = i < 0 ? dotShift : DOT_SHIFTS[i]
        const t = clamp(near[3] + shift / len, 0.04, 0.96)
        const qx = poly[edge * 2] + ex * t
        const qy = poly[edge * 2 + 1] + ey * t
        if (weightTouching(obstacles.soft, obstacles.softN, qx - DOT_HALF_PX, qy - DOT_HALF_PX, qx + DOT_HALF_PX, qy + DOT_HALF_PX, 1) > 0) continue
        px = qx
        py = qy
        dotShift = shift
        break
      }
      const r = h / 2
      const ax = clamp(px, left + r, left + w - r)
      const ay = top + r
      const dist = Math.hypot(px - ax, py - ay)
      const length = Math.max(Math.round(dist - r), 0)
      const lx = Math.round(ax + ((px - ax) / Math.max(dist, 1e-3)) * r) - left - 1
      const ly = Math.round(ay + ((py - ay) / Math.max(dist, 1e-3)) * r) - top - 1
      const deg = Math.round((Math.atan2(py - ay, px - ax) * 1800) / Math.PI) / 10
      const key = `${lx},${ly},${length},${deg}`
      if (key !== leadKey) {
        leadKey = key
        sink.lead.style.transform = `translate(${lx}px,${ly}px) rotate(${deg}deg)`
        sink.lead.style.width = `${length}px`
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
  const reset = (): void => {
    seat = -1
    settleUntil = performance.now() + SETTLE_MS
  }
  return { place, release, reset }
}
