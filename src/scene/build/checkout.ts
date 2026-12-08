/**
 * Three checkout counters with tills, the lane light poles (pole and empty
 * cup only: the lamp is live), and a bag credenza behind the cashiers.
 */
import { COUNTERS, COUNTER_SIZE } from '../../sim/layout'
import { COUNTER } from '../dims'
import { tone } from '../materials'
import { between, mulberry32, pick, seedFrom, type Rand } from '../rand'
import type { Batches } from './shell'

function till(b: Batches, x: number, z: number): void {
  const y = COUNTER.topY
  b.satin.rbox(0.24, 0.028, 0.2, 0.01, x, y + 0.014, z, tone.ink, undefined, 1)
  b.satin.cyl(0.014, 0.014, 0.2, x, y + 0.12, z, tone.ink, undefined, 8)
  // Screen leans back towards the cashier, who stands on the +x side.
  b.at(x + 0.01, y + 0.27, z, 0, () => {
    b.matte.rbox(0.03, 0.24, 0.34, 0.01, 0, 0, 0, tone.white, { rz: 0.26 }, 1)
    b.satin.box(0.004, 0.2, 0.3, 0.017, 0.004, 0, tone.ink, { rz: 0.26 })
  })
}

function cardReader(b: Batches, x: number, z: number): void {
  const y = COUNTER.topY
  b.satin.cyl(0.012, 0.016, 0.09, x, y + 0.045, z, tone.ink, undefined, 8)
  b.matte.rbox(0.085, 0.024, 0.15, 0.008, x, y + 0.1, z, tone.white, { rz: 0.5 }, 1)
}

/** A carrier bag standing on the credenza: paper, a gold seal, and two cord handles. Sizes and papers vary. */
function paperBag(b: Batches, rand: Rand, x: number, y: number, z: number, scale: number): number {
  const h = between(rand, 0.24, 0.4) * scale
  const w = between(rand, 0.2, 0.32) * scale
  const depth = between(rand, 0.085, 0.12)
  const draw = rand()
  const paper = draw < 0.5 ? tone.white : draw < 0.72 ? tone.stone : draw < 0.9 ? tone.maroon : tone.gold
  // Turned so the bag stands across the credenza and its seal faces the shopfront.
  b.at(x, y, z, Math.PI / 2 + between(rand, -0.16, 0.16), () => {
    b.matte.rbox(depth, h, w, 0.012, 0, h / 2, 0, paper, undefined, 1)
    b.satin.cyl(0.03, 0.03, 0.004, -depth / 2 - 0.002, h * 0.62, 0, paper === tone.gold ? tone.maroon : tone.gold, { rz: Math.PI / 2 }, 12)
    for (const side of [-1, 1]) {
      b.satin.rod(side * 0.02, h, -w * 0.2, side * 0.02, h + 0.07, 0, 0.004, tone.ink, 5)
      b.satin.rod(side * 0.02, h + 0.07, 0, side * 0.02, h, w * 0.2, 0.004, tone.ink, 5)
    }
  })
  return depth
}

/** Flat-packed bags and tissue lying in a pile. */
function flatPile(b: Batches, rand: Rand, x: number, y: number, z: number): void {
  let top = y
  const sheets = 3 + Math.floor(rand() * 5)
  for (let i = 0; i < sheets; i++) {
    const h = between(rand, 0.008, 0.016)
    const paper = pick(rand, [tone.white, tone.white, tone.stone, tone.maroon, tone.gold] as const)
    b.matte.box(0.3 * between(rand, 0.9, 1.04), h, 0.4 * between(rand, 0.9, 1.04), x + between(rand, -0.01, 0.01), top + h / 2, z + between(rand, -0.012, 0.012), paper, { ry: between(rand, -0.08, 0.08) })
    top += h
  }
}

/** Ribbon spools on a short upright spindle. */
function ribbonSpools(b: Batches, rand: Rand, x: number, y: number, z: number): void {
  b.satin.cyl(0.07, 0.08, 0.016, x, y + 0.008, z, tone.ink, undefined, 16)
  b.satin.cyl(0.008, 0.008, 0.3, x, y + 0.15, z, tone.ink, undefined, 6)
  let top = y + 0.02
  for (const ribbon of [tone.maroon, tone.gold, tone.white]) {
    const h = between(rand, 0.045, 0.07)
    b.matte.cyl(0.062, 0.062, h, x, top + h / 2, z, ribbon, undefined, 18)
    b.satin.cyl(0.07, 0.07, 0.004, x, top + h + 0.002, z, tone.stone, undefined, 18)
    top += h + 0.008
  }
}

