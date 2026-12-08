/**
 * Rails and tables from the floor plan, dressed with stock. Each fixture is
 * seeded from its own id, so it keeps its character between loads and no two
 * read as copies: frame style, stock mix, colour runs, gaps and toppers vary.
 */
import { RACKS, type RackDef } from '../../sim/layout'
import { tone } from '../materials'
import { between, chance, mulberry32, pick, seedFrom, type Rand } from '../rand'
import { foldedStack, garmentTone, hangAlongRail, hangFaceOut, type RailMix } from './garments'
import type { Batches } from './shell'

const POST = 0.034
export const RAIL_R = 0.016

type RailStyle = 'single' | 'double' | 'shelf'
/** Fixed spread of styles over the plan, so the variety is designed rather than left to luck. */
const RAIL_STYLE: Record<string, RailStyle> = {
  A1: 'single', A2: 'double', A3: 'shelf', A4: 'shelf', A5: 'single', A6: 'double',
  B1: 'double', B2: 'single', B3: 'shelf', B4: 'double',
}
const RAIL_MIX: Record<string, RailMix> = {
  A1: 'long', A2: 'tops', A3: 'mixed', A4: 'outer', A5: 'mixed', A6: 'tops',
  B1: 'tops', B2: 'long', B3: 'mixed', B4: 'outer',
}

/** Small gold card on a stem: the sale topper. No words, the colour says it. */
export function topper(b: Batches, x: number, y: number, z: number, ry: number): void {
  b.satin.cyl(0.006, 0.006, 0.2, x, y + 0.1, z, tone.ink, undefined, 5)
  b.at(x, y + 0.29, z, ry, () => {
    b.satin.rbox(0.26, 0.19, 0.014, 0.006, 0, 0, 0, tone.gold, undefined, 1)
    b.satin.box(0.2, 0.022, 0.003, 0, -0.045, 0.0085, tone.maroon)
    b.satin.box(0.2, 0.022, 0.003, 0, -0.045, -0.0085, tone.maroon)
  })
}

/** One end of a rail: a post on a floor bar, the classic garment rail foot. */
export function endFrame(b: Batches, x: number, depth: number, height: number): void {
  b.satin.rbox(POST, height, POST, 0.008, x, height / 2, 0, tone.ink, undefined, 1)
  b.satin.rbox(POST + 0.012, 0.03, depth, 0.008, x, 0.015, 0, tone.ink, undefined, 1)
  // Castor housings under the foot bar ends: tiny, but they catch a shadow.
  b.satin.cyl(0.022, 0.022, 0.012, x, 0.006, depth / 2 - 0.03, tone.ink, undefined, 8)
  b.satin.cyl(0.022, 0.022, 0.012, x, 0.006, -depth / 2 + 0.03, tone.ink, undefined, 8)
}

