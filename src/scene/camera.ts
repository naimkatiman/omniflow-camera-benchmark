/**
 * Camera framings. One per journey stage, one for the overview and one for the
 * comparison; the eight capture shots in cook/SHOTS.md reuse them.
 *
 * A framing does not say where the camera stands. It says what must be seen
 * (the subject, as boxes in world metres), from which side and how steeply,
 * and with which lens. Where the camera stands is solved by frame() for the
 * window at hand: the subject is fitted, whole, into the rectangle the
 * interface panels leave free (src/ui/lib/layout.ts). So a device card never
 * covers the thing it describes, and the same framing holds at any window
 * size. Nothing but position, look-at point and field of view comes out, so
 * an offline renderer can reproduce the view from those three.
 *
 * World axes: x west to east, z back of store to shopfront, y up. In the
 * comparison the two stores sit either side of the origin.
 */
import { ENTRANCE, FITTING_DISPLAY, SALE_SIGN, STORE, WALKWAY, ZONES } from '../sim/layout'
import type { StageId } from '../sim/types'
import { BANNER, MAST_TOP } from './build/fixtures'
import { COMPARE_HALF_GAP, CUBICLE, FESTIVE, SLAB_RECT, TABLE_Y, WALL } from './dims'

export type Vec3 = [number, number, number]
export interface Box { min: Vec3; max: Vec3 }
/** Screen rectangle in CSS pixels from the top left of the window. */
export interface Rect { left: number; top: number; right: number; bottom: number }

export interface Framing {
  /** What must sit, fully visible, in the free part of the screen. */
  subject: readonly Box[]
  /** Side the camera stands on, in degrees east of due south. */
  azimuthDeg: number
  /** Degrees above the floor. */
  elevationDeg: number
  /** Vertical field of view in degrees. The art direction asks for a long lens, 22 to 30. */
  fov: number
  /** Miniature blur at the top and bottom of the frame, 0 (none) to 1. Wide framings only. */
  tiltShift: number
}

/** A solved view. `target` is where the optical axis meets the floor, which is also the point the pointer orbits about. */
export interface CameraPose { position: Vec3; target: Vec3; fov: number; tiltShift: number }

export const SHOT_IDS = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08'] as const
export type ShotId = (typeof SHOT_IDS)[number]
export type PresetId = 'overview' | StageId | 'compare' | ShotId

/** Standing height of a figure plus the disc of light over its head: what a zone of people fills. */
const PEOPLE_Y = 2.0
/** Top of the lane light poles, the room display and the sale sign. */
const FIXTURE_Y = 2.3

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({ min: [x0, y0, z0], max: [x1, y1, z1] })
const shifted = (b: Box, dx: number): Box => ({ min: [b.min[0] + dx, b.min[1], b.min[2]], max: [b.max[0] + dx, b.max[1], b.max[2]] })

/** The whole model: the base slab, the walls, and the few things that stand above them. */
const STORE_BOXES: readonly Box[] = [
  box(SLAB_RECT.x0, TABLE_Y, SLAB_RECT.z0, SLAB_RECT.x1, 0, SLAB_RECT.z1),
  box(STORE.x0, 0, STORE.z0, STORE.x1, WALL.height, STORE.z1),
  box(ZONES.C.rect.x0, 0, STORE.z0, ZONES.C.rect.x1, CUBICLE.height + 0.2, CUBICLE.doorZ),
  box(BANNER.x - BANNER.width / 2, 0, BANNER.z, BANNER.x + BANNER.width / 2, BANNER.centreY + BANNER.height / 2 + 0.1, BANNER.z),
  box(MAST_TOP[0], 0, MAST_TOP[2], MAST_TOP[0], MAST_TOP[1], MAST_TOP[2]),
  box(FESTIVE.x0, 0, FESTIVE.zNorth, FESTIVE.x1, FESTIVE.postHeight, FESTIVE.zSouth),
]

const A = ZONES.A.rect
const B = ZONES.B.rect
const C = ZONES.C.rect
const D = ZONES.D.rect

