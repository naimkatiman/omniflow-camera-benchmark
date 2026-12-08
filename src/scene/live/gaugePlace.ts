/**
 * Where a marker sits on screen: beside the place it describes, never on it,
 * joined to its edge by a line. Each frame the place's outline is projected
 * to the screen and the marker takes the best free seat around it.
 *
 * Never, whatever it costs: the window edge, an interface panel, a sign or a
 * screen on the model, a staff tag, a dispatch route, its own zone, the zone
 * the selected stage is about, a marker that ranks before it.
 * Never by choice: a person. A seat with somebody under it is only taken by
 * the alert's own marker, and only when there is no other; any other marker
 * leaves the page until a seat is free.
 * As little as possible: floor that people use. A seat is tried further and
 * further out along its direction until nobody could ever be drawn under it
 * (outside the walls), because a marker that sits there never has to move.
 *
 * A marker keeps its seat. It moves when the seat is taken from it, or after
 * a few seconds when somebody has walked under it or a clearly better seat
 * has opened, and it moves by gliding, never by jumping.
 */
import { Vector3, type Camera, type Object3D } from 'three'
import type { Rect } from '../../sim/layout'
import { SAFE_MARGIN_PX, panelRects } from '../../ui/lib/layout'
import { MAX_POLY, boxHitsPoly, exitDistance, hullInto, insidePoly, nearestOnPoly, segmentHitsBox, weightTouching } from './gaugeGeom'
import { boxesTouching, exposure, routeNearLine, routeTouching, storeOf, type Obstacles } from './gaugeObstacles'
import type { MarkerBox } from './overlayAudit'
import type { CameraMotion } from './travel'

export interface GaugeSubject {
  /** Floor outline of what the marker describes, in the model's metres. Read every frame, so it may change. */
  rect: Rect
  /** Height of what stands on it and must not be covered. 0 for an open floor zone, whose outline is the floor inlay. */
  height: number
  /**
   * How unwelcome each seat is, as seen on screen: right, upper right, above,
   * upper left, left, lower left, below, lower right. 0 is the favourite.
   * In the same unit as the other costs: 80 is a marker lying wholly on another zone.
   */
  sides: readonly number[]
}

export interface GaugeSetting {
  /** What the marker is called in a report of the overlay check. */
  name?: string
  /** Length of the line between the marker and the edge of its place. */
  leadPx: () => number
  /** What the marker must stay off, for the store model it belongs to. */
  obstacles: () => Obstacles
  /** Lower places first: a marker gives way to every marker with a lower number. */
  priority: () => number
  motion: () => CameraMotion
  /** True for the place the selected stage is about: no other marker may lie on it. */
  guarded: () => boolean
  /** The other store model on the page, when two are shown side by side: a marker stays off its floor. */
  neighbour: () => Obstacles | null
  /** True for a marker that stays on the page even when every seat left has somebody under it. Never, when left out. */
  insists?: () => boolean
}

/** What the placer writes to: the marker's own element and the line to its place. */
export interface MarkerSink {
  root: HTMLDivElement | null
  lead: HTMLDivElement | null
}

