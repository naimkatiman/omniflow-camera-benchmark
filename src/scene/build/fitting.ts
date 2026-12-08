/**
 * The eight fitting cubicles: shell only. Curtains and door lamps belong to
 * the live layer, which reads CUBICLE in dims.ts for the opening it has to fill.
 * Nothing in here is a sensor: the rooms are counted from the lane outside.
 */
import { FITTING_ROOM, FITTING_ROOM_COUNT, fittingRoomCentre } from '../../sim/layout'
import { CUBICLE, SLAB } from '../dims'
import { tone } from '../materials'
import { between, chance, mulberry32, seedFrom } from '../rand'
import type { Batches } from './shell'

export function buildFitting(b: Batches): void {
  const { height, panel, jamb, headerHeight, doorZ, doorHeight } = CUBICLE
  const x0 = FITTING_ROOM.firstX
  const x1 = x0 + FITTING_ROOM.w * FITTING_ROOM_COUNT
  const zBack = FITTING_ROOM.z0
  const depth = doorZ - zBack
  const wallH = height - SLAB.top
  const cap = 0.014

  // Back panel, in front of the lower store wall.
  b.matte.box(x1 - x0 + panel, wallH, panel, (x0 + x1) / 2, SLAB.top + wallH / 2, zBack - panel / 2, tone.white)
  b.satin.box(x1 - x0 + panel, cap, panel, (x0 + x1) / 2, height + cap / 2, zBack - panel / 2, tone.inkTop)

  for (let i = 0; i <= FITTING_ROOM_COUNT; i++) {
    const x = x0 + i * FITTING_ROOM.w
    b.matte.box(panel, wallH, depth, x, SLAB.top + wallH / 2, zBack + depth / 2, tone.white)
    b.satin.box(panel, cap, depth, x, height + cap / 2, zBack + depth / 2, tone.inkTop)
    // Door returns: one wide pier between rooms, a half pier at each end.
    const left = i === 0 ? 0 : jamb
    const right = i === FITTING_ROOM_COUNT ? 0 : jamb
    const px0 = x - left - (i === 0 ? panel / 2 : 0)
    const px1 = x + right + (i === FITTING_ROOM_COUNT ? panel / 2 : 0)
    b.matte.box(px1 - px0, wallH, panel, (px0 + px1) / 2, SLAB.top + wallH / 2, doorZ - panel / 2, tone.white)
  }
  // One continuous header over all eight doors, capped in ink like every cut wall.
  b.matte.box(x1 - x0 + panel, headerHeight, panel, (x0 + x1) / 2, doorHeight + headerHeight / 2, doorZ - panel / 2, tone.white)
  b.satin.box(x1 - x0 + panel, cap, panel, (x0 + x1) / 2, height + cap / 2, doorZ - panel / 2, tone.inkTop)

  for (let i = 0; i < FITTING_ROOM_COUNT; i++) {
    const rand = mulberry32(seedFrom(`fit-${i}`))
    const [cx] = fittingRoomCentre(i)
    const inner = FITTING_ROOM.w - panel
    const side = i % 2 === 0 ? 1 : -1
    // Bench across the back.
    const benchW = inner - 0.14
    b.matte.rbox(benchW, 0.05, 0.34, 0.014, cx, 0.455, zBack + 0.2, tone.whiteTop, undefined, 1)
    b.satin.box(0.03, 0.43, 0.03, cx - benchW / 2 + 0.06, 0.215, zBack + 0.32, tone.ink)
    b.satin.box(0.03, 0.43, 0.03, cx + benchW / 2 - 0.06, 0.215, zBack + 0.32, tone.ink)
    // Mirror on one partition, pegs on the other. The side alternates room to room.
    b.satin.box(0.012, 1.42, 0.52, cx + side * (inner / 2 - 0.009), 1.02, zBack + 1.05, tone.mirror)
    b.satin.box(0.01, 1.46, 0.56, cx + side * (inner / 2 - 0.005), 1.02, zBack + 1.05, tone.ink)
    const pegs = 2 + (chance(rand, 0.4) ? 1 : 0)
    for (let p = 0; p < pegs; p++) {
      b.satin.cyl(0.011, 0.011, 0.07, cx - side * (inner / 2 - 0.035), 1.55, zBack + 0.75 + p * 0.2 + between(rand, -0.02, 0.02), tone.ink, { rz: Math.PI / 2 }, 6)
    }
    // Small round mat, a quiet stone disc.
    b.matte.cyl(0.3, 0.3, 0.012, cx - side * 0.08, 0.006, zBack + 1.12, tone.stone, undefined, 24)
  }
}