function railRack(b: Batches, rack: RackDef, rand: Rand): void {
  const style = RAIL_STYLE[rack.id] ?? pick(rand, ['single', 'double', 'shelf'] as const)
  const mix = RAIL_MIX[rack.id] ?? 'mixed'
  const half = rack.w / 2
  const depth = rack.d - 0.06
  const inset = 0.07
  const saleShare = rack.zone === 'A' ? 0.34 : 0.26
  const hang = { tagShare: saleShare, runLength: [3, 7] as [number, number], gapChance: between(rand, 0.03, 0.1) }
  // Racks are never set down perfectly square.
  const skew = between(rand, -0.035, 0.035)

  b.at(rack.x, 0, rack.z, skew, () => {
    if (style === 'single') {
      const top = between(rand, 1.56, 1.66)
      endFrame(b, -half + inset, depth, top + 0.03)
      endFrame(b, half - inset, depth, top + 0.03)
      b.satin.rod(-half + 0.01, top, 0, half - 0.01, top, 0, RAIL_R, tone.ink)
      b.satin.rod(-half + inset, 0.2, 0, half - inset, 0.2, 0, 0.011, tone.ink)
      hangAlongRail(b, rand, -half + inset + 0.05, half - inset - 0.05, top, { ...hang, mix, maxDrop: top - 0.26 })
      if (chance(rand, 0.7)) {
        const side = chance(rand, 0.5) ? 1 : -1
        // Waterfall arm past the end frame, pointing along the rail.
        b.satin.rod(side * (half - inset), top - 0.02, 0, side * (half + 0.24), top - 0.07, 0, 0.012, tone.ink)
        b.at(side * (half - inset), 0, 0, side === 1 ? 0 : Math.PI, () => hangFaceOut(b, rand, 0.04, top - 0.03, 0, 3, mix, top - 0.3))
      }
      topper(b, (chance(rand, 0.5) ? 1 : -1) * (half - inset), top + 0.03, 0, between(rand, -0.25, 0.25))
    } else if (style === 'double') {
      // Two tiers of short pieces: taller frame, denser silhouette.
      const top = between(rand, 1.84, 1.92)
      const mid = top - 0.88
      endFrame(b, -half + inset, depth, top + 0.03)
      endFrame(b, half - inset, depth, top + 0.03)
      b.satin.rod(-half + 0.01, top, 0, half - 0.01, top, 0, RAIL_R, tone.ink)
      b.satin.rod(-half + inset, mid, 0, half - inset, mid, 0, RAIL_R, tone.ink)
      hangAlongRail(b, rand, -half + inset + 0.05, half - inset - 0.05, top, { ...hang, mix: 'tops', maxDrop: 0.8 })
      hangAlongRail(b, rand, -half + inset + 0.05, half - inset - 0.05, mid, { ...hang, mix: mix === 'long' ? 'tops' : mix, maxDrop: mid - 0.18, gapChance: hang.gapChance + 0.05 })
      if (chance(rand, 0.5)) topper(b, 0, top + 0.016, 0, between(rand, -0.2, 0.2))
    } else {
      // Rail under a white shelf that carries folded stock.
      const top = between(rand, 1.46, 1.54)
      const shelfY = top + 0.2
      endFrame(b, -half + inset, depth, shelfY)
      endFrame(b, half - inset, depth, shelfY)
      b.satin.rod(-half + inset, top, 0, half - inset, top, 0, RAIL_R, tone.ink)
      b.satin.rod(-half + inset, 0.2, 0, half - inset, 0.2, 0, 0.011, tone.ink)
      b.matte.rbox(rack.w - 0.04, 0.036, 0.44, 0.012, 0, shelfY + 0.018, 0, tone.whiteTop, undefined, 1)
      hangAlongRail(b, rand, -half + inset + 0.05, half - inset - 0.05, top, { ...hang, mix, maxDrop: top - 0.26 })
      const slots = Math.floor((rack.w - 0.3) / 0.4)
      const start = -((slots - 1) * 0.4) / 2
      const signSlot = Math.floor(rand() * slots)
      for (let i = 0; i < slots; i++) {
        if (i === signSlot) {
          topper(b, start + i * 0.4, shelfY + 0.036, 0, between(rand, -0.3, 0.3))
          continue
        }
        if (chance(rand, 0.16)) continue
        foldedStack(b, rand, start + i * 0.4, shelfY + 0.036, between(rand, -0.03, 0.03), 1 + Math.floor(rand() * 4))
      }
    }
  })
}

