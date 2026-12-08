/**
 * Camera framings. One per journey stage, one for the overview and one for the
 * comparison; the eight capture shots in cook/SHOTS.md reuse them.
 *
 * A framing does not say where the camera stands. It says what must be seen
 * (the subject, as boxes in world metres), from which side and how steeply,
 * and with which lens. Where the camera stands is solved by frame() for the
 * window at hand: every box of the subject is kept whole and clear of every
 * interface piece (src/ui/lib/layout.ts), as large as that allows. So a card
 * never covers the thing it describes, the model may still run on under a
 * card where nothing the view is about lies, and the same framing holds at
 * any window size. Nothing but position, look-at point and field of view
 * comes out, so an offline renderer can reproduce the view from those three.
 *
 * World axes: x west to east, z back of store to shopfront, y up. In the
 * comparison the two stores sit either side of the origin.
 */
import { ENTRANCE, EXIT, FITTING_DISPLAY, PRIVACY_NOTICE, SALE_SIGN, STORE, WALKWAY, ZONES } from '../sim/layout'
import type { StageId } from '../sim/types'
import { BANNER, MAST_TOP } from './build/fixtures'
import { COMPARE_HALF_GAP, CUBICLE, FESTIVE, SLAB_RECT, TABLE_Y, WALL } from './dims'

export type Vec3 = [number, number, number]
export interface Box { min: Vec3; max: Vec3 }
/** Screen rectangle in CSS pixels from the top left of the window. */
export interface Rect { left: number; top: number; right: number; bottom: number }

export interface Framing {
  /** What must be seen. Each box is kept whole on screen and clear of every interface piece. */
  subject: readonly Box[]
  /** Side the camera stands on, in degrees east of due south. */
  azimuthDeg: number
  /** Degrees above the floor. */
  elevationDeg: number
  /** Vertical field of view in degrees. The art direction asks for a long lens, 22 to 30. */
  fov: number
  /** Miniature blur at the top and bottom of the frame, 0 (none) to 1. Wide framings only. */
  tiltShift: number
  /** Size the subject is drawn at, as a share of the largest clear fit. The rest is breathing room. */
  fill: number
  /** Where the subject rests when there is room to spare: 0 is the left or top of the window, 1 the right or bottom. */
  anchor: readonly [number, number]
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

/**
 * A floor area as a grid of boxes. Seen from an angle one large box has a screen outline far larger than itself;
 * small ones follow the shape, so a card may sit in the corner the model leaves empty.
 */
function tiles(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, nx: number, nz: number): Box[] {
  const out: Box[] = []
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) {
      out.push(box(x0 + ((x1 - x0) * i) / nx, y0, z0 + ((z1 - z0) * k) / nz, x0 + ((x1 - x0) * (i + 1)) / nx, y1, z0 + ((z1 - z0) * (k + 1)) / nz))
    }
  }
  return out
}

const A = ZONES.A.rect
const B = ZONES.B.rect
const C = ZONES.C.rect
const D = ZONES.D.rect

/** The few things that stand above the walls: the cubicle row, the banner, the mast, the lantern posts. */
const TALL_BOXES: readonly Box[] = [
  box(C.x0, 0, STORE.z0, C.x1, CUBICLE.height + 0.2, CUBICLE.doorZ),
  box(BANNER.x - BANNER.width / 2, 0, BANNER.z, BANNER.x + BANNER.width / 2, BANNER.centreY + BANNER.height / 2 + 0.1, BANNER.z),
  box(MAST_TOP[0], 0, MAST_TOP[2], MAST_TOP[0], MAST_TOP[1], MAST_TOP[2]),
  box(FESTIVE.x0, 0, FESTIVE.zNorth, FESTIVE.x1, FESTIVE.postHeight, FESTIVE.zSouth),
]

/** The whole model: the base slab with its walls, and what stands above them. */
const STORE_BOXES: readonly Box[] = [
  ...tiles(SLAB_RECT.x0, SLAB_RECT.z0, SLAB_RECT.x1, SLAB_RECT.z1, TABLE_Y, WALL.height, 6, 4),
  ...TALL_BOXES,
]

