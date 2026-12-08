/**
 * Free-standing things: display posts, the privacy notice totem, sensors, the
 * 5G mast, staff lockers, and the rigging the festive
 * ornaments hang from. Screens, lamps and ornaments themselves are elsewhere.
 */
import {
  CAMERA_NODES, CHECKOUT_SCREEN, ENTRANCE, ENTRANCE_SENSOR, FITTING_DISPLAY, PRIVACY_NOTICE, SALE_SIGN, STORE, type Pt,
} from '../../sim/layout'
import { CAMERA_PUCK_Y, CEILING_Y, COUNTER_BAR_Y, FESTIVE, STAND, WALL } from '../dims'
import { tone } from '../materials'
import type { GeoBatch } from './GeoBatch'
import type { Batches } from './shell'

/** The notice board face, for the text that is laid over it. Local frame: origin at board centre, +z out of the face. */
export const PRIVACY_BOARD = {
  x: PRIVACY_NOTICE[0],
  z: PRIVACY_NOTICE[1],
  /** Turned a little towards people coming in through the entrance. */
  ry: -0.2,
  width: 1.2,
  height: 1.76,
  centreY: 1.12,
  thickness: 0.05,
} as const

/** Cloth of the sale banner above the back wall of zone B. */
export const BANNER = {
  x: 4.75,
  z: STORE.z0 - WALL.thickness / 2,
  width: 5.4,
  height: 1.12,
  centreY: 2.62,
} as const

/** Top of the 5G mast on the back wall. */
export const MAST_TOP: [number, number, number] = [13.4, 3.62, STORE.z0 - WALL.thickness / 2]

/** Height of an ornament thread at x: a shallow hang between the two end bars. */
export function threadY(x: number): number {
  const mid = (FESTIVE.x0 + FESTIVE.x1) / 2
  const half = (FESTIVE.x1 - FESTIVE.x0) / 2
  const u = (x - mid) / half
  return FESTIVE.postHeight - 0.03 - FESTIVE.sag * (1 - u * u)
}

function stand(b: Batches, at: Pt): void {
  const [x, z] = at
  b.satin.cyl(STAND.baseRadius - 0.03, STAND.baseRadius, 0.022, x, 0.011, z, tone.ink, undefined, 28)
  b.satin.cyl(STAND.postRadius, STAND.postRadius, STAND.postTop - 0.02, x, 0.02 + (STAND.postTop - 0.02) / 2, z, tone.ink, undefined, 10)
  b.satin.cyl(0.04, 0.04, 0.05, x, STAND.postTop - 0.025, z, tone.ink, undefined, 12)
}

function privacyTotem(b: Batches): void {
  const p = PRIVACY_BOARD
  b.at(p.x, 0, p.z, p.ry, () => {
    b.satin.rbox(p.width * 0.86, 0.03, 0.46, 0.01, 0, 0.015, 0, tone.ink, undefined, 1)
    b.satin.box(0.04, p.centreY - p.height / 2, 0.04, -p.width * 0.3, (p.centreY - p.height / 2) / 2, 0, tone.ink)
    b.satin.box(0.04, p.centreY - p.height / 2, 0.04, p.width * 0.3, (p.centreY - p.height / 2) / 2, 0, tone.ink)
    b.matte.rbox(p.width, p.height, p.thickness, 0.014, 0, p.centreY, 0, tone.white, undefined, 1)
    // Ink back, so the board reads as a made object from behind too.
    b.satin.box(p.width - 0.03, p.height - 0.03, 0.006, 0, p.centreY, -p.thickness / 2 - 0.002, tone.ink)
  })
}

function cameraPucks(b: Batches): void {
  for (const node of CAMERA_NODES) {
    // The fitting zone is counted from its lane; it never gets a device.
    if (node.area === 'C') continue
    b.matte.cyl(0.075, 0.075, 0.014, node.x, CEILING_Y - 0.007, node.z, tone.white, undefined, 16)
    b.satin.cyl(0.008, 0.008, CEILING_Y - CAMERA_PUCK_Y - 0.03, node.x, (CEILING_Y + CAMERA_PUCK_Y + 0.03) / 2, node.z, tone.ink, undefined, 6)
    b.matte.cyl(0.15, 0.165, 0.07, node.x, CAMERA_PUCK_Y, node.z, tone.white, undefined, 24)
    b.satin.cyl(0.165, 0.165, 0.008, node.x, CAMERA_PUCK_Y - 0.039, node.z, tone.ink, undefined, 24)
    b.satin.ball(0.06, node.x, CAMERA_PUCK_Y - 0.043, node.z, tone.ink, 1, 0.6, 1)
  }
}

function entranceCounter(b: Batches): void {
  const z = ENTRANCE_SENSOR[1]
  const x0 = ENTRANCE.x0 + 0.06
  const x1 = ENTRANCE.x1 - 0.06
  const barH = 0.075
  for (const x of [x0, x1]) {
    b.satin.cyl(0.07, 0.085, 0.018, x, 0.009, z, tone.ink, undefined, 16)
    b.satin.cyl(0.02, 0.02, COUNTER_BAR_Y + barH, x, (COUNTER_BAR_Y + barH) / 2, z, tone.ink, undefined, 10)
  }
  b.matte.rbox(x1 - x0 + 0.1, barH, 0.13, 0.016, (x0 + x1) / 2, COUNTER_BAR_Y + barH / 2, z, tone.white, undefined, 1)
  // Sensor windows on the underside, evenly across the opening.
  for (let i = 0; i < 4; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / 4
    b.satin.box(0.32, 0.006, 0.07, x, COUNTER_BAR_Y - 0.002, z, tone.ink)
  }
}

