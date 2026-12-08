/**
 * What a marker on the model must not cover, as boxes and points on screen.
 * Signs and screens, people, staff tags and the dispatch route are what the
 * interface talks about: a marker never lies on one. The floor marks that
 * carry meaning (the chevrons to zone B, the stretch of walkway the queue
 * stands in) are soft: a seat that covers fewer of them wins. Projected once
 * a frame per store model and read by every marker of that model.
 *
 * Also here: which floor lies under a box on screen, so a marker can prefer a
 * seat over ground nobody uses (traffic.ts) to one somebody will walk into.
 */
import { Matrix4, type Camera } from 'three'
import { CHECKOUT_SCREEN, FITTING_DISPLAY, QUEUE_PATH_LINE, SALE_SIGN, STORE, WALKWAY } from '../../sim/layout'
import type { Snapshot } from '../../sim/types'
import type { Arm } from '../../state/store'
import { BANNER, PRIVACY_BOARD } from '../build/fixtures'
import { MAX_SHOPPERS } from './crowd'
import { MAX_POLY, hullInto } from './gaugeGeom'
import { GUIDE_PATH, PROP } from './shared'
import { MAX_STAFF, type StaffPose } from './staffPose'
import { trafficAt } from './traffic'

/** Footprint and height of each prop, in the model's metres: x0, x1, z0, z1, y0, y1. A little larger than the object. */
const PROP_BOXES: readonly (readonly number[])[] = [
  // Customer sign in zone A: its card hangs from the post top to about 2.6 m and is turned a little.
  [SALE_SIGN[0] - 0.68, SALE_SIGN[0] + 0.68, SALE_SIGN[1] - 0.36, SALE_SIGN[1] + 0.36, 0, 2.64],
  // The screen that calls the open counters.
  [CHECKOUT_SCREEN[0] - 0.48, CHECKOUT_SCREEN[0] + 0.48, CHECKOUT_SCREEN[1] - 0.16, CHECKOUT_SCREEN[1] + 0.16, 0, PROP.standTopY + 0.64],
  // The free-rooms display at the fitting lane, turned 45 degrees.
  [FITTING_DISPLAY[0] - 0.34, FITTING_DISPLAY[0] + 0.34, FITTING_DISPLAY[1] - 0.34, FITTING_DISPLAY[1] + 0.34, 0, PROP.standTopY + 0.78],
  [PRIVACY_BOARD.x - 0.66, PRIVACY_BOARD.x + 0.66, PRIVACY_BOARD.z - 0.3, PRIVACY_BOARD.z + 0.3, 0, PRIVACY_BOARD.centreY + PRIVACY_BOARD.height / 2 + 0.02],
  [
    BANNER.x - BANNER.width / 2 - 0.1, BANNER.x + BANNER.width / 2 + 0.1, BANNER.z - 0.1, BANNER.z + 0.1,
    BANNER.centreY - BANNER.height / 2 - 0.05, BANNER.centreY + BANNER.height / 2 + 0.1,
  ],
]

export const PERSON_HEIGHT_M = 1.78
/** A standing person is about this wide for every unit of height on screen. */
const PERSON_ASPECT = 0.34
const WEIGHT_MARK = 1.5
const MARK_STEP_M = 0.8
const MARK_HALF_PX = 9
const MAX_SOFT = 96
const MAX_PEOPLE = MAX_SHOPPERS + MAX_STAFF
/** A dispatch route is sampled this often, so no marker fits between two of its points. */
const ROUTE_STEP_M = 0.4
const MAX_ROUTE = 480
/** One role tag per member of staff, and one length per route. */
const MAX_TAGS = MAX_STAFF * 2
/** The floor under a box is sampled on this grid. */
const EXPOSE_COLS = 4
const EXPOSE_ROWS = 5
/** A figure's box is an estimate: a little more room is assumed around the people who could stand under a marker. */
const EXPOSE_REACH = 1.15
const PERSON_PX_FALLBACK = 60

