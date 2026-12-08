/**
 * What stands against the walls between the fixtures: a feature display and a mirror at the end of the centre
 * aisle, a stock cage and delivery cartons in the staff corner, gift-wrap rolls and a hand truck along the east
 * wall, and the basket stacks inside the entrance. All of it hugs a wall, outside every zone and walking line,
 * so nobody is ever routed through it.
 */
import { ENTRANCE, FITTING_ROOM, FITTING_ROOM_COUNT, STORE } from '../../sim/layout'
import { WALL } from '../dims'
import { tone } from '../materials'
import { between, chance, mulberry32, pick, seedFrom, type Rand } from '../rand'
import { foldedStack, hangAlongRail, hangFaceOut } from './garments'
import { RAIL_R, endFrame, topper } from './racks'
import type { Batches } from './shell'

/** A taped delivery carton with its base centred on (x, y, z). Returns its height so the next one can sit on it. */
function carton(b: Batches, rand: Rand, x: number, y: number, z: number, w: number, d: number, h: number): number {
  const card = pick(rand, [tone.stone, tone.stone, tone.white, tone.line] as const)
  const turn = between(rand, -0.09, 0.09)
  b.at(x, y, z, turn, () => {
    b.matte.rbox(w, h, d, 0.008, 0, h / 2, 0, card, undefined, 1)
    // Tape over the top seam and down both ends, and a small despatch label on the face that looks into the store.
    b.satin.box(w + 0.003, 0.002, 0.05, 0, h + 0.001, 0, tone.goldTop)
    b.satin.box(0.002, h * 0.3, 0.05, w / 2 + 0.001, h * 0.85, 0, tone.gold)
    b.satin.box(0.002, h * 0.3, 0.05, -w / 2 - 0.001, h * 0.85, 0, tone.gold)
    if (chance(rand, 0.7)) b.matte.box(0.002, 0.09, 0.13, -w / 2 - 0.0015, h * 0.42, between(rand, -0.08, 0.08), tone.white)
  })
  return h
}

/** Cartons piled against a wall whose inner face is at x, piled along z. */
function cartonStack(b: Batches, rand: Rand, x: number, z: number, count: number): void {
  let y = 0
  let w = between(rand, 0.46, 0.56)
  let d = between(rand, 0.5, 0.64)
  for (let i = 0; i < count; i++) {
    const h = between(rand, 0.26, 0.4)
    carton(b, rand, x - w / 2 - 0.03 + between(rand, -0.015, 0.015), y, z + between(rand, -0.03, 0.03), w, d, h)
    y += h
    w *= between(rand, 0.8, 0.96)
    d *= between(rand, 0.78, 0.96)
  }
}

/** A display panel against the back wall showing new arrivals face out, a shelf above them, and a leaning mirror beside it. */
function featureWall(b: Batches): void {
  const rand = mulberry32(seedFrom('feature-wall'))
  const roomsEnd = FITTING_ROOM.firstX + FITTING_ROOM.w * FITTING_ROOM_COUNT
  const x0 = roomsEnd + 0.5
  const width = 2.3
  const cx = x0 + width / 2
  const zWall = STORE.z0
  const height = 2.15
  const plinth = 0.4
  // Plinth on a recessed ink kick, and the panel standing on its back edge.
  b.satin.box(width - 0.08, 0.06, 0.4, cx, 0.03, zWall + 0.25, tone.ink)
  b.matte.rbox(width, plinth - 0.06, 0.5, 0.014, cx, 0.06 + (plinth - 0.06) / 2, zWall + 0.25, tone.white, undefined, 1)
  b.matte.box(width, height - plinth, 0.08, cx, plinth + (height - plinth) / 2, zWall + 0.04, tone.white)
  b.satin.box(width, WALL.cap, WALL.capWidth, cx, height + WALL.cap / 2, zWall + 0.04, tone.inkTop)

  // Three waterfall arms off the panel, each showing its pieces face out to the aisle.
  const railY = 1.68
  for (const dx of [-0.74, 0.02, 0.76]) {
    const ax = cx + dx
    b.satin.rod(ax, railY, zWall + 0.08, ax, railY - 0.05, zWall + 0.4, 0.012, tone.ink)
    b.at(ax, 0, zWall + 0.08, -Math.PI / 2, () => hangFaceOut(b, rand, 0.02, railY - 0.01, 0, 2 + Math.floor(rand() * 2), dx === 0.02 ? 'long' : 'outer', railY - plinth - 0.1))
  }

  // Shelf over the rail with folded stock and the sale card.
  const shelfY = 1.92
  b.matte.rbox(width - 0.2, 0.034, 0.3, 0.01, cx, shelfY, zWall + 0.23, tone.whiteTop, undefined, 1)
  const slots = 5
  for (let i = 0; i < slots; i++) {
    const sx = cx - ((slots - 1) * 0.4) / 2 + i * 0.4
    if (i === 3) topper(b, sx, shelfY + 0.017, zWall + 0.23, between(rand, -0.2, 0.2))
    else if (!chance(rand, 0.2)) foldedStack(b, rand, sx, shelfY + 0.017, zWall + 0.22, 1 + Math.floor(rand() * 3))
  }
  // Shoe boxes on the plinth, off centre.
  for (const [dx, layers] of [[-0.78, 2], [-0.42, 1], [0.66, 3]] as const) {
    foldedStack(b, rand, cx + dx, plinth, zWall + 0.3, layers, pick(rand, [tone.white, tone.stone, tone.ink] as const), 0.3, 0.2)
  }

  // A full-length mirror leaning on the wall between the display and the shelving of zone B.
  const mx = x0 + width + 0.5
  b.at(mx, 0, zWall + 0.11, 0, () => {
    b.satin.box(0.6, 1.86, 0.03, 0, 0.93, 0, tone.ink, { rx: -0.085 })
    b.satin.box(0.53, 1.79, 0.008, 0, 0.93, 0.018, tone.mirror, { rx: -0.085 })
  })
}