function table(b: Batches, rack: RackDef, rand: Rand): void {
  const w = rack.w - 0.1
  const d = rack.d - 0.1
  const topY = 0.88
  const plinth = rack.id === 'A8'
  b.at(rack.x, 0, rack.z, between(rand, -0.03, 0.03), () => {
    if (plinth) {
      // Solid block on a recessed ink kick, with a raised centre tier.
      b.satin.box(w - 0.14, 0.07, d - 0.14, 0, 0.035, 0, tone.ink)
      b.matte.rbox(w, topY - 0.07, d, 0.02, 0, 0.07 + (topY - 0.07) / 2, 0, tone.white)
      b.matte.rbox(w * 0.42, 0.2, d * 0.5, 0.016, 0, topY + 0.1, 0, tone.white)
    } else {
      // Open frame with a lower shelf.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        b.satin.rbox(POST, topY - 0.04, POST, 0.008, sx * (w / 2 - 0.05), (topY - 0.04) / 2, sz * (d / 2 - 0.05), tone.ink, undefined, 1)
      }
      b.satin.rod(-w / 2 + 0.05, 0.3, -d / 2 + 0.05, w / 2 - 0.05, 0.3, -d / 2 + 0.05, 0.011, tone.ink)
      b.satin.rod(-w / 2 + 0.05, 0.3, d / 2 - 0.05, w / 2 - 0.05, 0.3, d / 2 - 0.05, 0.011, tone.ink)
      b.matte.rbox(w - 0.16, 0.03, d - 0.16, 0.01, 0, 0.325, 0, tone.white, undefined, 1)
      b.matte.rbox(w, 0.045, d, 0.016, 0, topY - 0.0225, 0, tone.whiteTop)
      const lower = Math.floor((w - 0.3) / 0.44)
      for (let i = 0; i < lower; i++) {
        if (chance(rand, 0.3)) continue
        foldedStack(b, rand, -((lower - 1) * 0.44) / 2 + i * 0.44, 0.34, between(rand, -0.12, 0.12), 2 + Math.floor(rand() * 4))
      }
    }

    const cols = Math.floor((w - 0.16) / 0.4)
    const rows = Math.floor((d - 0.12) / 0.34)
    const signCol = Math.floor(rand() * cols)
    const signRow = Math.floor(rand() * rows)
    for (let c = 0; c < cols; c++) {
      // A column shares a colour family, as on a real folded table.
      const family = garmentTone(rand)
      for (let r = 0; r < rows; r++) {
        const x = -((cols - 1) * 0.4) / 2 + c * 0.4
        const z = -((rows - 1) * 0.34) / 2 + r * 0.34
        const onTier = plinth && Math.abs(x) < w * 0.21 + 0.16 && Math.abs(z) < d * 0.25 + 0.13
        const y = topY + (onTier ? 0.2 : 0)
        if (c === signCol && r === signRow) {
          topper(b, x, y, z, between(rand, -0.3, 0.3))
          continue
        }
        if (onTier && (Math.abs(x) > w * 0.21 - 0.16 || Math.abs(z) > d * 0.25 - 0.13)) continue
        if (chance(rand, 0.1)) continue
        foldedStack(b, rand, x, y, z, 2 + Math.floor(rand() * 5), family)
      }
    }
  })
}

/**
 * Low shelving against a wall, outside the zone rectangles so nobody walks
 * into it. It is what makes the far wall of zone B and the west wall of zone
 * A read as stocked from the overview.
 */
function wallUnit(b: Batches, rand: Rand, x: number, z: number, length: number, ry: number): void {
  const depth = 0.42
  const height = 1.18
  const bays = Math.round(length / 1.25)
  const bay = length / bays
  b.at(x, 0, z, ry, () => {
    b.satin.box(length - 0.04, 0.06, depth - 0.06, 0, 0.03, 0, tone.ink)
    b.matte.box(length, height - 0.06, 0.03, 0, 0.06 + (height - 0.06) / 2, -depth / 2 + 0.015, tone.white)
    for (let i = 0; i <= bays; i++) {
      b.matte.box(0.03, height - 0.06, depth, -length / 2 + i * bay, 0.06 + (height - 0.06) / 2, 0, tone.white)
    }
    const shelves = [0.06, 0.44, 0.82, height]
    for (const y of shelves) b.matte.box(length, 0.028, depth, 0, y + 0.014, 0, tone.whiteTop)
    for (let i = 0; i < bays; i++) {
      const cx = -length / 2 + (i + 0.5) * bay
      const perShelf = Math.floor((bay - 0.1) / 0.37)
      shelves.forEach((y, level) => {
        const family = garmentTone(rand)
        for (let s = 0; s < perShelf; s++) {
          if (chance(rand, level === 3 ? 0.35 : 0.14)) continue
          const maxLayers = level === 3 ? 4 : 6
          foldedStack(b, rand, cx - ((perShelf - 1) * 0.37) / 2 + s * 0.37, y + 0.028, 0.02, 2 + Math.floor(rand() * (maxLayers - 1)), family, 0.31, 0.3)
        }
      })
      if (chance(rand, 0.4)) topper(b, cx + between(rand, -0.2, 0.2), height + 0.028, -0.08, between(rand, -0.2, 0.2))
    }
  })
}

export function buildRacks(b: Batches): void {
  for (const rack of RACKS) {
    const rand = mulberry32(seedFrom(rack.id))
    if (rack.kind === 'rail') railRack(b, rack, rand)
    else table(b, rack, rand)
  }
  // West wall of zone A faces east; north wall of zone B faces south.
  wallUnit(b, mulberry32(seedFrom('wall-A')), -14.79, 0.8, 6.4, Math.PI / 2)
  wallUnit(b, mulberry32(seedFrom('wall-B')), 4.75, -9.79, 7.6, 0)
}