const SUBJECTS: Record<'overview' | StageId | 'compare', readonly Box[]> = {
  overview: STORE_BOXES,
  // The doorway with its people counter, the privacy notice beside it, and the stretch of walkway people step into.
  enter: [
    box(ENTRANCE.x0 - 0.8, TABLE_Y, WALKWAY.z1 - 0.6, ENTRANCE.x1 + 0.6, 2.7, SLAB_RECT.z1),
    box(PRIVACY_NOTICE[0] - 0.7, 0, PRIVACY_NOTICE[1] - 0.6, PRIVACY_NOTICE[0] + 0.7, 2.0, PRIVACY_NOTICE[1] + 0.6),
    box(ENTRANCE.x0 - 0.8, 0, WALKWAY.z0 + 0.4, PRIVACY_NOTICE[0] + 2.6, PEOPLE_Y, WALKWAY.z1 - 0.6),
  ],
  // The crowded zone, the sign at its corner, the zone the sign points to, and the shopfront edge below them.
  browse: [
    ...tiles(A.x0, A.z0, A.x1, A.z1, 0, PEOPLE_Y, 2, 2),
    box(B.x0, 0, B.z0, B.x1, PEOPLE_Y, B.z1),
    box(SALE_SIGN[0] - 0.4, 0, SALE_SIGN[1] - 0.4, SALE_SIGN[0] + 0.4, FIXTURE_Y, SALE_SIGN[1] + 0.4),
    box(A.x0, TABLE_Y, A.z1, B.x1, 0, SLAB_RECT.z1),
  ],
  // The eight rooms, the waiting lane in front of them, and the display at the lane's mouth.
  fit: [
    box(C.x0, 0, STORE.z0, C.x1, CUBICLE.height + 0.25, CUBICLE.doorZ),
    box(C.x0, 0, CUBICLE.doorZ, C.x1, PEOPLE_Y, C.z1 + 0.4),
    box(FITTING_DISPLAY[0] - 0.5, 0, FITTING_DISPLAY[1] - 0.5, FITTING_DISPLAY[0] + 0.5, FIXTURE_Y, FITTING_DISPLAY[1] + 0.5),
  ],
  // The counters and the people serving, the line from its head to where it ends in the walkway, the floor the line
  // is folded into once it is reorganised, and the exit beyond.
  pay: [
    box(11.2, 0, D.z0 - 0.2, STORE.x1 - 0.2, FIXTURE_Y, D.z1 - 0.4),
    box(9.6, 0, D.z0 + 1.4, 11.2, PEOPLE_Y, WALKWAY.z1 + 1.0),
    box(D.x0 + 0.6, 0, D.z0, 9.6, PEOPLE_Y, D.z1),
    box(EXIT.x0, TABLE_Y, WALKWAY.z1, EXIT.x1, 0.4, SLAB_RECT.z1),
  ],
  // The dispatch route runs from the sales floor along the walkway to the counters: both doors, the sale zone, the
  // walkway, the checkout and the fitting rooms. The back right corner may lie under the alert card.
  staff: [
    ...tiles(SLAB_RECT.x0, A.z0, SLAB_RECT.x1, SLAB_RECT.z1, TABLE_Y, WALL.height, 6, 3),
    ...tiles(SLAB_RECT.x0, SLAB_RECT.z0, B.x0, A.z0, TABLE_Y, CUBICLE.height + 0.2, 3, 2),
    box(FESTIVE.x0, 0, FESTIVE.zNorth, FESTIVE.x1, FESTIVE.postHeight, FESTIVE.zSouth),
  ],
  // Both models and the name plates leaning in front of them.
  compare: [
    ...STORE_BOXES.map((b) => shifted(b, -COMPARE_HALF_GAP)),
    ...STORE_BOXES.map((b) => shifted(b, COMPARE_HALF_GAP)),
    box(-COMPARE_HALF_GAP + SLAB_RECT.x0, TABLE_Y, SLAB_RECT.z1, COMPARE_HALF_GAP + SLAB_RECT.x1, TABLE_Y + 0.9, SLAB_RECT.z1 + 2.5),
  ],
}