/** What any marker placer needs: the hard boxes, the soft floor marks and the floor's own outline. */
export interface Obstacles {
  /** left, top, right, bottom for each prop that is in front of the camera. */
  props: Float32Array
  propN: number
  /** Floor marks: left, top, right, bottom, weight. */
  soft: Float32Array
  softN: number
  /** Outline of this store's floor on screen, as x, y pairs, and when it was last projected (performance.now). */
  floor: Float32Array
  floorN: number
  floorAt: number
}

/** The same for a store model with people in it: who stands where, the staff tags, the dispatch route, and the floor behind a box. */
export interface StoreObstacles extends Obstacles {
  /** left, top, right, bottom of every shopper and member of staff, where they are drawn. */
  people: Float32Array
  peopleN: number
  /** Points along every dispatch route that is drawn: x, y. */
  route: Float32Array
  routeN: number
  /** left, top, right, bottom of every staff tag and route length on screen. Written by the dispatch layer. */
  tags: Float32Array
  tagN: number
  /** Which of the tags is the length written on the route, when one is drawn: it is a marker too, and is checked like one. */
  lengthTag?: number
  /** The model's metres to clip space, column by column. */
  clip: Float64Array
  /** Screen pixels (x, y, 1) to the floor (x, z, w), row by row. Only valid while floorOk. */
  toFloor: Float64Array
  floorOk: boolean
  width: number
  height: number
  /** Where shoppers were last seen, kept while the store cannot see: the figures are held there, so the boxes are too. */
  seenX: Float32Array
  seenZ: Float32Array
  seenN: number
}

/** The store's own lists, or null for a placer that only knows boxes (the kit's pins). */
export function storeOf(o: Obstacles): StoreObstacles | null {
  return (o as Partial<StoreObstacles>).people === undefined ? null : (o as StoreObstacles)
}

function create(): StoreObstacles {
  return {
    props: new Float32Array(PROP_BOXES.length * 4), propN: 0,
    people: new Float32Array(MAX_PEOPLE * 4), peopleN: 0,
    soft: new Float32Array(MAX_SOFT * 5), softN: 0,
    route: new Float32Array(MAX_ROUTE * 2), routeN: 0,
    tags: new Float32Array(MAX_TAGS * 4), tagN: 0, lengthTag: -1,
    floor: new Float32Array(MAX_POLY * 2), floorN: 0, floorAt: -Infinity,
    clip: new Float64Array(16), toFloor: new Float64Array(9), floorOk: false, width: 1, height: 1,
    seenX: new Float32Array(MAX_SHOPPERS), seenZ: new Float32Array(MAX_SHOPPERS), seenN: 0,
  }
}

const BY_ARM: Record<Arm, StoreObstacles> = { main: create(), shadow: create() }

export function obstaclesOf(arm: Arm): StoreObstacles {
  return BY_ARM[arm]
}

const corners = new Float32Array(8)
const matrix = new Matrix4()
const screen = { x: 0, y: 0, ok: false }
const ground = { x: 0, z: 0, ok: false }

/** A point of the model on screen. Fills and returns one shared holder: read it before the next call. */
export function projectInto(o: StoreObstacles, x: number, y: number, z: number): { x: number; y: number; ok: boolean } {
  const e = o.clip
  const w = e[3] * x + e[7] * y + e[11] * z + e[15]
  const depth = e[2] * x + e[6] * y + e[10] * z + e[14]
  screen.ok = w > 1e-6 && depth > -w && depth < w
  const inv = 1 / (Math.abs(w) > 1e-6 ? w : 1e-6)
  screen.x = ((e[0] * x + e[4] * y + e[8] * z + e[12]) * inv * 0.5 + 0.5) * o.width
  screen.y = (-(e[1] * x + e[5] * y + e[9] * z + e[13]) * inv * 0.5 + 0.5) * o.height
  return screen
}