/** A roll cage of cartons waiting to go out on the floor, and loose stacks beside it. */
function stockCorner(b: Batches): void {
  const rand = mulberry32(seedFrom('stock-corner'))
  const cx = 10.45
  const cz = STORE.z0 + 0.42
  const w = 0.86
  const d = 0.6
  const top = 1.52
  b.at(cx, 0, cz, 0.04, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.satin.cyl(0.045, 0.045, 0.03, sx * (w / 2 - 0.06), 0.045, sz * (d / 2 - 0.06), tone.ink, { rz: Math.PI / 2 }, 12)
      b.satin.rbox(0.026, top - 0.1, 0.026, 0.006, sx * (w / 2 - 0.013), 0.1 + (top - 0.1) / 2, sz * (d / 2 - 0.013), tone.ink, undefined, 1)
    }
    b.satin.box(w, 0.03, d, 0, 0.105, 0, tone.ink)
    b.matte.box(w - 0.06, 0.022, d - 0.06, 0, 0.82, 0, tone.whiteTop)
    // Rails round the back and both ends; the side facing the store is open.
    for (const y of [0.5, 1.15, top - 0.013]) {
      b.satin.rod(-w / 2 + 0.013, y, -d / 2 + 0.013, w / 2 - 0.013, y, -d / 2 + 0.013, 0.009, tone.ink, 6)
      for (const sx of [-1, 1]) b.satin.rod(sx * (w / 2 - 0.013), y, -d / 2 + 0.013, sx * (w / 2 - 0.013), y, d / 2 - 0.013, 0.009, tone.ink, 6)
    }
    let y = 0.12
    y += carton(b, rand, -0.16, y, 0, 0.44, 0.48, 0.34)
    carton(b, rand, -0.14, y, 0.01, 0.38, 0.4, 0.26)
    carton(b, rand, 0.24, 0.12, 0.02, 0.3, 0.44, 0.42)
    y = 0.831
    y += carton(b, rand, 0.1, y, 0, 0.5, 0.46, 0.3)
    carton(b, rand, 0.02, y, -0.02, 0.34, 0.36, 0.22)
  })
  // Loose cartons between the cage and the shelving, low enough to stay under the wall line.
  cartonLine(b, rand, 9.15, STORE.z0 + 0.34)
}

/** Two cartons side by side along the back wall with a third across them. */
function cartonLine(b: Batches, rand: Rand, x: number, z: number): void {
  const h = carton(b, rand, x, 0, z, 0.52, 0.5, 0.36)
  carton(b, rand, x + 0.5, 0, z + 0.02, 0.4, 0.44, 0.3)
  carton(b, rand, x + 0.08, h, z, 0.4, 0.38, 0.24)
}