/** Clear space kept between a marker and a panel, a prop, another marker, a tag, a route, a person, and its own zone. */
const PANEL_GAP_PX = 10
const PROP_GAP_PX = 5
const PILL_GAP_PX = 6
const TAG_GAP_PX = 6
const ROUTE_GAP_PX = 12
const ZONE_GAP_PX = 6
/** Room kept round a person when a seat is chosen, and how far somebody has to come in under a seat already taken before it counts as covered. */
const PERSON_GAP_PX = 6
const PERSON_IN_PX = -2
/** A marker that has not been placed for this long is off the page and no longer in anyone's way. */
const STALE_MS = 250
/** Share of the zone that must be on screen for its marker to show, and the larger share at which a hidden one comes back. */
const VISIBLE_SHARE = 0.35
const VISIBLE_AGAIN_SHARE = 0.45
/** A seat is tried further out, in steps, until the marker clears its zone. */
const PUSH_STEP_PX = 10
const PUSH_STEPS = 7
/** From there it is tried further out again, in larger steps, for as long as people could be drawn under it. */
const FAR_STEP_PX = 24
const FAR_STEPS = 12
const LEVELS = FAR_STEPS + 1
const COST_PER_PUSH_PX = 0.3
const COST_PER_CLAMP_PX = 1.5
const COST_ON_OTHER_ZONE = 80
/** Each seat is also tried slid along the zone's edge by these many steps, so a sign on the edge does not cost the whole side. */
const SLIDES = [0, 1, -1, 2, -2]
const SLIDE_STEP_PX = 46
const COST_PER_SLIDE = 5
/** A floor mark under the marker costs this much for each unit of its weight, up to a ceiling. */
const COST_PER_COVERED = 6
const COVERED_ENOUGH = 8
/** Floor that people use, showing behind the marker: per unit of use (traffic.ts), so a seat over the through-route costs twice this. */
const COST_PER_EXPOSURE = 70
/** The marker's line to its zone would cross a dispatch route: any seat whose line stays clear of it is better. */
const COST_LINE_ON_ROUTE = 90
const LINE_ROUTE_GAP_PX = 7
/** A person under the marker: more than every other cost together, so such a seat is only ever the last one left. */
const COST_COVERING = 500
const COST_PER_PERSON = 60
/** The seat a marker already has is this much better than it looks: it only moves for a clear gain. */
const KEEP_BONUS = 40
/** A marker that has taken a seat keeps it at least this long, unless the seat is taken from it. */
const DWELL_MS = 5000
/** After a cut (another view, a jump in the store clock) the page is still arriving: for this long a marker takes the best seat at once. */
const SETTLE_MS = 700
/** How often a marker whose seat could be better looks for another, and how often one with no seat tries again, in frames. */
const LOOK_EVERY = 40
const RETRY_EVERY = 12
/** A seat that costs less than this is good enough: nothing is searched while the marker has one. */
const GOOD_ENOUGH = 1
const UNUSABLE = 100000
/** Time a marker takes to glide to a new seat. */
const MOVE_S = 0.45
const SEATS = 8
const DIR_X = [1, Math.SQRT1_2, 0, -Math.SQRT1_2, -1, -Math.SQRT1_2, 0, Math.SQRT1_2]
const DIR_Y = [0, -Math.SQRT1_2, -1, -Math.SQRT1_2, 0, Math.SQRT1_2, 1, Math.SQRT1_2]
/** The dot at the zone's edge moves along the edge by these many pixels to get out from under a person. */
const DOT_SHIFTS = [0, 14, -14, 28, -28, 42, -42, 58, -58, 76, -76]
const DOT_HALF_PX = 5

export interface GaugePlacer {
  /** Position callback for the marker's Html wrapper. Returns the marker's top left corner. */
  place: (el: Object3D, camera: Camera, size: { width: number; height: number }) => number[]
  /** Call when the marker leaves the page: its place stops being an obstacle and its slot is reused. */
  release: () => void
  /** Call after a cut: what the marker sat beside a moment ago is no reason to stay there. */
  reset: () => void
}

interface Placed {
  name: string
  left: number; top: number; right: number; bottom: number
  /** When the marker was last drawn at that place. */
  at: number
  /** Screen outline of the zone, as x, y pairs, and when it was last projected. */
  poly: Float32Array
  polyN: number
  polyAt: number
  /** Lower places first. */
  priority: number
  /** The selected stage is about this zone: other markers stay off it. */
  guarded: boolean
  /** The store model the marker belongs to. */
  obstacles: Obstacles | null
  free: boolean
}

/** Where every marker last landed and what every zone covers. A marker gives way to those in earlier slots, so two never swap places. */
const placed: Placed[] = []

function claim(name: string): number {
  const spare = placed.findIndex((p) => p.free)
  if (spare >= 0) {
    placed[spare].free = false
    placed[spare].name = name
    return spare
  }
  return placed.push({
    name, left: 0, top: 0, right: 0, bottom: 0, at: -Infinity, poly: new Float32Array(MAX_POLY * 2), polyN: 0, polyAt: -Infinity,
    priority: 1, guarded: false, obstacles: null, free: false,
  }) - 1
}