const CENTRE = [0.5, 0.5] as const

const overview: Framing = { subject: SUBJECTS.overview, azimuthDeg: 24, elevationDeg: 32, fov: 24, tiltShift: 1, fill: 0.95, anchor: CENTRE }
const enter: Framing = { subject: SUBJECTS.enter, azimuthDeg: 16, elevationDeg: 44, fov: 22, tiltShift: 0, fill: 0.92, anchor: [0.5, 1] }
const browse: Framing = { subject: SUBJECTS.browse, azimuthDeg: -12, elevationDeg: 52, fov: 22, tiltShift: 0.3, fill: 0.9, anchor: CENTRE }
const fit: Framing = { subject: SUBJECTS.fit, azimuthDeg: 14, elevationDeg: 44, fov: 22, tiltShift: 0, fill: 0.94, anchor: [0, 0] }
const pay: Framing = { subject: SUBJECTS.pay, azimuthDeg: -24, elevationDeg: 46, fov: 22, tiltShift: 0, fill: 0.94, anchor: CENTRE }
const staff: Framing = { subject: SUBJECTS.staff, azimuthDeg: 14, elevationDeg: 46, fov: 22, tiltShift: 0.2, fill: 0.97, anchor: CENTRE }
const compare: Framing = { subject: SUBJECTS.compare, azimuthDeg: 0, elevationDeg: 62, fov: 24, tiltShift: 0.6, fill: 0.98, anchor: CENTRE }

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

const CORNERS_PER_BOX = 8

function corners(boxes: readonly Box[]): Vec3[] {
  const out: Vec3[] = []
  for (const b of boxes) {
    for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) out.push([x, y, z])
  }
  return out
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

/** Where the search for the camera's distance starts and stops, in metres from the subject's centre. */
const MIN_DISTANCE = 6
const MAX_DISTANCE = 220
/** Used only when the window is too small for the subject to fit at all. */
const FALLBACK_DISTANCE = 60
/** Each step back is this much farther, until the subject first fits. */
const BACK_STEP = 1.05
const REFINE_STEPS = 7
/** Spacing of the positions tried at one distance, in screen pixels: coarse to find a fit, fine to place it. */
const COARSE_PX = 12
const FINE_PX = 4
/** Perspective makes a sideways move shift near points more than far ones, so the positions tried run this far past the plain estimate. */
const RANGE_PAD_PX = 24

/** The part of the window the subject may use, and the interface pieces inside it that it must stay clear of. */
export interface ClearSpace { bounds: Rect; blocks: readonly Rect[] }

interface Placement { side: number; lift: number; cost: number }

/**
 * Solves where the camera stands so every box of the framing's subject is
 * whole on screen and clear of every interface piece, as large as that
 * allows. The viewing direction and lens are the framing's; only the camera's
 * position moves (back and forth to scale, sideways and up and down to place).
 */