/** The point of the floor under a point of the screen. Fills `ground`; not ok above the horizon. */
function floorUnder(o: StoreObstacles, sx: number, sy: number): void {
  const t = o.toFloor
  const w = t[6] * sx + t[7] * sy + t[8]
  if (!o.floorOk || Math.abs(w) < 1e-9) { ground.ok = false; return }
  ground.x = (t[0] * sx + t[1] * sy + t[2]) / w
  ground.z = (t[3] * sx + t[4] * sy + t[5]) / w
  const e = o.clip
  ground.ok = e[3] * ground.x + e[11] * ground.z + e[15] > 1e-6
}

/** Builds the map from the screen back to the floor: the inverse of the floor's own projection. */
function setFloorMap(o: StoreObstacles): void {
  const e = o.clip
  // Floor point (x, z, 1) to clip (x, y, w).
  const a = e[0], b = e[8], c = e[12]
  const d = e[1], f = e[9], g = e[13]
  const h = e[3], i = e[11], j = e[15]
  const det = a * (f * j - g * i) - b * (d * j - g * h) + c * (d * i - f * h)
  o.floorOk = Math.abs(det) > 1e-12
  if (!o.floorOk) return
  const m00 = (f * j - g * i) / det, m01 = (c * i - b * j) / det, m02 = (b * g - c * f) / det
  const m10 = (g * h - d * j) / det, m11 = (a * j - c * h) / det, m12 = (c * d - a * g) / det
  const m20 = (d * i - f * h) / det, m21 = (b * h - a * i) / det, m22 = (a * f - b * d) / det
  // Pixels to normalised device coordinates first: x = 2 sx / W - 1, y = 1 - 2 sy / H.
  const kx = 2 / o.width
  const ky = -2 / o.height
  const t = o.toFloor
  t[0] = m00 * kx; t[1] = m01 * ky; t[2] = m02 + m01 - m00
  t[3] = m10 * kx; t[4] = m11 * ky; t[5] = m12 + m11 - m10
  t[6] = m20 * kx; t[7] = m21 * ky; t[8] = m22 + m21 - m20
}

function addPerson(o: StoreObstacles, x: number, z: number): void {
  if (o.peopleN >= MAX_PEOPLE) return
  projectInto(o, x, 0, z)
  if (!screen.ok) return
  const fx = screen.x
  const fy = screen.y
  projectInto(o, x, PERSON_HEIGHT_M, z)
  if (!screen.ok) return
  const half = (Math.abs(fy - screen.y) * PERSON_ASPECT) / 2 + 1
  const at = o.peopleN++ * 4
  o.people[at] = Math.min(fx, screen.x) - half
  o.people[at + 1] = Math.min(fy, screen.y)
  o.people[at + 2] = Math.max(fx, screen.x) + half
  o.people[at + 3] = Math.max(fy, screen.y)
}

/** Marks along a path on the floor, one small box every MARK_STEP_M. */
function addMarks(o: StoreObstacles, path: readonly (readonly [number, number])[], fromX: number, fromZ: number, startAt: number): void {
  let px = fromX
  let pz = fromZ
  for (let i = startAt; i < path.length; i++) {
    const [qx, qz] = path[i]
    const steps = Math.max(1, Math.ceil(Math.hypot(qx - px, qz - pz) / MARK_STEP_M))
    for (let s = 1; s <= steps && o.softN < MAX_SOFT; s++) {
      projectInto(o, px + ((qx - px) * s) / steps, 0, pz + ((qz - pz) * s) / steps)
      if (!screen.ok) continue
      const at = o.softN++ * 5
      o.soft[at] = screen.x - MARK_HALF_PX
      o.soft[at + 1] = screen.y - MARK_HALF_PX
      o.soft[at + 2] = screen.x + MARK_HALF_PX
      o.soft[at + 3] = screen.y + MARK_HALF_PX
      o.soft[at + 4] = WEIGHT_MARK
    }
    px = qx
    pz = qz
  }
}

