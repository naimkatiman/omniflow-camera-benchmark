/**
 * Clothes as a model maker would cut them: soft slabs with a silhouette, hung
 * on a hook or folded into stacks. Four cuts, each stretched a little per
 * piece so no two neighbours match.
 */
import { ExtrudeGeometry, Shape, type BufferGeometry, type Color } from 'three'
import { garmentTones, garmentWeights, tone } from '../materials'
import { between, chance, type Rand } from '../rand'
import type { Batches } from './shell'

type Cut = 'top' | 'dress' | 'jacket' | 'trousers'

interface CutSpec { geo: BufferGeometry; width: number; length: number; thickness: number }

/** Outline of half a garment, mirrored. Origin is the hanger neck, y runs down the body. */
function silhouette(points: [number, number][]): Shape {
  const s = new Shape()
  s.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1])
  for (let i = points.length - 1; i >= 0; i--) s.lineTo(-points[i][0], points[i][1])
  s.closePath()
  return s
}

/** Below the shoulder a hanging piece thins to this share of its thickness at the hem: cloth, not card. */
const HEM_THICKNESS = 0.42
/** The hanger holds the cloth apart down to here, metres below the neck. */
const SHOULDER_DROP = 0.07

function cut(points: [number, number][], thickness: number): CutSpec {
  const bevel = Math.min(0.014, thickness * 0.3)
  const length = -Math.min(...points.map((p) => p[1]))
  const extruded = new ExtrudeGeometry(silhouette(points), {
    depth: thickness - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1,
  })
  extruded.translate(0, 0, -(thickness - bevel * 2) / 2)
  const geo = extruded.index ? extruded.toNonIndexed() : extruded
  if (geo !== extruded) extruded.dispose()
  // Full thickness over the hanger, then the cloth falls together: seen along a rail the pieces part towards the hem.
  const position = geo.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    const below = Math.min(Math.max((-position.getY(i) - SHOULDER_DROP) / (length - SHOULDER_DROP), 0), 1)
    position.setZ(i, position.getZ(i) * (1 - (1 - HEM_THICKNESS) * Math.sqrt(below)))
  }
  geo.computeVertexNormals()
  const width = Math.max(...points.map((p) => p[0])) * 2
  return { geo, width, length, thickness }
}

const CUTS: Record<Cut, CutSpec> = {
  // Short sleeves stepping in to the body.
  top: cut([[0.045, 0], [0.2, -0.055], [0.215, -0.2], [0.168, -0.215], [0.172, -0.66]], 0.05),
  // Narrow shoulder, waist, hem flaring out.
  dress: cut([[0.04, 0], [0.165, -0.05], [0.15, -0.3], [0.128, -0.42], [0.2, -1.06]], 0.045),
  // Boxy and thicker.
  jacket: cut([[0.05, 0], [0.225, -0.06], [0.232, -0.52], [0.205, -0.535], [0.205, -0.8]], 0.075),
  // Folded over the hanger bar.
  trousers: cut([[0.13, -0.02], [0.135, -0.2], [0.125, -0.9]], 0.055),
}

const MIX: Record<'tops' | 'mixed' | 'long' | 'outer', [Cut, number][]> = {
  tops: [['top', 0.8], ['jacket', 0.2]],
  mixed: [['top', 0.45], ['dress', 0.2], ['jacket', 0.15], ['trousers', 0.2]],
  long: [['dress', 0.6], ['trousers', 0.25], ['top', 0.15]],
  outer: [['jacket', 0.65], ['top', 0.2], ['trousers', 0.15]],
}
export type RailMix = keyof typeof MIX

function weighted<T>(rand: Rand, items: readonly T[], weights: readonly number[]): T {
  let roll = rand() * weights.reduce((a, w) => a + w, 0)
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return items[i]
  }
  return items[items.length - 1]
}

export function garmentTone(rand: Rand): Color {
  return weighted(rand, garmentTones, garmentWeights)
}

export interface HangOptions {
  mix: RailMix
  /** Longest garment that fits under this rail, metres. */
  maxDrop: number
  /** Share of pieces carrying a small gold sale tag. */
  tagShare: number
  /** How often the tone changes: merchandisers hang in colour runs. */
  runLength: [number, number]
  /** Chance of a gap where pieces have been taken. */
  gapChance: number
}

/**
 * Hangs garments along a rail that runs on the local x axis from x0 to x1 at
 * height `railY`. Pieces hang across the rail, shoulder to shoulder.
 */