const SUBJECTS: Record<'overview' | StageId | 'compare', readonly Box[]> = {
  overview: STORE_BOXES,
  // The doorway and its people counter in front, the walkway behind it, and the sale zone in the distance.
  enter: [
    // Floor level only: with the plinth face in the subject the bottom quarter of the frame was bare table.
    box(STORE.x0, 0, A.z0, A.x1, 0, STORE.z1 + 0.5),
    box(A.x0, 0, A.z0, A.x1, PEOPLE_Y, A.z1),
    box(ENTRANCE.x0 - 0.6, 0, WALKWAY.z0, ENTRANCE.x1 + 2.2, 2.7, STORE.z1),
  ],
  // The crowded zone, the sign at its corner, and the zone the sign points to.
  browse: [
    box(A.x0, 0, A.z0, A.x1, PEOPLE_Y, A.z1),
    box(B.x0, 0, B.z0, B.x1, PEOPLE_Y, B.z1),
    box(SALE_SIGN[0] - 0.4, 0, SALE_SIGN[1] - 0.4, SALE_SIGN[0] + 0.4, FIXTURE_Y, SALE_SIGN[1] + 0.4),
  ],
  // The eight rooms, the waiting lane in front of them, and the display at the lane's mouth.
  fit: [
    box(C.x0, 0, STORE.z0, C.x1, CUBICLE.height + 0.25, CUBICLE.doorZ),
    box(C.x0, 0, CUBICLE.doorZ, FITTING_DISPLAY[0] + 0.5, PEOPLE_Y, C.z1 + 0.4),
  ],
  // The counters, the whole line, and the stretch of walkway the line stands in, down to the exit.
  pay: [
    box(D.x0 + 1.6, 0, D.z0, D.x1, FIXTURE_Y, D.z1),
    box(D.x0 + 1.6, 0, D.z1, STORE.x1, PEOPLE_Y, STORE.z1),
  ],
  // The dispatch route: from the sales floor posts, along the walkway, to the counters.
  staff: [
    box(A.x0, 0, A.z0 + 1.6, A.x1, PEOPLE_Y, WALKWAY.z1),
    box(A.x1, 0, D.z0, D.x1, FIXTURE_Y, WALKWAY.z1),
  ],
  // Both models and the name plates leaning in front of them.
  compare: [
    ...STORE_BOXES.map((b) => shifted(b, -COMPARE_HALF_GAP)),
    ...STORE_BOXES.map((b) => shifted(b, COMPARE_HALF_GAP)),
    box(-COMPARE_HALF_GAP + SLAB_RECT.x0, TABLE_Y, SLAB_RECT.z1, COMPARE_HALF_GAP + SLAB_RECT.x1, TABLE_Y + 0.9, SLAB_RECT.z1 + 2.5),
  ],
}

const overview: Framing = { subject: SUBJECTS.overview, azimuthDeg: 24, elevationDeg: 38, fov: 24, tiltShift: 1 }
// Seen from just west of south: the west wall then runs straight up the frame beside the device card, so the card
// lies over the table outside the store and everything to its right is shop floor.
const enter: Framing = { subject: SUBJECTS.enter, azimuthDeg: -8, elevationDeg: 29, fov: 22, tiltShift: 0 }
// Nearly square on: from further east the checkout queue, which another alert is about, slid under the headline card.
const browse: Framing = { subject: SUBJECTS.browse, azimuthDeg: -10, elevationDeg: 44, fov: 22, tiltShift: 0.3 }
const fit: Framing = { subject: SUBJECTS.fit, azimuthDeg: 12, elevationDeg: 30, fov: 22, tiltShift: 0 }
const pay: Framing = { subject: SUBJECTS.pay, azimuthDeg: -18, elevationDeg: 40, fov: 22, tiltShift: 0 }
const staff: Framing = { subject: SUBJECTS.staff, azimuthDeg: 12, elevationDeg: 47, fov: 22, tiltShift: 0.2 }
const compare: Framing = { subject: SUBJECTS.compare, azimuthDeg: 0, elevationDeg: 50, fov: 24, tiltShift: 0.6 }

export const CAMERA_PRESETS: Record<PresetId, Framing> = {
  overview,
  enter,
  browse,
  fit,
  pay,
  staff,
  compare,
  // The shots are the product's own views: the panels open in each shot move the camera, not a second set of numbers.
  S01: overview,
  S02: pay,
  S03: browse,
  S04: fit,
  S05: staff,
  S06: compare,
  S07: overview,
  S08: enter,
}

function isShotId(value: string): value is ShotId {
  return (SHOT_IDS as readonly string[]).includes(value)
}

/** Shot wins, then the comparison, then the selected stage, then the overview. */
export function choosePreset(shot: string | null, compare: boolean, stage: StageId | null): PresetId {
  if (shot) {
    const id = shot.slice(0, 3).toUpperCase()
    if (isShotId(id)) return id
    if (shot in CAMERA_PRESETS) return shot as PresetId
  }
  if (compare) return 'compare'
  return stage ?? 'overview'
}

const RAD = Math.PI / 180
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

interface Basis { back: Vec3; right: Vec3; up: Vec3 }

/** `back` points from the subject to the camera; `right` and `up` are the image axes. */
function basisOf(f: Framing): Basis {
  const sa = Math.sin(f.azimuthDeg * RAD)
  const ca = Math.cos(f.azimuthDeg * RAD)
  const se = Math.sin(f.elevationDeg * RAD)
  const ce = Math.cos(f.elevationDeg * RAD)
  return { back: [sa * ce, se, ca * ce], right: [ca, 0, -sa], up: [-sa * se, ce, -ca * se] }
}

function corners(boxes: readonly Box[]): Vec3[] {
  const out: Vec3[] = []
  for (const b of boxes) {
    for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) out.push([x, y, z])
  }
  return out
}