/** Points along a dispatch route, from the walker to the destination. */
function addRoute(o: StoreObstacles, path: readonly (readonly [number, number])[], fromX: number, fromZ: number): void {
  let px = fromX
  let pz = fromZ
  for (let i = 0; i < path.length; i++) {
    const [qx, qz] = path[i]
    const steps = Math.max(1, Math.ceil(Math.hypot(qx - px, qz - pz) / ROUTE_STEP_M))
    for (let s = 1; s <= steps && o.routeN < MAX_ROUTE; s++) {
      projectInto(o, px + ((qx - px) * s) / steps, 0, pz + ((qz - pz) * s) / steps)
      if (!screen.ok) continue
      const at = o.routeN++ * 2
      o.route[at] = screen.x
      o.route[at + 1] = screen.y
    }
    px = qx
    pz = qz
  }
}

const SPILL_PATH: readonly (readonly [number, number])[] = [[QUEUE_PATH_LINE[0][0], WALKWAY.z1]]

/**
 * Projects everything for one store model. world is the matrix of the group
 * the model is drawn in; staff is where its staff figures are drawn.
 */
export function updateObstacles(
  arm: Arm, camera: Camera, size: { width: number; height: number }, world: Matrix4, snap: Snapshot, staff: StaffPose,
): void {
  const o = BY_ARM[arm]
  o.width = size.width
  o.height = size.height
  matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world)
  for (let i = 0; i < 16; i++) o.clip[i] = matrix.elements[i]
  setFloorMap(o)

  let floorSeen = true
  for (let c = 0; c < 4 && floorSeen; c++) {
    projectInto(o, c & 1 ? STORE.x1 : STORE.x0, 0, c & 2 ? STORE.z1 : STORE.z0)
    floorSeen = screen.ok
    corners[c * 2] = screen.x
    corners[c * 2 + 1] = screen.y
  }
  o.floorN = floorSeen ? hullInto(corners, 4, o.floor) : 0
  o.floorAt = performance.now()
  o.propN = 0
  for (const box of PROP_BOXES) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    let seen = true
    for (let c = 0; c < 8 && seen; c++) {
      projectInto(o, box[c & 1], box[4 + ((c >> 2) & 1)], box[2 + ((c >> 1) & 1)])
      seen = screen.ok
      if (screen.x < left) left = screen.x
      if (screen.x > right) right = screen.x
      if (screen.y < top) top = screen.y
      if (screen.y > bottom) bottom = screen.y
    }
    if (!seen) continue
    const at = o.propN++ * 4
    o.props[at] = left
    o.props[at + 1] = top
    o.props[at + 2] = right
    o.props[at + 3] = bottom
  }

  // People. While the store cannot see, the figures are held where they were last seen, and so are their boxes.
  o.peopleN = 0
  const sh = snap.shoppers
  if (snap.store.quality === 'good' || o.seenN === 0) {
    o.seenN = Math.min(sh.count, MAX_SHOPPERS)
    for (let i = 0; i < o.seenN; i++) {
      o.seenX[i] = sh.x[i]
      o.seenZ[i] = sh.z[i]
    }
  }
  for (let i = 0; i < o.seenN; i++) addPerson(o, o.seenX[i], o.seenZ[i])
  o.routeN = 0
  const staffN = Math.min(snap.staff.length, staff.x.length)
  for (let i = 0; i < staffN; i++) {
    addPerson(o, staff.x[i], staff.z[i])
    const s = snap.staff[i]
    if (arm === 'main' && s.taskState !== 'working' && s.route.length > 0) addRoute(o, s.route, staff.x[i], staff.z[i])
  }

  o.softN = 0
  if (snap.sign.active) addMarks(o, GUIDE_PATH, GUIDE_PATH[0][0], GUIDE_PATH[0][1], 1)
  // The stretch of walkway the checkout line stands in, with its hatch and its measurement.
  if (snap.checkout.spill > 0) addMarks(o, SPILL_PATH, QUEUE_PATH_LINE[0][0], WALKWAY.z0, 0)
}