export function frame(framing: Framing, width: number, height: number, clear: ClearSpace): CameraPose {
  const basis = basisOf(framing)
  const points = corners(framing.subject)
  const centre = centreOf(points)
  const n = points.length
  const boxes = n / CORNERS_PER_BOX
  /** Pixels per unit of image-plane distance. */
  const focal = height / 2 / Math.tan((framing.fov * RAD) / 2)
  const { bounds } = clear
  const wantX = bounds.left + (bounds.right - bounds.left) * framing.anchor[0]
  const wantY = bounds.top + (bounds.bottom - bounds.top) * framing.anchor[1]

  // Each corner in the camera's own axes, about the subject's centre.
  const across = new Float64Array(n)
  const upward = new Float64Array(n)
  const toward = new Float64Array(n)
  points.forEach((p, i) => {
    const q: Vec3 = [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]]
    across[i] = dot(q, basis.right)
    upward[i] = dot(q, basis.up)
    toward[i] = dot(q, basis.back)
  })
  const scale = new Float64Array(n)

  /** The best place for the camera at this distance, or null when the subject cannot be kept clear from there. */
  const place = (distance: number, blocks: readonly Rect[], stepPx: number): Placement | null => {
    let left = Infinity
    let right = -Infinity
    let top = Infinity
    let bottom = -Infinity
    for (let i = 0; i < n; i++) {
      // A point level with or behind the camera cannot be framed; treat it as very near instead of dividing by zero.
      scale[i] = focal / Math.max(0.5, distance - toward[i])
      const x = across[i] * scale[i] + width / 2
      const y = -upward[i] * scale[i] + height / 2
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
    const loX = bounds.left - left - RANGE_PAD_PX
    const hiX = bounds.right - right + RANGE_PAD_PX
    const loY = bounds.top - top - RANGE_PAD_PX
    const hiY = bounds.bottom - bottom + RANGE_PAD_PX
    if (loX > hiX || loY > hiY) return null
    const metresPerPx = distance / focal
    let best: Placement | null = null
    for (let dy = loY; dy <= hiY; dy += stepPx) {
      const lift = dy * metresPerPx
      for (let dx = loX; dx <= hiX; dx += stepPx) {
        const side = -dx * metresPerPx
        let ok = true
        let uL = Infinity
        let uR = -Infinity
        let uT = Infinity
        let uB = -Infinity
        for (let b = 0; b < boxes && ok; b++) {
          let bL = Infinity
          let bR = -Infinity
          let bT = Infinity
          let bB = -Infinity
          for (let i = b * CORNERS_PER_BOX; i < (b + 1) * CORNERS_PER_BOX; i++) {
            const x = (across[i] - side) * scale[i] + width / 2
            const y = -(upward[i] - lift) * scale[i] + height / 2
            if (x < bL) bL = x
            if (x > bR) bR = x
            if (y < bT) bT = y
            if (y > bB) bB = y
          }
          if (bL < bounds.left || bR > bounds.right || bT < bounds.top || bB > bounds.bottom) ok = false
          for (let k = 0; k < blocks.length && ok; k++) {
            const o = blocks[k]
            if (bL < o.right && bR > o.left && bT < o.bottom && bB > o.top) ok = false
          }
          if (bL < uL) uL = bL
          if (bR > uR) uR = bR
          if (bT < uT) uT = bT
          if (bB > uB) uB = bB
        }
        if (!ok) continue
        const cost = ((uL + uR) / 2 - wantX) ** 2 + ((uT + uB) / 2 - wantY) ** 2
        if (!best || cost < best.cost) best = { side, lift, cost }
      }
    }
    return best
  }

  /** The nearest distance from which the subject fits, and where the camera then stands. */
  const nearest = (blocks: readonly Rect[]): { distance: number; at: Placement } | null => {
    let tooNear = MIN_DISTANCE
    for (let d = MIN_DISTANCE; d <= MAX_DISTANCE; d *= BACK_STEP) {
      const at = place(d, blocks, COARSE_PX)
      if (!at) {
        tooNear = d
        continue
      }
      let far = d
      let found = at
      for (let i = 0; i < REFINE_STEPS; i++) {
        const mid = (tooNear + far) / 2
        const closer = place(mid, blocks, COARSE_PX)
        if (closer) {
          far = mid
          found = closer
        } else {
          tooNear = mid
        }
      }
      return { distance: far, at: found }
    }
    return null
  }

  // With the cards in the way first; if the window is too small for that, clear of the window edge only.
  const fit = nearest(clear.blocks) ?? nearest([])
  let distance = FALLBACK_DISTANCE
  let side = 0
  let lift = 0
  if (fit) {
    const eased = fit.distance / framing.fill
    const settled = place(eased, clear.blocks, FINE_PX) ?? place(eased, [], FINE_PX)
    distance = settled ? eased : fit.distance
    side = (settled ?? fit.at).side
    lift = (settled ?? fit.at).lift
  }

  const eye: Vec3 = [
    centre[0] + basis.back[0] * distance + basis.right[0] * side + basis.up[0] * lift,
    centre[1] + basis.back[1] * distance + basis.right[1] * side + basis.up[1] * lift,
    centre[2] + basis.back[2] * distance + basis.right[2] * side + basis.up[2] * lift,
  ]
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

/** Seconds a move between two views takes, start to rest. */
export const GLIDE_SECONDS = 1.1