interface Extent { left: number; right: number; top: number; bottom: number }

/** Bounds of the points on the image plane, in units of focal length, x right and y down, for a camera at `eye`. */
function extentFrom(points: readonly Vec3[], eye: Vec3, basis: Basis): Extent {
  const e: Extent = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
  for (const p of points) {
    const v: Vec3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]
    // A point level with or behind the camera cannot be framed; treat it as very near instead of dividing by zero.
    const depth = Math.max(0.5, -dot(v, basis.back))
    const x = dot(v, basis.right) / depth
    const y = -dot(v, basis.up) / depth
    if (x < e.left) e.left = x
    if (x > e.right) e.right = x
    if (y < e.top) e.top = y
    if (y > e.bottom) e.bottom = y
  }
  return e
}

const START_DISTANCE = 60
const SOLVE_STEPS = 24
const MIN_DISTANCE = 6

/** Width over height of the subject as this framing sees it from a typical distance. Used to choose the free rectangle. */
export function subjectAspect(framing: Framing): number {
  const basis = basisOf(framing)
  const points = corners(framing.subject)
  const centre = centreOf(points)
  const eye: Vec3 = [centre[0] + basis.back[0] * START_DISTANCE, centre[1] + basis.back[1] * START_DISTANCE, centre[2] + basis.back[2] * START_DISTANCE]
  const e = extentFrom(points, eye, basis)
  return (e.right - e.left) / Math.max(1e-6, e.bottom - e.top)
}

function centreOf(points: readonly Vec3[]): Vec3 {
  const lo: Vec3 = [Infinity, Infinity, Infinity]
  const hi: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (const p of points) {
    for (let i = 0; i < 3; i++) {
      if (p[i] < lo[i]) lo[i] = p[i]
      if (p[i] > hi[i]) hi[i] = p[i]
    }
  }
  return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
}

/**
 * Solves where the camera stands so the framing's subject fills `free` as
 * large as it can, centred, in a window of the given size. The viewing
 * direction and lens are the framing's; only the camera's position moves
 * (back and forth to scale, sideways and up and down to place).
 */
export function frame(framing: Framing, width: number, height: number, free: Rect): CameraPose {
  const basis = basisOf(framing)
  const points = corners(framing.subject)
  const centre = centreOf(points)
  /** Pixels per unit of image-plane distance. */
  const focal = height / 2 / Math.tan((framing.fov * RAD) / 2)
  const freeW = Math.max(40, free.right - free.left)
  const freeH = Math.max(40, free.bottom - free.top)
  const freeX = (free.left + free.right) / 2 - width / 2
  const freeY = (free.top + free.bottom) / 2 - height / 2

  let distance = START_DISTANCE
  let side = 0
  let lift = 0
  const eyeAt = (): Vec3 => [
    centre[0] + basis.back[0] * distance + basis.right[0] * side + basis.up[0] * lift,
    centre[1] + basis.back[1] * distance + basis.right[1] * side + basis.up[1] * lift,
    centre[2] + basis.back[2] * distance + basis.right[2] * side + basis.up[2] * lift,
  ]
  for (let i = 0; i < SOLVE_STEPS; i++) {
    const e = extentFrom(points, eyeAt(), basis)
    const scale = Math.min(freeW / ((e.right - e.left) * focal), freeH / ((e.bottom - e.top) * focal))
    distance = Math.max(MIN_DISTANCE, distance / scale)
    const placed = extentFrom(points, eyeAt(), basis)
    // Image-plane error of the subject's centre, turned into metres at the subject's depth.
    side += ((placed.left + placed.right) / 2 - freeX / focal) * distance
    lift -= ((placed.top + placed.bottom) / 2 - freeY / focal) * distance
  }

  const eye = eyeAt()
  // The optical axis runs down `-back`; follow it to the floor for the orbit point.
  const reach = Math.max(MIN_DISTANCE, eye[1] / Math.max(0.05, basis.back[1]))
  const round = (v: number): number => Math.round(v * 1000) / 1000
  return {
    position: [round(eye[0]), round(eye[1]), round(eye[2])],
    target: [round(eye[0] - basis.back[0] * reach), round(eye[1] - basis.back[1] * reach), round(eye[2] - basis.back[2] * reach)],
    fov: framing.fov,
    tiltShift: framing.tiltShift,
  }
}

/** What the user may do with the pointer. The limits keep the model in view and the camera above the table. */
export const ORBIT_LIMITS = {
  minDistance: 9,
  maxDistance: 220,
  /** Radians from straight down. */
  minPolar: 0.1,
  maxPolar: 1.36,
  /** The look-at point may wander this far from the store centre. */
  panX: 17,
  panZ: 12,
  panY: 3,
} as const

/** Seconds for the damped spring to settle. The art direction asks for about 1.2 s. */
export const GLIDE_SECONDS = 1.2