/** Forgets the staff tags of the frame before. The dispatch layer calls this, then adds the ones it draws. */
export function beginTags(o: StoreObstacles): void {
  o.tagN = 0
  o.lengthTag = -1
}

/** Adds one tag box. Returns its index, or -1 when the list is full. */
export function addTag(o: StoreObstacles, left: number, top: number, right: number, bottom: number): number {
  if (o.tagN >= MAX_TAGS) return -1
  const at = o.tagN * 4
  o.tags[at] = left
  o.tags[at + 1] = top
  o.tags[at + 2] = right
  o.tags[at + 3] = bottom
  return o.tagN++
}

/** How many boxes of a list (left, top, right, bottom each) a box touches, with `pad` pixels of room kept round it. */
export function boxesTouching(boxes: Float32Array, count: number, left: number, top: number, right: number, bottom: number, pad: number, skip = -1): number {
  let n = 0
  for (let i = 0; i < count; i++) {
    if (i === skip) continue
    const at = i * 4
    if (boxes[at] < right + pad && boxes[at + 2] > left - pad && boxes[at + 1] < bottom + pad && boxes[at + 3] > top - pad) n++
  }
  return n
}

/** Does a dispatch route run under a box, or within `pad` pixels of it? */
export function routeTouching(o: StoreObstacles, left: number, top: number, right: number, bottom: number, pad: number): boolean {
  for (let i = 0; i < o.routeN; i++) {
    const x = o.route[i * 2]
    const y = o.route[i * 2 + 1]
    if (x > left - pad && x < right + pad && y > top - pad && y < bottom + pad) return true
  }
  return false
}

/** Does a dispatch route pass within `pad` pixels of the straight line from a to b? */
export function routeNearLine(o: StoreObstacles, ax: number, ay: number, bx: number, by: number, pad: number): boolean {
  const dx = bx - ax
  const dy = by - ay
  const len2 = Math.max(dx * dx + dy * dy, 1e-6)
  for (let i = 0; i < o.routeN; i++) {
    const x = o.route[i * 2]
    const y = o.route[i * 2 + 1]
    const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / len2, 0), 1)
    if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < pad) return true
  }
  return false
}

/**
 * How much the floor that shows behind a box is used by people: 0 when nobody could ever be drawn under it, up to
 * 2 for a box right over the through-route. Somebody is drawn under the box when their feet are anywhere from its
 * top edge to one figure's height below its bottom edge, so that is the patch of floor looked at.
 */
export function exposure(o: StoreObstacles, left: number, top: number, right: number, bottom: number): number {
  if (!o.floorOk) return 0
  let personPx = PERSON_PX_FALLBACK
  floorUnder(o, (left + right) / 2, bottom)
  if (ground.ok) {
    projectInto(o, ground.x, PERSON_HEIGHT_M, ground.z)
    if (screen.ok) personPx = Math.min(Math.max(bottom - screen.y, 8), 600)
  }
  personPx *= EXPOSE_REACH
  const half = (personPx * PERSON_ASPECT) / 2
  const x0 = left - half
  const x1 = right + half
  const y1 = bottom + personPx
  let sum = 0
  for (let r = 0; r < EXPOSE_ROWS; r++) {
    const sy = top + ((y1 - top) * r) / (EXPOSE_ROWS - 1)
    for (let c = 0; c < EXPOSE_COLS; c++) {
      floorUnder(o, x0 + ((x1 - x0) * c) / (EXPOSE_COLS - 1), sy)
      if (ground.ok) sum += trafficAt(ground.x, ground.z)
    }
  }
  return sum / (EXPOSE_COLS * EXPOSE_ROWS)
}
