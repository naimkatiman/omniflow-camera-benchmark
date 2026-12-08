/** Base slab, cut walls with their ink caps, and the gold thresholds. */
import { ExtrudeGeometry, Shape } from 'three'
import { ENTRANCE, EXIT, STORE } from '../../sim/layout'
import { SLAB, SLAB_RECT, WALL } from '../dims'
import type { LightAtlas } from '../bake/atlas'
import { color } from '../../theme/tokens'
import { unlit } from '../lighting'
import { tone } from '../materials'
import { GeoBatch } from './GeoBatch'
import { LineBatch } from './hairlines'

/**
 * The two paint finishes every builder writes into. A local frame opened here
 * applies to both, so an object mixing card and lacquer parts is placed once.
 */
export class Batches {
  /** Card, plaster and fabric. */
  readonly matte: GeoBatch
  /** Powder coat, lacquer and glass. */
  readonly satin: GeoBatch
  /** Ink lines on cut wall tops and cords, in store coordinates: these ignore the local frame of `at`. */
  readonly lines = new LineBatch()

  /** Both finishes unwrap into the one lightmap atlas, so a single baked texture serves the whole model. */
  constructor(atlas: LightAtlas | null = null) {
    this.matte = new GeoBatch(atlas)
    this.satin = new GeoBatch(atlas)
  }

  at(x: number, y: number, z: number, ry: number, build: () => void): void {
    this.matte.at(x, y, z, ry, () => this.satin.at(x, y, z, ry, build))
  }
}

/** Where the side walls start sloping down to the low shopfront. */
export const WALL_SLOPE_START_Z = 4.4

/** The ink line down the middle of every cut wall top: a hairline, since a box this thin broke into dashes. */
const capInk = unlit(color.ink)
/** Height of the line above the cut it lies on. */
const CAP_LIFT = 0.002
/** A quarter wider than the box it replaces: a hairline is feathered, and at the old width it read paler than the print. */
const CAP_WIDTH = WALL.capWidth * 1.25

/** One ink line along a level wall top at `height`, from (ax, az) to (bx, bz). */
export function capLine(b: Batches, ax: number, az: number, bx: number, bz: number, height: number): void {
  b.lines.flat(ax, height + CAP_LIFT, az, bx, height + CAP_LIFT, bz, CAP_WIDTH, capInk)
}

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number): Shape {
  const s = new Shape()
  s.moveTo(x0 + r, y0)
  s.lineTo(x1 - r, y0)
  s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x1, y1 - r)
  s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false)
  s.lineTo(x0 + r, y1)
  s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x0, y0 + r)
  s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

function slab(b: Batches): void {
  const bevel = 0.045
  // Drawn in plan with y standing in for -z, then laid flat.
  const shape = roundedRect(SLAB_RECT.x0 + bevel, -SLAB_RECT.z1 + bevel, SLAB_RECT.x1 - bevel, -SLAB_RECT.z0 - bevel, SLAB.cornerRadius - bevel)
  const geo = new ExtrudeGeometry(shape, {
    depth: SLAB.thickness - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 14,
  })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, SLAB.top - SLAB.thickness + bevel, 0)
  // Most of the slab top lies under the floor and the walls: it needs few lightmap texels.
  b.matte.lightmapWeight = 0.3
  b.matte.add(geo, 0, 0, 0, tone.whiteTop)
  b.matte.lightmapWeight = 1
  geo.dispose()
}

/** A side wall seen from the side: full height at the back, sloping to the shopfront height. */
function sideWall(b: Batches, xInner: number, outward: 1 | -1): void {
  const t = WALL.thickness
  const zBack = STORE.z0
  const zFront = STORE.z1 + t
  const profile = new Shape()
  // Shape x is store z, shape y is height.
  profile.moveTo(zBack, SLAB.top)
  profile.lineTo(zFront, SLAB.top)
  profile.lineTo(zFront, WALL.frontHeight)
  profile.lineTo(WALL_SLOPE_START_Z, WALL.height)
  profile.lineTo(zBack, WALL.height)
  profile.closePath()
  const geo = new ExtrudeGeometry(profile, { depth: t, bevelEnabled: false })
  // Extrusion runs along +z in shape space; turn it so it runs along store x.
  geo.rotateY(-Math.PI / 2)
  const xMid = xInner + (outward * t) / 2
  geo.translate(xMid + t / 2, 0, 0)
  b.matte.add(geo, 0, 0, 0, tone.white)
  geo.dispose()

  // The ink line runs down the middle of the cut. It starts where the back wall's line ends, so the two meet in a
  // square corner without sharing a face.
  const line = WALL.capWidth
  const zStart = zBack - t / 2 + line / 2
  capLine(b, xMid, zStart, xMid, WALL_SLOPE_START_Z, WALL.height)
  const zEnd = STORE.z1 + t / 2 + line / 2
  const fall = (WALL.height - WALL.frontHeight) / (zFront - WALL_SLOPE_START_Z)
  const run = zEnd - WALL_SLOPE_START_Z
  const drop = run * fall
  const pitch = Math.atan2(drop, run)
  // Lifted along the slope normal so the line sits on the cut, not in it.
  const up = CAP_LIFT * Math.cos(pitch)
  const out = CAP_LIFT * Math.sin(pitch)
  b.lines.flat(
    xMid, WALL.height + up, WALL_SLOPE_START_Z + out, xMid, WALL.height - drop + up, zEnd + out,
    CAP_WIDTH, capInk, 1, [0, Math.cos(pitch), Math.sin(pitch)],
  )
}

/** A wall along x. `lineX0` and `lineX1` let the ink line run on past the wall's own ends to meet a neighbour's. */
function straightWall(b: Batches, x0: number, x1: number, z0: number, z1: number, height: number, lineX0 = x0, lineX1 = x1): void {
  const h = height - SLAB.top
  b.matte.box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, SLAB.top + h / 2, (z0 + z1) / 2, tone.white)
  capLine(b, lineX0, (z0 + z1) / 2, lineX1, (z0 + z1) / 2, height)
}

function threshold(b: Batches, x0: number, x1: number): void {
  const t = WALL.thickness
  const h = 0.016
  b.satin.rbox(x1 - x0, h + 0.004, t, 0.006, (x0 + x1) / 2, h / 2 - 0.002, STORE.z1 + t / 2, tone.goldTop, undefined, 1)
}

export function buildShell(b: Batches): void {
  const t = WALL.thickness
  slab(b)
  // Centre lines of the two side walls: the back wall's ink line runs out to them, the shopfront's starts from them.
  const west = STORE.x0 - t / 2
  const east = STORE.x1 + t / 2
  const half = WALL.capWidth / 2
  straightWall(b, STORE.x0 - t, STORE.x1 + t, STORE.z0 - t, STORE.z0, WALL.height, west - half, east + half)
  sideWall(b, STORE.x0, -1)
  sideWall(b, STORE.x1, 1)
  // Shopfront in three runs, leaving the two door openings.
  straightWall(b, STORE.x0, ENTRANCE.x0, STORE.z1, STORE.z1 + t, WALL.frontHeight, west + half, ENTRANCE.x0)
  straightWall(b, ENTRANCE.x1, EXIT.x0, STORE.z1, STORE.z1 + t, WALL.frontHeight)
  straightWall(b, EXIT.x1, STORE.x1, STORE.z1, STORE.z1 + t, WALL.frontHeight, EXIT.x1, east - half)
  threshold(b, ENTRANCE.x0, ENTRANCE.x1)
  threshold(b, EXIT.x0, EXIT.x1)
}
