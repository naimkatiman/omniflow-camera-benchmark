/**
 * What a pill, its line and a staff tag must not cover, as boxes on screen.
 * Signs and screens are the things the interface talks about, so they are
 * hard limits. People and the floor marks that carry meaning (a dispatch
 * route, the chevrons to zone B, the queue standing in the walkway) are
 * soft: a seat that covers fewer of them wins. Projected once a frame per
 * store model and read by every pill of that model.
 */
import { Vector3, type Camera, type Matrix4 } from 'three'
import { CHECKOUT_SCREEN, FITTING_DISPLAY, QUEUE_PATH_LINE, SALE_SIGN, STORE, WALKWAY } from '../../sim/layout'
import type { Snapshot } from '../../sim/types'
import type { Arm } from '../../state/store'
import { BANNER, PRIVACY_BOARD } from '../build/fixtures'
import { MAX_POLY, hullInto } from './gaugeGeom'
import { GUIDE_PATH, PROP } from './shared'
import type { StaffPose } from './staffPose'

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

const PERSON_HEIGHT_M = 1.78
/** A standing person is about this wide for every unit of height on screen. */
const PERSON_ASPECT = 0.34
/** Weight of a person in the soft list. Floor marks weigh more, so a weight of exactly this much is a person. */
export const WEIGHT_PERSON = 1
const WEIGHT_MARK = 1.5
const MARK_STEP_M = 0.8
const MARK_HALF_PX = 9
const MAX_SOFT = 420

export interface Obstacles {
  /** left, top, right, bottom for each prop that is in front of the camera. */
  props: Float32Array
  propN: number
  /** left, top, right, bottom, weight. */
  soft: Float32Array
  softN: number
  /** Outline of this store's floor on screen, as x, y pairs, and when it was last projected (performance.now). */
  floor: Float32Array
  floorN: number
  floorAt: number
}

function create(): Obstacles {
  return {
    props: new Float32Array(PROP_BOXES.length * 4), propN: 0, soft: new Float32Array(MAX_SOFT * 5), softN: 0,
    floor: new Float32Array(MAX_POLY * 2), floorN: 0, floorAt: -Infinity,
  }
}

const BY_ARM: Record<Arm, Obstacles> = { main: create(), shadow: create() }

export function obstaclesOf(arm: Arm): Obstacles {
  return BY_ARM[arm]
}

const corners = new Float32Array(8)

const v = new Vector3()
const screen = { x: 0, y: 0, ok: false }

function project(x: number, y: number, z: number, world: Matrix4, camera: Camera, width: number, height: number): void {
  v.set(x, y, z).applyMatrix4(world).project(camera)
  screen.ok = v.z > -1 && v.z < 1
  screen.x = (v.x * 0.5 + 0.5) * width
  screen.y = (-v.y * 0.5 + 0.5) * height
}

function addPerson(o: Obstacles, x: number, z: number, world: Matrix4, camera: Camera, width: number, height: number): void {
  if (o.softN >= MAX_SOFT) return
  project(x, 0, z, world, camera, width, height)
  if (!screen.ok) return
  const fx = screen.x
  const fy = screen.y
  project(x, PERSON_HEIGHT_M, z, world, camera, width, height)
  if (!screen.ok) return
  const half = (Math.abs(fy - screen.y) * PERSON_ASPECT) / 2 + 1
  const at = o.softN++ * 5
  o.soft[at] = Math.min(fx, screen.x) - half
  o.soft[at + 1] = Math.min(fy, screen.y)
  o.soft[at + 2] = Math.max(fx, screen.x) + half
  o.soft[at + 3] = Math.max(fy, screen.y)
  o.soft[at + 4] = WEIGHT_PERSON
}

/** Marks along a path on the floor, one small box every MARK_STEP_M. */
function addPath(
  o: Obstacles, path: readonly (readonly [number, number])[], fromX: number, fromZ: number, startAt: number,
  world: Matrix4, camera: Camera, width: number, height: number,
): void {
  let px = fromX
  let pz = fromZ
  for (let i = startAt; i < path.length; i++) {
    const [qx, qz] = path[i]
    const steps = Math.max(1, Math.ceil(Math.hypot(qx - px, qz - pz) / MARK_STEP_M))
    for (let s = 1; s <= steps && o.softN < MAX_SOFT; s++) {
      project(px + ((qx - px) * s) / steps, 0, pz + ((qz - pz) * s) / steps, world, camera, width, height)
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

const SPILL_PATH: readonly (readonly [number, number])[] = [[QUEUE_PATH_LINE[0][0], WALKWAY.z1]]

/**
 * Projects everything for one store model. world is the matrix of the group
 * the model is drawn in; staff is where its staff figures are drawn.
 */
export function updateObstacles(
  arm: Arm, camera: Camera, size: { width: number; height: number }, world: Matrix4, snap: Snapshot, staff: StaffPose,
): void {
  const o = BY_ARM[arm]
  const { width, height } = size
  let floorSeen = true
  for (let c = 0; c < 4 && floorSeen; c++) {
    project(c & 1 ? STORE.x1 : STORE.x0, 0, c & 2 ? STORE.z1 : STORE.z0, world, camera, width, height)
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
      project(box[c & 1], box[4 + ((c >> 2) & 1)], box[2 + ((c >> 1) & 1)], world, camera, width, height)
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

  o.softN = 0
  const sh = snap.shoppers
  for (let i = 0; i < sh.count; i++) addPerson(o, sh.x[i], sh.z[i], world, camera, width, height)
  const staffN = Math.min(snap.staff.length, staff.x.length)
  for (let i = 0; i < staffN; i++) {
    addPerson(o, staff.x[i], staff.z[i], world, camera, width, height)
    const s = snap.staff[i]
    if (arm === 'main' && s.taskState !== 'working' && s.route.length > 0) addPath(o, s.route, staff.x[i], staff.z[i], 0, world, camera, width, height)
  }
  if (snap.sign.active) addPath(o, GUIDE_PATH, GUIDE_PATH[0][0], GUIDE_PATH[0][1], 1, world, camera, width, height)
  // The stretch of walkway the checkout line stands in, with its hatch and its measurement.
  if (snap.checkout.spill > 0) addPath(o, SPILL_PATH, QUEUE_PATH_LINE[0][0], WALKWAY.z0, 0, world, camera, width, height)
}
