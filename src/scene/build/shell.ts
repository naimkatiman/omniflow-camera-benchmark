/** Base slab, cut walls with their ink caps, and the gold thresholds. */
import { ExtrudeGeometry, Shape } from 'three'
import { ENTRANCE, EXIT, STORE } from '../../sim/layout'
import { SLAB, SLAB_RECT, WALL } from '../dims'
import type { LightAtlas } from '../bake/atlas'
import { tone } from '../materials'
import { GeoBatch } from './GeoBatch'

/**
 * The two paint finishes every builder writes into. A local frame opened here
 * applies to both, so an object mixing card and lacquer parts is placed once.
 */
export class Batches {
  /** Card, plaster and fabric. */
  readonly matte: GeoBatch
  /** Powder coat, lacquer and glass. */
  readonly satin: GeoBatch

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

  const cap = WALL.cap
  b.satin.box(t, cap, WALL_SLOPE_START_Z - zBack, xMid, WALL.height + cap / 2, (zBack + WALL_SLOPE_START_Z) / 2, tone.inkTop)
  const run = zFront - WALL_SLOPE_START_Z
  const drop = WALL.height - WALL.frontHeight
  const length = Math.hypot(run, drop)
  const pitch = Math.atan2(drop, run)
  // Lifted along the slope normal so the cap sits on the cut, not in it.
  b.satin.box(
    t, cap, length,
    xMid, (WALL.height + WALL.frontHeight) / 2 + (cap / 2) * Math.cos(pitch), (WALL_SLOPE_START_Z + zFront) / 2 + (cap / 2) * Math.sin(pitch),
    tone.inkTop, { rx: pitch },
  )
}

function straightWall(b: Batches, x0: number, x1: number, z0: number, z1: number, height: number): void {
  const cap = WALL.cap
  const h = height - SLAB.top
  b.matte.box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, SLAB.top + h / 2, (z0 + z1) / 2, tone.white)
  b.satin.box(x1 - x0, cap, z1 - z0, (x0 + x1) / 2, height + cap / 2, (z0 + z1) / 2, tone.inkTop)
}

function threshold(b: Batches, x0: number, x1: number): void {
  const t = WALL.thickness
  const h = 0.016
  b.satin.rbox(x1 - x0, h + 0.004, t, 0.006, (x0 + x1) / 2, h / 2 - 0.002, STORE.z1 + t / 2, tone.goldTop, undefined, 1)
}

export function buildShell(b: Batches): void {
  const t = WALL.thickness
  slab(b)
  straightWall(b, STORE.x0 - t, STORE.x1 + t, STORE.z0 - t, STORE.z0, WALL.height)
  sideWall(b, STORE.x0, -1)
  sideWall(b, STORE.x1, 1)
  // Shopfront in three runs, leaving the two door openings.
  straightWall(b, STORE.x0, ENTRANCE.x0, STORE.z1, STORE.z1 + t, WALL.frontHeight)
  straightWall(b, ENTRANCE.x1, EXIT.x0, STORE.z1, STORE.z1 + t, WALL.frontHeight)
  straightWall(b, EXIT.x1, STORE.x1, STORE.z1, STORE.z1 + t, WALL.frontHeight)
  threshold(b, ENTRANCE.x0, ENTRANCE.x1)
  threshold(b, EXIT.x0, EXIT.x1)
}