function counter(b: Batches, index: number): void {
  const c = COUNTERS[index]
  const { w, d } = COUNTER_SIZE
  const kick = 0.07
  const bodyTop = COUNTER.bodyHeight
  b.at(c.x, 0, c.z, 0, () => {
    // Recessed ink kick: the shadow gap that makes the block float a finger above the floor.
    b.satin.box(w - 0.12, kick, d - 0.12, 0, kick / 2, 0, tone.ink)
    b.matte.rbox(w, bodyTop - kick, d, 0.022, 0, kick + (bodyTop - kick) / 2, 0, tone.white)
    b.satin.rbox(w + 0.06, COUNTER.topY - bodyTop, d + 0.06, 0.014, 0, (bodyTop + COUNTER.topY) / 2, 0, tone.inkTop)
    // Customer ledge for bags, on the side the shopper stands.
    b.matte.rbox(0.2, 0.03, d - 0.36, 0.01, -w / 2 - 0.09, 0.66, 0, tone.whiteTop, undefined, 1)
    b.satin.box(0.16, 0.012, 0.03, -w / 2 - 0.07, 0.64, -d / 2 + 0.26, tone.ink)
    b.satin.box(0.16, 0.012, 0.03, -w / 2 - 0.07, 0.64, d / 2 - 0.26, tone.ink)
    // Packing mat set into the top.
    b.matte.rbox(0.5, 0.008, 0.62, 0.003, -0.22, COUNTER.topY + 0.003, 0.34, tone.stone, undefined, 1)
    till(b, w / 2 - 0.2, -0.12)
    cardReader(b, -w / 2 + 0.13, -0.2)

    // Lane light pole: a slim rod on a collar, ending in a cup for the live lamp.
    const px = COUNTER.poleDx
    const pz = COUNTER.poleDz
    b.satin.cyl(0.034, 0.04, 0.03, px, COUNTER.topY + 0.015, pz, tone.ink, undefined, 12)
    b.satin.cyl(0.014, 0.014, COUNTER.poleTopY - COUNTER.topY - 0.03, px, (COUNTER.poleTopY + COUNTER.topY) / 2, pz, tone.ink, undefined, 8)
    b.satin.cyl(0.062, 0.03, 0.045, px, COUNTER.poleTopY - 0.04, pz, tone.ink, undefined, 16)
  })
}

function credenza(b: Batches): void {
  const rand = mulberry32(seedFrom('credenza'))
  const x = 14.76
  const z0 = -1.9
  const z1 = 4.7
  const depth = 0.44
  const h = 0.9
  const zc = (z0 + z1) / 2
  const len = z1 - z0
  b.satin.box(depth - 0.08, 0.06, len - 0.06, x, 0.03, zc, tone.ink)
  b.matte.rbox(depth, h - 0.06, len, 0.016, x, 0.06 + (h - 0.06) / 2, zc, tone.white)
  // White top over an ink shadow line: the counters keep the only ink tops in the store.
  b.satin.box(depth - 0.02, 0.012, len - 0.02, x, h + 0.006, zc, tone.ink)
  b.matte.rbox(depth + 0.03, 0.026, len + 0.03, 0.009, x, h + 0.025, zc, tone.whiteTop, undefined, 1)
  // Door reveals: thin ink lines down the front, one per bay.
  const bays = 6
  for (let i = 1; i < bays; i++) b.satin.box(0.004, h - 0.14, 0.008, x - depth / 2 - 0.001, 0.06 + (h - 0.06) / 2, z0 + (len / bays) * i, tone.ink)
  // Along the top, in no particular order: standing bags in ones to fours, flat piles, the ribbon spindle, and gaps.
  const top = h + 0.038
  let z = z0 + 0.28
  let spools = 0
  while (z < z1 - 0.3) {
    const draw = rand()
    if (draw < 0.14) {
      z += between(rand, 0.3, 0.7)
    } else if (draw < 0.32) {
      flatPile(b, rand, x, top, z + 0.2)
      z += 0.4 + between(rand, 0.18, 0.4)
    } else if (draw < 0.44 && spools < 2) {
      ribbonSpools(b, rand, x + between(rand, -0.04, 0.04), top, z + 0.08)
      spools++
      z += 0.16 + between(rand, 0.16, 0.36)
    } else {
      const cluster = 1 + Math.floor(rand() * 4)
      const scale = between(rand, 0.75, 1.15)
      for (let i = 0; i < cluster; i++) z += paperBag(b, rand, x + between(rand, -0.05, 0.05), top, z, scale * between(rand, 0.9, 1.08)) + 0.012
      z += between(rand, 0.2, 0.5)
    }
  }
}

export function buildCheckout(b: Batches): void {
  for (let i = 0; i < COUNTERS.length; i++) counter(b, i)
  credenza(b)
}