export function hangAlongRail(b: Batches, rand: Rand, x0: number, x1: number, railY: number, o: HangOptions): void {
  const hook = 0.075
  let x = x0 + between(rand, 0.02, 0.07)
  let runLeft = 0
  let runTone = garmentTone(rand)
  while (x < x1 - 0.04) {
    if (chance(rand, o.gapChance)) {
      x += between(rand, 0.22, 0.5)
      continue
    }
    if (runLeft <= 0) {
      runTone = garmentTone(rand)
      runLeft = Math.round(between(rand, o.runLength[0], o.runLength[1]))
    }
    runLeft--
    const spec = CUTS[weighted(rand, MIX[o.mix].map((m) => m[0]), MIX[o.mix].map((m) => m[1]))]
    const sx = between(rand, 0.88, 1.12)
    const sz = between(rand, 0.75, 1.2)
    const sy = Math.min(between(rand, 0.8, 1.2), (o.maxDrop - hook) / spec.length)
    const step = spec.thickness * sz + between(rand, 0.022, 0.06)
    x += step / 2
    if (x > x1 - 0.02) break
    // Across the rail, with a little swing and twist as if just touched; now and then one is left half turned.
    const yaw = Math.PI / 2 + (chance(rand, 0.12) ? between(rand, 0.3, 0.55) * (chance(rand, 0.5) ? 1 : -1) : between(rand, -0.2, 0.2))
    const swing = between(rand, -0.06, 0.06)
    // Hangers are not all one make: the neck sits a centimetre or two higher or lower.
    const neck = hook + between(rand, -0.012, 0.018)
    // A stray piece inside a run keeps the eye from reading the run as one block.
    const piece = chance(rand, 0.14) ? garmentTone(rand) : runTone
    b.matte.add(spec.geo, x, railY - neck, between(rand, -0.012, 0.012), piece, { ry: yaw, rz: swing }, sx, sy, sz)
    b.satin.cyl(0.007, 0.007, neck + 0.02, x, railY - neck / 2 + 0.01, 0, tone.ink, undefined, 5)
    if (chance(rand, o.tagShare)) {
      const side = chance(rand, 0.5) ? 1 : -1
      b.satin.box(0.004, 0.085, 0.055, x + (spec.thickness * sz) / 2 + 0.004, railY - hook - 0.3 * sy, side * spec.width * sx * 0.3, tone.gold, { rx: between(rand, -0.2, 0.2) })
    }
    x += step / 2
  }
}

/**
 * A piece shown face out is seen flat on, with nothing beside it to say it is cloth. It is cut twice as thick as one
 * on a rail: a garment on a shaped display hanger, front and back held apart.
 */
const FACE_OUT = { thickness: 2.1, step: 0.105 }

/** One garment shown face out on a waterfall arm that points along local +x from (x, railY, z). */
export function hangFaceOut(b: Batches, rand: Rand, x: number, railY: number, z: number, count: number, mix: RailMix, maxDrop: number): void {
  const piece = garmentTone(rand)
  for (let i = 0; i < count; i++) {
    const spec = CUTS[weighted(rand, MIX[mix].map((m) => m[0]), MIX[mix].map((m) => m[1]))]
    const sy = Math.min(between(rand, 0.9, 1.1), (maxDrop - 0.075) / spec.length)
    const px = x + 0.07 + i * FACE_OUT.step
    const neckY = railY - 0.075 - i * 0.012
    b.matte.add(spec.geo, px, neckY, z, piece, { ry: Math.PI / 2 + between(rand, -0.05, 0.05) }, 1, sy, FACE_OUT.thickness)
    b.satin.cyl(0.007, 0.007, 0.09, px, railY - 0.03 - i * 0.012, z, tone.ink, undefined, 5)
  }
}

/**
 * One piece on a peg: flat against a wall, the hanger neck at (x, y, z), its face turned by `ry` (0 faces +z).
 * Returns nothing; the peg itself belongs to whoever built the wall.
 */
export function hangOnPeg(b: Batches, rand: Rand, x: number, y: number, z: number, ry: number, maxDrop: number): void {
  const spec = CUTS[weighted(rand, MIX.mixed.map((m) => m[0]), MIX.mixed.map((m) => m[1]))]
  const sy = Math.min(between(rand, 0.9, 1.1), maxDrop / spec.length)
  b.matte.add(spec.geo, x, y, z, garmentTone(rand), { ry: ry + between(rand, -0.06, 0.06), rz: between(rand, -0.04, 0.04) }, 0.92, sy, 0.8)
}

/**
 * A pile of folded pieces with its base centred on (x, y, z). Each layer is
 * nudged and turned by a few degrees, the way a tidy pile settles.
 */
export function foldedStack(b: Batches, rand: Rand, x: number, y: number, z: number, layers: number, base?: Color, w = 0.32, d = 0.26): void {
  const family = base ?? garmentTone(rand)
  let top = y
  for (let i = 0; i < layers; i++) {
    const h = between(rand, 0.03, 0.046)
    const piece = chance(rand, 0.2) ? garmentTone(rand) : family
    b.matte.rbox(
      w * between(rand, 0.93, 1.03), h, d * between(rand, 0.93, 1.03), Math.min(0.013, h * 0.42),
      x + between(rand, -0.012, 0.012), top + h / 2, z + between(rand, -0.012, 0.012),
      piece, { ry: between(rand, -0.07, 0.07) }, 1,
    )
    top += h
  }
}