/** Every marker of one store model that is on the page right now, appended to `out` for the overlay check. */
export function markerBoxes(obstacles: Obstacles, now: number, out: MarkerBox[]): void {
  for (const p of placed) {
    if (p.free || p.obstacles !== obstacles || now - p.at > STALE_MS) continue
    out.push({ name: p.name, left: p.left, top: p.top, right: p.right, bottom: p.bottom, tag: -1 })
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return hi < lo ? lo : Math.min(Math.max(v, lo), hi)
}

const projected = new Vector3()
const pts = new Float32Array(MAX_POLY * 2)
const near = new Float32Array(4)

/** Share of a box (sampled at nine points) that lies on any zone other than the marker's own. */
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

/** What one seat would cost, where the marker would be in it, and whether somebody would be under it. */
const trial = { cost: 0, left: 0, top: 0, covered: 0, open: 0, clamped: false }

/** Places one marker beside its subject. */
export function createGaugePlacer(sink: MarkerSink, subject: GaugeSubject, setting: GaugeSetting): GaugePlacer {
  let w = 0
  let h = 0
  /**
   * The marker's size is read when the browser reports a change of it (a number gains a digit, the compact look comes
   * on, the marker is hidden behind its card), never on a timer: a stale width lets two markers overlap.
   */
  let observed: HTMLDivElement | null = null
  const measure = (): void => {
    w = observed ? observed.offsetWidth : 0
    h = observed ? observed.offsetHeight : 0
  }
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
  let away = false
  /** Off the page because its zone is mostly off screen, which takes a larger share to undo than to cause. */
  let outOfView = false
  /** The seat taken (direction, slide and how far out, as one number), or -1 before the first placement, and when it was taken. */
  let seat = -1
  let seatAt = 0
  let settleUntil = 0
  let look = 0
  /** Fading out for a camera glide, at the place it last had. */
  let fading = false
  /** Marker centre relative to the middle of the zone on screen: now, and where it glides from after a change of seat. */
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
  const dbg = (why: string): void => { const w = window as unknown as { __place?: Record<string, Record<string, number>> }; const all = (w.__place ??= {}); const mine = (all[setting.name ?? 'pin'] ??= {}); mine[why] = (mine[why] ?? 0) + 1 } // DEBUG-PLACE
  const corners = height > 0 ? 8 : 4

  const setAway = (root: HTMLDivElement, next: boolean): void => {
    if (next === away) return
    away = next
    root.dataset.away = next ? '1' : '0'
  }

  /**
   * How far out along direction k, from a start slid by `slide` steps, the marker first clears its own zone.
   * Returns -1 when it never does, or when the slid start is off the zone.
   */
  const firstClear = (k: number, slide: number, poly: Float32Array, n: number, cx: number, cy: number, lead: number): number => {
    const dx = DIR_X[k]
    const dy = DIR_Y[k]
    const sx = cx - dy * slide * SLIDE_STEP_PX
    const sy = cy + dx * slide * SLIDE_STEP_PX
    if (slide !== 0 && !insidePoly(sx, sy, poly, n)) return -1
    const reach = exitDistance(poly, n, sx, sy, dx, dy)
    const span = Math.max(Math.abs(dx), Math.abs(dy))
    for (let step = 0; step < PUSH_STEPS; step++) {
      const out = reach + lead + step * PUSH_STEP_PX
      const left = sx + dx * out + ((dx / span) * w) / 2 - w / 2
      const top = sy + dy * out + ((dy / span) * h) / 2 - h / 2
      if (!boxHitsPoly(left - ZONE_GAP_PX, top - ZONE_GAP_PX, left + w + ZONE_GAP_PX, top + h + ZONE_GAP_PX, poly, n)) return out
    }
    return -1
  }

  /**
   * Tries one seat: direction k, slid along the edge by `slide` steps, `out` pixels from the slid start. Fills
   * `trial` and returns true when the marker may be there at all.
   */
  const tryAt = (
    k: number, slide: number, out: number, pushed: number, poly: Float32Array, n: number, cx: number, cy: number,
    size: { width: number; height: number }, obstacles: Obstacles, now: number,
  ): boolean => {
    const dx = DIR_X[k]
    const dy = DIR_Y[k]
    const span = Math.max(Math.abs(dx), Math.abs(dy))
    let left = cx - dy * slide * SLIDE_STEP_PX + dx * out + ((dx / span) * w) / 2 - w / 2
    let top = cy + dx * slide * SLIDE_STEP_PX + dy * out + ((dy / span) * h) / 2 - h / 2
    let cost = sides[k] + Math.abs(slide) * COST_PER_SLIDE + pushed * COST_PER_PUSH_PX
    const inLeft = clamp(left, SAFE_MARGIN_PX, size.width - SAFE_MARGIN_PX - w)
    const inTop = clamp(top, SAFE_MARGIN_PX, size.height - SAFE_MARGIN_PX - h)
    const moved = Math.abs(inLeft - left) + Math.abs(inTop - top)
    trial.clamped = moved > 0
    if (moved > 0) {
      if (boxHitsPoly(inLeft - ZONE_GAP_PX, inTop - ZONE_GAP_PX, inLeft + w + ZONE_GAP_PX, inTop + h + ZONE_GAP_PX, poly, n)) { dbg('clampzone'); return false }
      cost += moved * COST_PER_CLAMP_PX
      left = inLeft
      top = inTop
    }
    const right = left + w
    const bottom = top + h
    const panels = panelRects()
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i]
      if (left < p.right + PANEL_GAP_PX && right > p.left - PANEL_GAP_PX && top < p.bottom + PANEL_GAP_PX && bottom > p.top - PANEL_GAP_PX) { dbg('panel'); return false }
    }
    const mine = placed[rank]
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i]
      if (i === rank || p.free) continue
      if (p.guarded && now - p.polyAt <= STALE_MS && boxHitsPoly(left - ZONE_GAP_PX, top - ZONE_GAP_PX, right + ZONE_GAP_PX, bottom + ZONE_GAP_PX, p.poly, p.polyN)) { dbg('guard'); return false }
      if (now - p.at > STALE_MS) continue
      // Gives way to markers that rank before it; among equals, to those in earlier slots, so two never swap places.
      if (p.priority > mine.priority || (p.priority === mine.priority && i > rank)) continue
      if (left < p.right + PILL_GAP_PX && right > p.left - PILL_GAP_PX && top < p.bottom + PILL_GAP_PX && bottom > p.top - PILL_GAP_PX) { dbg('pill'); return false }
    }
    const other = setting.neighbour()
    if (other !== null && now - other.floorAt <= STALE_MS && boxHitsPoly(left, top, right, bottom, other.floor, other.floorN)) { dbg('neighbour'); return false }
    // The staff tag wins over every marker, and a route is never drawn under one.
    const store = storeOf(obstacles)
    if (store !== null) {
      if (boxesTouching(store.tags, store.tagN, left, top, right, bottom, TAG_GAP_PX) > 0) { dbg('tag'); return false }
      if (routeTouching(store, left, top, right, bottom, ROUTE_GAP_PX)) { dbg('route'); return false }
    }
    // Signs and screens: neither the marker nor its line may lie on one.
    nearestOnPoly(poly, n, left + w / 2, top + h / 2, near)
    for (let i = 0; i < obstacles.propN; i++) {
      const o = i * 4
      const pl = obstacles.props[o] - PROP_GAP_PX, pt = obstacles.props[o + 1] - PROP_GAP_PX
      const pr = obstacles.props[o + 2] + PROP_GAP_PX, pb = obstacles.props[o + 3] + PROP_GAP_PX
      if (left < pr && right > pl && top < pb && bottom > pt) { dbg('prop'); return false }
      if (segmentHitsBox(left + w / 2, top + h / 2, near[0], near[1], pl, pt, pr, pb)) { dbg('propline'); return false }
    }
    // A seat it already has is given up only once somebody is properly under it, not at the first pixel.
    const id = seatId(k, slide, pushed)
    const covered = store === null ? 0 : boxesTouching(store.people, store.peopleN, left, top, right, bottom, id === seat ? PERSON_IN_PX : PERSON_GAP_PX)
    if (covered > 0) cost += COST_COVERING + covered * COST_PER_PERSON
    const open = store === null ? 0 : exposure(store, left, top, right, bottom)
    cost += open * COST_PER_EXPOSURE
    if (store !== null && routeNearLine(store, left + w / 2, top + h / 2, near[0], near[1], LINE_ROUTE_GAP_PX)) cost += COST_LINE_ON_ROUTE
    cost += shareOnOtherZones(left, top, w, h, rank, now) * COST_ON_OTHER_ZONE
    cost += weightTouching(obstacles.soft, obstacles.softN, left, top, right, bottom, COVERED_ENOUGH) * COST_PER_COVERED
    trial.cost = cost
    trial.left = left
    trial.top = top
    trial.covered = covered
    trial.open = open
    return true
  }

  /** One number for a seat: its direction, its slide and how many far steps out it is. */
  const seatId = (k: number, slide: number, pushed: number): number =>
    (k * SLIDES.length + SLIDES.indexOf(slide)) * LEVELS + Math.round(pushed / FAR_STEP_PX)

  const place: GaugePlacer['place'] = (el, camera, size) => {
    if (own === null) {
      rank = claim(setting.name ?? 'pin')
      own = placed[rank]
    }
    const obstacles = setting.obstacles()
    own.priority = setting.priority()
    own.guarded = setting.guarded()
    own.obstacles = obstacles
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
      // A marker that was on the page fades where it stood instead of riding the glide.
      fading = w > 0 && (seat >= 0 || fading)
      own.at = -Infinity
      seat = -1
      return fading ? [own.left, own.top] : idle
    }
    fading = false

    // A zone that is mostly off screen is another part of the store: its marker leaves instead of crowding the edge.
    const seenW = Math.max(Math.min(maxX, size.width) - Math.max(minX, 0), 0)
    const seenH = Math.max(Math.min(maxY, size.height) - Math.max(minY, 0), 0)
    const share = (seenW * seenH) / Math.max((maxX - minX) * (maxY - minY), 1)
    dbg('share' + Math.round(share * 10)) // DEBUG-PLACE
    outOfView = behind || n < 3 || share < (outOfView ? VISIBLE_AGAIN_SHARE : VISIBLE_SHARE)
    if (outOfView) {
      setAway(root, true)
      own.at = -Infinity
      seat = -1
      return idle
    }

    const lead = setting.leadPx()
    let best = -1
    let bestCost = Infinity
    let bestLeft = 0
    let bestTop = 0
    let bestCovered = 0
    // The seat it has, where the zone is now.
    let kept = false
    let keptCost = Infinity
    let keptLeft = 0
    let keptTop = 0
    let keptCovered = 0
    if (seat >= 0) {
      const level = seat % LEVELS
      const ray = (seat - level) / LEVELS
      const k = (ray / SLIDES.length) | 0
      const slide = SLIDES[ray % SLIDES.length]
      const base = firstClear(k, slide, poly, n, cx, cy, lead)
      kept = base >= 0 && tryAt(k, slide, base + level * FAR_STEP_PX, level * FAR_STEP_PX, poly, n, cx, cy, size, obstacles, now)
      if (kept) {
        keptCost = trial.cost
        keptLeft = trial.left
        keptTop = trial.top
        keptCovered = trial.covered
        best = seat
        bestCost = trial.cost - KEEP_BONUS
        bestLeft = trial.left
        bestTop = trial.top
        bestCovered = trial.covered
      }
    }
    const settling = now < settleUntil
    look++
    // When to look round: with no seat (at once, then now and then while none can be found), while the page settles, and
    // otherwise only once the seat has been kept a while, at once if somebody is under it and now and then if
    // the seat could be better.
    const rested = motion === 'rest' && now - seatAt > DWELL_MS
    const search = !kept
      ? seat >= 0 || settling || !away || look % RETRY_EVERY === 0
      : settling || (rested && (bestCovered > 0 || (keptCost > GOOD_ENOUGH && look % LOOK_EVERY === 0)))
    if (search) {
      for (let k = 0; k < SEATS; k++) {
        for (let s = 0; s < SLIDES.length; s++) {
          const base = firstClear(k, SLIDES[s], poly, n, cx, cy, lead)
          if (base < 0) continue
          for (let level = 0; level < LEVELS; level++) {
            const id = (k * SLIDES.length + s) * LEVELS + level
            if (id === seat) continue
            if (!tryAt(k, SLIDES[s], base + level * FAR_STEP_PX, level * FAR_STEP_PX, poly, n, cx, cy, size, obstacles, now)) {
              if (trial.clamped) break
              continue
            }
            if (trial.cost < bestCost) {
              bestCost = trial.cost
              best = id
              bestLeft = trial.left
              bestTop = trial.top
              bestCovered = trial.covered
            }
            // Further out only costs more once nobody can be under the marker, or once the window edge holds it.
            if ((trial.open === 0 && trial.covered === 0) || trial.clamped) break
          }
        }
      }
    }

    // Every other seat has somebody under it too: a marker does not trade one such seat for another, it stays.
    const insists = setting.insists?.() ?? false
    if (kept && best !== seat && bestCovered > 0 && !insists) {
      best = seat
      bestLeft = keptLeft
      bestTop = keptTop
      bestCovered = keptCovered
    }
    // Nowhere beside the zone is free: no marker is better than one lying on a panel, a sign, a person or its own zone.
    dbg(best < 0 ? 'END-none' : bestCovered > 0 ? 'END-covered' : 'END-ok') // DEBUG-PLACE
    if (best < 0 || bestCost >= UNUSABLE || (best !== seat && bestCovered > 0 && !insists)) {
      setAway(root, true)
      own.at = -Infinity
      seat = -1
      return idle
    }
    setAway(root, false)

    const wantX = bestLeft + w / 2 - cx
    const wantY = bestTop + h / 2 - cy
    if (best !== seat) {
      ((window as unknown as { __seats?: string[] }).__seats ??= []).push(`${setting.name} ${seat}->${best} cost ${bestCost.toFixed(0)} kept ${kept ? keptCost.toFixed(0) : 'lost'} keptCovered ${keptCovered} covered ${bestCovered} at ${Math.round(bestLeft)},${Math.round(bestTop)} t ${(now / 1000).toFixed(1)}`) // DEBUG-PLACE
      // The first seat is taken at once; a later change is a glide from where the marker is.
      glide = seat < 0 || settling ? 1 : 0
      fromX = offX
      fromY = offY
      seat = best
      seatAt = now
    }
    if (glide < 1) glide = Math.min(glide + dt / MOVE_S, 1)
    const e = glide * glide * glide * (glide * (glide * 6 - 15) + 10)
    offX = fromX + (wantX - fromX) * e
    offY = fromY + (wantY - fromY) * e
    const left = Math.round(cx + offX - w / 2)
    const top = Math.round(cy + offY - h / 2)
    own.at = now
    own.left = left
    own.top = top
    own.right = left + w
    own.bottom = top + h

    // The line: from the marker's rounded outline to the nearest point of the zone's edge, moved along the edge when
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
      const people = storeOf(obstacles)
      // The shift in use is tried first, so the dot stays put while its place is free of people and of a dispatch
      // route; with no free place it goes back to the nearest point.
      for (let i = -1; i < DOT_SHIFTS.length; i++) {
        if (i >= 0 && DOT_SHIFTS[i] === dotShift) continue
        const shift = i < 0 ? dotShift : DOT_SHIFTS[i]
        const t = clamp(near[3] + shift / len, 0.04, 0.96)
        const qx = poly[edge * 2] + ex * t
        const qy = poly[edge * 2 + 1] + ey * t
        if (people !== null && boxesTouching(people.people, people.peopleN, qx - DOT_HALF_PX, qy - DOT_HALF_PX, qx + DOT_HALF_PX, qy + DOT_HALF_PX, 0) > 0) continue
        if (people !== null && routeTouching(people, qx - DOT_HALF_PX, qy - DOT_HALF_PX, qx + DOT_HALF_PX, qy + DOT_HALF_PX, 3)) continue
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