function mast(b: Batches): void {
  const [x, top, z] = MAST_TOP
  const foot = WALL.height + WALL.cap
  b.matte.rbox(0.3, 0.16, 0.2, 0.02, x, foot + 0.08, z, tone.white, undefined, 1)
  b.satin.cyl(0.018, 0.022, top - foot - 0.16, x, (top + foot + 0.16) / 2, z, tone.ink, undefined, 10)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    b.matte.rbox(0.13, 0.46, 0.045, 0.014, x + Math.sin(a) * 0.1, top - 0.36, z + Math.cos(a) * 0.1, tone.white, { ry: a }, 1)
  }
  b.satin.ball(0.034, x, top + 0.01, z, tone.system)
}

function staffCorner(b: Batches): void {
  const x0 = 11.4
  const x1 = 14.8
  const depth = 0.44
  const h = 1.22
  const zc = STORE.z0 + depth / 2
  b.satin.box(x1 - x0 - 0.06, 0.06, depth - 0.08, (x0 + x1) / 2, 0.03, zc, tone.ink)
  b.matte.rbox(x1 - x0, h - 0.06, depth, 0.014, (x0 + x1) / 2, 0.06 + (h - 0.06) / 2, zc, tone.white)
  const doors = 7
  const dw = (x1 - x0) / doors
  for (let i = 0; i < doors; i++) {
    if (i > 0) b.satin.box(0.008, h - 0.16, 0.004, x0 + i * dw, 0.06 + (h - 0.06) / 2, zc + depth / 2 + 0.001, tone.ink)
    b.satin.box(0.012, 0.1, 0.014, x0 + (i + 0.82) * dw, 0.78, zc + depth / 2 + 0.007, tone.ink)
    // Vent slots near the top of each door.
    for (let s = 0; s < 3; s++) b.satin.box(dw * 0.42, 0.008, 0.003, x0 + (i + 0.5) * dw, 1.02 + s * 0.035, zc + depth / 2 + 0.001, tone.ink)
  }
  // Bench in front, clear of the staff break point.
  const bx = 13.0
  const bz = STORE.z0 + 0.82
  b.matte.rbox(2.3, 0.05, 0.34, 0.014, bx, 0.455, bz, tone.whiteTop, undefined, 1)
  for (const sx of [-1, 1]) {
    b.satin.box(0.03, 0.43, 0.03, bx + sx * 1.02, 0.215, bz - 0.12, tone.ink)
    b.satin.box(0.03, 0.43, 0.03, bx + sx * 1.02, 0.215, bz + 0.12, tone.ink)
  }
}

function festiveRigging(b: Batches, fine: GeoBatch): void {
  const { x0, x1, zNorth, zSouth, postHeight, rows } = FESTIVE
  const barY = postHeight - 0.03
  const brace = 0.42
  for (const x of [x0, x1]) {
    // A goal frame at each end: two posts on weighted feet, a cross bar, and a knee brace in each corner.
    for (const z of [zNorth, zSouth]) {
      const inward = z === zNorth ? 1 : -1
      b.satin.cyl(0.15, 0.19, 0.03, x, 0.015, z, tone.ink, undefined, 24)
      b.satin.cyl(0.04, 0.05, 0.09, x, 0.075, z, tone.ink, undefined, 12)
      b.satin.cyl(0.022, 0.028, postHeight, x, postHeight / 2, z, tone.ink, undefined, 10)
      b.satin.ball(0.038, x, postHeight + 0.012, z, tone.gold)
      fine.rod(x, barY - brace, z, x, barY, z + inward * brace, 0.011, tone.ink, 6)
    }
    b.satin.rod(x, barY, zNorth, x, barY, zSouth, 0.017, tone.ink)
    // A gold eye on the bar where each thread is tied off.
    for (const z of rows) b.satin.ball(0.026, x, barY, z, tone.gold)
  }
  const steps = 30
  for (const z of rows) {
    for (let i = 0; i < steps; i++) {
      const ax = x0 + ((x1 - x0) * i) / steps
      const bx = x0 + ((x1 - x0) * (i + 1)) / steps
      fine.rod(ax, threadY(ax), z, bx, threadY(bx), z, 0.011, tone.ink, 5)
    }
  }
}

function bannerFrame(b: Batches): void {
  const top = BANNER.centreY + BANNER.height / 2 + 0.07
  const foot = WALL.height + WALL.cap
  for (const sx of [-1, 1]) {
    const x = BANNER.x + sx * (BANNER.width / 2 + 0.07)
    b.satin.cyl(0.05, 0.05, 0.03, x, foot + 0.015, BANNER.z, tone.ink, undefined, 12)
    b.satin.cyl(0.02, 0.02, top - foot, x, (top + foot) / 2, BANNER.z, tone.ink, undefined, 10)
    b.satin.ball(0.032, x, top + 0.01, BANNER.z, tone.gold)
  }
  b.satin.rod(BANNER.x - BANNER.width / 2 - 0.07, top - 0.05, BANNER.z, BANNER.x + BANNER.width / 2 + 0.07, top - 0.05, BANNER.z, 0.013, tone.ink)
}

/** `fine` takes the hairline parts: drawn like the rest, but too thin to cast a shadow that reads as anything but a stripe. */
export function buildFixtures(b: Batches, fine: GeoBatch): void {
  stand(b, SALE_SIGN)
  stand(b, FITTING_DISPLAY)
  stand(b, CHECKOUT_SCREEN)
  privacyTotem(b)
  cameraPucks(b)
  entranceCounter(b)
  mast(b)
  staffCorner(b)
  festiveRigging(b, fine)
  bannerFrame(b)
}
