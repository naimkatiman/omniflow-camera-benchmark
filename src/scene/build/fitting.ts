/**
 * The eight fitting cubicles: shell only. Curtains and door lamps belong to the live layer, which reads CUBICLE
 * in dims.ts for the opening it has to fill and the header it puts the lamp on. Nothing round and dark is ever
 * mounted over a door here: on a white plate it reads as a lens.
 * Nothing in here is a sensor: the rooms are counted from the lane outside.
 */
import { FITTING_ROOM, FITTING_ROOM_COUNT, fittingRoomCentre } from '../../sim/layout'
import { CUBICLE, SLAB, WALL } from '../dims'
import { tone } from '../materials'
import { between, chance, mulberry32, seedFrom } from '../rand'
import { foldedStack, hangOnPeg } from './garments'
import { capLine, type Batches } from './shell'

export function buildFitting(b: Batches): void {
  const { height, panel, jamb, headerHeight, doorZ, doorHeight } = CUBICLE
  const x0 = FITTING_ROOM.firstX
  const x1 = x0 + FITTING_ROOM.w * FITTING_ROOM_COUNT
  const zBack = FITTING_ROOM.z0
  // Partitions stop at the back of the door piers: two faces in one plane would each get their own baked light and flicker.
  const depth = doorZ - panel - zBack
  const wallH = height - SLAB.top
  // Partitions are built panels with real thickness. Their cut edge stays white and carries a fine ink line down
  // the middle, as the store walls do: a lid of ink on every edge made the rooms the darkest thing in the model.
  const wall = 0.1
  const line = WALL.capWidth
  const zBackLine = zBack - wall / 2
  const zFrontLine = doorZ - panel / 2

  // Back panel, in front of the lower store wall.
  b.matte.box(x1 - x0 + wall, wallH, wall, (x0 + x1) / 2, SLAB.top + wallH / 2, zBack - wall / 2, tone.white)
  capLine(b, x0 - line / 2, zBackLine, x1 + line / 2, zBackLine, height)

  for (let i = 0; i <= FITTING_ROOM_COUNT; i++) {
    const x = x0 + i * FITTING_ROOM.w
    b.matte.box(wall, wallH, depth, x, SLAB.top + wallH / 2, zBack + depth / 2, tone.white)
    // The partition's line runs from the back line to the header line and touches both without overlapping them.
    const lz0 = zBackLine + line / 2
    const lz1 = zFrontLine - line / 2
    capLine(b, x, lz0, x, lz1, height)
    // Door returns: one wide pier between rooms, a half pier at each end.
    const left = i === 0 ? 0 : jamb
    const right = i === FITTING_ROOM_COUNT ? 0 : jamb
    const px0 = x - left - (i === 0 ? wall / 2 : 0)
    const px1 = x + right + (i === FITTING_ROOM_COUNT ? wall / 2 : 0)
    b.matte.box(px1 - px0, wallH, panel, (px0 + px1) / 2, SLAB.top + wallH / 2, doorZ - panel / 2, tone.white)
  }
  // One continuous header over all eight doors.
  b.matte.box(x1 - x0 + wall, headerHeight, panel, (x0 + x1) / 2, doorHeight + headerHeight / 2, doorZ - panel / 2, tone.white)
  capLine(b, x0 - line / 2, zFrontLine, x1 + line / 2, zFrontLine, height)

  for (let i = 0; i < FITTING_ROOM_COUNT; i++) {
    const rand = mulberry32(seedFrom(`fit-${i}`))
    // A second stream for what was added later, so the first keeps laying out the room as it always has.
    const extra = mulberry32(seedFrom(`fit-extra-${i}`))
    const [cx] = fittingRoomCentre(i)
    const inner = FITTING_ROOM.w - wall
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
    // A stool by the door on the peg side, clear of where a person stands: through an open curtain it and its
    // shadow are what says the room is furnished.
    const sx = cx - side * (inner / 2 - 0.22)
    const sz = zBack + 1.5 + between(rand, -0.05, 0.05)
    b.matte.cyl(0.165, 0.165, 0.045, sx, 0.455, sz, tone.whiteTop, undefined, 20)
    b.satin.cyl(0.15, 0.15, 0.012, sx, 0.427, sz, tone.ink, undefined, 20)
    const turn = between(rand, 0, Math.PI / 2)
    for (let leg = 0; leg < 3; leg++) {
      const a = turn + (leg * Math.PI * 2) / 3
      b.satin.rod(sx + Math.cos(a) * 0.1, 0.42, sz + Math.sin(a) * 0.1, sx + Math.cos(a) * 0.17, 0, sz + Math.sin(a) * 0.17, 0.012, tone.ink, 6)
    }
    b.satin.cyl(0.125, 0.125, 0.01, sx, 0.16, sz, tone.ink, undefined, 16)
    // Something left on a peg in most rooms: a tried piece, in the stock's own tones.
    if (chance(rand, 0.75)) hangOnPeg(b, rand, cx - side * (inner / 2 - 0.05), 1.53, zBack + 0.75, (side * Math.PI) / 2, 1.0)

    // No two rooms are left the same. A wainscot of stone card behind the bench gives the back of each box a second
    // tone, so the room reads as deep and not as a white slot.
    b.matte.box(inner - 0.02, 0.62, 0.012, cx, 0.48 + 0.31, zBack + 0.006, tone.stone)
    // Pieces brought in and left folded on the bench, to one side.
    if (chance(extra, 0.6)) {
      foldedStack(b, extra, cx + side * between(extra, 0.12, benchW / 2 - 0.2), 0.48, zBack + 0.2, 1 + Math.floor(extra() * 3), undefined, 0.3, 0.24)
    }
    // A second piece on the next peg along.
    if (chance(extra, 0.4)) hangOnPeg(b, extra, cx - side * (inner / 2 - 0.05), 1.53, zBack + 0.95, (side * Math.PI) / 2, 1.0)
    // Empty hangers waiting on the return hook by the door, on the mirror side.
    if (chance(extra, 0.55)) {
      const hx = cx + side * (inner / 2 - 0.03)
      const hz = zBack + 1.62 + between(extra, -0.04, 0.04)
      b.satin.cyl(0.009, 0.009, 0.08, hx, 1.62, hz, tone.ink, { rz: Math.PI / 2 }, 6)
      const hangers = 1 + Math.floor(extra() * 3)
      for (let h = 0; h < hangers; h++) {
        const off = side * -(0.012 + h * 0.016)
        b.satin.rod(hx + off, 1.6, hz, hx + off, 1.5, hz - 0.19, 0.006, tone.stone, 5)
        b.satin.rod(hx + off, 1.6, hz, hx + off, 1.5, hz + 0.19, 0.006, tone.stone, 5)
        b.satin.rod(hx + off, 1.5, hz - 0.19, hx + off, 1.5, hz + 0.19, 0.006, tone.stone, 5)
      }
    }
    // A waste-paper sized basket for tags and tissue in the back corner of some rooms.
    if (chance(extra, 0.35)) {
      const bx = cx - side * (inner / 2 - 0.2)
      b.matte.cyl(0.12, 0.095, 0.26, bx, 0.13, zBack + 0.62, tone.stone, undefined, 14)
      b.satin.cyl(0.124, 0.124, 0.012, bx, 0.262, zBack + 0.62, tone.ink, undefined, 14)
    }
  }
}