/** The east wall north of the counters: delivery stacks, a bin of gift-wrap rolls and a hand truck. */
function eastWall(b: Batches): void {
  const rand = mulberry32(seedFrom('east-wall'))
  const wall = STORE.x1
  cartonStack(b, rand, wall, -7.1, 3)
  cartonStack(b, rand, wall, -6.35, 2)
  cartonStack(b, rand, wall, -5.2, 4)

  // Gift-wrap rolls standing in a bin: the festive colours, used small.
  const bx = wall - 0.3
  const bz = -4.15
  b.satin.cyl(0.2, 0.17, 0.52, bx, 0.26, bz, tone.ink, undefined, 20)
  const wraps = [tone.maroon, tone.gold, tone.white, tone.maroon, tone.stone, tone.gold]
  wraps.forEach((paper, i) => {
    const a = (i / wraps.length) * Math.PI * 2 + 0.4
    const r = i === 0 ? 0 : 0.105
    const len = between(rand, 0.78, 1.02)
    b.matte.cyl(0.036, 0.036, len, bx + Math.cos(a) * r, 0.12 + len / 2, bz + Math.sin(a) * r, paper, { rx: Math.sin(a) * 0.09, rz: -Math.cos(a) * 0.09 }, 10)
  })

  // Hand truck leaning on the wall, toe plate on the floor.
  const tz = -3.15
  b.at(wall - 0.06, 0, tz, 0, () => {
    const lean = 0.2
    for (const sz of [-1, 1]) {
      b.satin.rod(-0.3, 0.04, sz * 0.19, -0.3 + Math.sin(lean) * 1.25, 0.04 + Math.cos(lean) * 1.25, sz * 0.19, 0.014, tone.ink)
      b.satin.cyl(0.1, 0.1, 0.04, -0.27, 0.1, sz * 0.25, tone.ink, { rx: Math.PI / 2 }, 16)
    }
    for (const t of [0.35, 0.68, 1]) {
      b.satin.rod(-0.3 + Math.sin(lean) * 1.25 * t, 0.04 + Math.cos(lean) * 1.25 * t, -0.19, -0.3 + Math.sin(lean) * 1.25 * t, 0.04 + Math.cos(lean) * 1.25 * t, 0.19, 0.011, tone.ink, 6)
    }
    b.satin.box(0.26, 0.012, 0.42, -0.43, 0.012, 0, tone.ink)
  })
}

/** Shopping baskets nested in two stacks just inside the entrance, against the west wall. */
function baskets(b: Batches): void {
  const rand = mulberry32(seedFrom('baskets'))
  const x = STORE.x0 + 0.36
  const stacks: [number, number][] = [[ENTRANCE.z - 0.62, 7], [ENTRANCE.z - 1.22, 4]]
  for (const [z, count] of stacks) {
    b.at(x, 0, z, between(rand, -0.06, 0.06), () => {
      b.satin.box(0.5, 0.04, 0.38, 0, 0.02, 0, tone.ink)
      b.satin.rbox(0.44, 0.22, 0.32, 0.03, 0, 0.15, 0, tone.ink, undefined, 1)
      for (let i = 0; i < count; i++) {
        const y = 0.27 + i * 0.055
        b.satin.rbox(0.47, 0.022, 0.35, 0.01, between(rand, -0.006, 0.006), y, between(rand, -0.006, 0.006), i % 2 === 0 ? tone.ink : tone.inkSoft, undefined, 1)
      }
      // The top basket's two handles, folded down either way.
      const topY = 0.27 + (count - 1) * 0.055 + 0.02
      b.satin.rod(-0.2, topY, -0.06, 0.2, topY, -0.06, 0.009, tone.gold, 6)
      b.satin.rod(-0.2, topY, 0.07, 0.2, topY, 0.07, 0.009, tone.gold, 6)
    })
  }
}

/**
 * The fitting area's return rail and a waiting pouf, against the west wall beside the attendant's post: what people
 * hand back when they come out. Half empty, as such a rail is, and in whatever order it was handed over.
 */
function fittingReturns(b: Batches): void {
  const rand = mulberry32(seedFrom('fitting-returns'))
  const x = STORE.x0 + 0.42
  const zc = -5.25
  const half = 0.85
  const top = 1.6
  b.at(x, 0, zc, Math.PI / 2 + 0.03, () => {
    endFrame(b, -half + 0.07, 0.56, top + 0.03)
    endFrame(b, half - 0.07, 0.56, top + 0.03)
    b.satin.rod(-half + 0.01, top, 0, half - 0.01, top, 0, RAIL_R, tone.ink)
    b.satin.rod(-half + 0.07, 0.2, 0, half - 0.07, 0.2, 0, 0.011, tone.ink)
    hangAlongRail(b, rand, -half + 0.12, half - 0.12, top, { mix: 'mixed', maxDrop: top - 0.26, tagShare: 0.2, runLength: [1, 2], gapChance: 0.34 })
  })
  // Pouf: a low round seat in stone on an ink plinth.
  const pz = zc + half + 0.62
  b.satin.cyl(0.24, 0.24, 0.05, x + 0.02, 0.025, pz, tone.ink, undefined, 24)
  b.matte.cyl(0.27, 0.28, 0.36, x + 0.02, 0.05 + 0.18, pz, tone.stone, undefined, 24)
  b.matte.cyl(0.25, 0.27, 0.03, x + 0.02, 0.05 + 0.36 + 0.015, pz, tone.whiteTop, undefined, 24)
}

export function buildProps(b: Batches): void {
  featureWall(b)
  fittingReturns(b)
  stockCorner(b)
  eastWall(b)
  baskets(b)
}
