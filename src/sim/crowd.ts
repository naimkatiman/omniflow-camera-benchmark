/**
 * Who is where on the floor during one step, and the rule that no two
 * people share a place.
 *
 * Steering (movement.ts) only leans a walker away from others. What stops
 * two people ending up in the same place is the rule here, applied to every
 * step: nobody walking the floor comes closer than a body width to anyone
 * else on the floor, and a step that would is bent round them or not taken.
 * People standing in a queue are kept off like anyone else: a walker who
 * meets a line across the walkway stops a body width short of it. Only
 * once held up for a while do they turn sideways and shoulder through,
 * between two people in the line and never through one of them.
 *
 * The neighbour grid, the walkable map and the bypass hint are scratch
 * data, rebuilt from the world inside every step. Nothing here survives
 * between steps, and the query results below are read straight after the
 * call that set them.
 */
import { STORE, type Pt } from './layout'
import { navFor, type Nav } from './nav'
import { MOVE } from './params'
import { FIT_ENTER, PH, type Mover, type World } from './world'

const CELL_M = 1.25
const COLS = Math.ceil((STORE.x1 - STORE.x0) / CELL_M)
const ROWS = Math.ceil((STORE.z1 - STORE.z0) / CELL_M)
const cellHead = new Int16Array(COLS * ROWS)
let cap = 512
let posX = new Float64Array(cap)
let posZ = new Float64Array(cap)
let standing = new Uint8Array(cap)
/** 1 for people on the open floor; 0 for queue members, who keep their place whoever comes, and people inside a room. */
let solid = new Uint8Array(cap)
/** How close a walker may come to this person, metres: 0 for nobody to keep off (inside a room), otherwise a cap on the walker's own distance. */
let reach = new Float64Array(cap)
/** 1 for people who can step aside when asked: shoppers looking at a rack and floor staff at their post. */
let yielding = new Uint8Array(cap)
let nextInCell = new Int16Array(cap)
// The people behind the grid indices, so someone asked to step aside can be moved.
let shoppers: Mover[] = []
let staff: Mover[] = []

const SENSE_R2 = MOVE.senseRadiusM * MOVE.senseRadiusM
const SEP_R2 = MOVE.separationRadiusM * MOVE.separationRadiusM
/** Movers yield less to people who are walking too than to people standing still. */
const MOVING_NEIGHBOUR_WEIGHT = 0.7
/** A push off another person lands this far beyond the allowed distance, so rounding never leaves it short. */
const APART_SLACK_M = 1e-3

// The walkable map of the store being stepped: its fixtures and the stanchions of its queue layout.
export let nav: Nav = navFor('line')

// Results of the last senseCrowd call.
export let sepX = 0
export let sepZ = 0
export let heads = 0
export let push = 0

// Result of the last keepApart call that returned true.
export let keptX = 0
export let keptZ = 0

// Result of the last tryStep call that returned true.
export let stepX = 0
export let stepZ = 0

// Where the checkout line ends inside the walkway, and whether a person can pass beyond it.
export let bypassOpen = false
export let bypassZ = 0

const tmp: Pt = [0, 0]

function cellOf(x: number, z: number): number {
  const cx = Math.min(COLS - 1, Math.max(0, Math.floor((x - STORE.x0) / CELL_M)))
  const cz = Math.min(ROWS - 1, Math.max(0, Math.floor((z - STORE.z0) / CELL_M)))
  return cz * COLS + cx
}

/**
 * Rebuilds the neighbour grid. Shoppers take indices [0, n), staff follow.
 * People inside a fitting room are left out: the room walls separate them.
 */
export function rebuildCrowd(w: World): void {
  const total = w.shoppers.length + w.staff.length
  if (total > cap) {
    cap = Math.max(total, cap * 2)
    posX = new Float64Array(cap)
    posZ = new Float64Array(cap)
    standing = new Uint8Array(cap)
    solid = new Uint8Array(cap)
    reach = new Float64Array(cap)
    yielding = new Uint8Array(cap)
    nextInCell = new Int16Array(cap)
  }
  cellHead.fill(-1)
  shoppers = w.shoppers
  staff = w.staff
  const n = w.shoppers.length
  for (let i = 0; i < total; i++) {
    const m: Mover = i < n ? w.shoppers[i] : w.staff[i - n]
    posX[i] = m.x
    posZ[i] = m.z
    standing[i] = m.path.length === 0 ? 1 : 0
    solid[i] = 1
    reach[i] = Infinity
    yielding[i] = 0
    if (i < n) {
      const s = w.shoppers[i]
      if (s.phase === PH.fitting && s.sub >= FIT_ENTER) { nextInCell[i] = -1; solid[i] = 0; reach[i] = 0; continue }
      if (s.phase === PH.fitQueue || s.phase === PH.payQueue) solid[i] = 0
      else if (s.phase === PH.browsing && standing[i] === 1) yielding[i] = 1
    } else {
      const p = w.staff[i - n]
      if (p.task === 'floor' && p.duty === 'post' && standing[i] === 1) yielding[i] = 1
    }
    const c = cellOf(m.x, m.z)
    nextInCell[i] = cellHead[c]
    cellHead[c] = i
  }
  bypassOpen = w.checkout.layout === 'line' && w.walkway.lineEndZ > 0 && w.walkway.passable
  bypassZ = w.walkway.lineEndZ
  nav = navFor(w.checkout.layout)
}

/** Records where someone has just stepped to, so everyone who moves after them in this step sees them there. */
export function moved(self: number, x: number, z: number): void {
  posX[self] = x
  posZ[self] = z
}

/** Records that someone has just ended their trip, so everyone who moves after them in this step finds them standing. */
export function stopped(self: number): void {
  standing[self] = 1
}

/**
 * What a walker at (x, z) feels of the people around: the push away from
 * those within arm's reach (sepX, sepZ, and the strongest single push), and
 * how many heads are within sensing range.
 */
export function senseCrowd(x: number, z: number, self: number): void {
  sepX = 0
  sepZ = 0
  heads = 0
  push = 0
  const cx = Math.min(COLS - 1, Math.max(0, Math.floor((x - STORE.x0) / CELL_M)))
  const cz = Math.min(ROWS - 1, Math.max(0, Math.floor((z - STORE.z0) / CELL_M)))
  const x0 = cx > 0 ? cx - 1 : 0
  const x1 = cx < COLS - 1 ? cx + 1 : COLS - 1
  const z0 = cz > 0 ? cz - 1 : 0
  const z1 = cz < ROWS - 1 ? cz + 1 : ROWS - 1
  for (let gz = z0; gz <= z1; gz++) {
    for (let gx = x0; gx <= x1; gx++) {
      for (let j = cellHead[gz * COLS + gx]; j >= 0; j = nextInCell[j]) {
        if (j === self) continue
        let dx = x - posX[j]
        let dz = z - posZ[j]
        const d2 = dx * dx + dz * dz
        if (d2 >= SENSE_R2) continue
        heads++
        if (d2 >= SEP_R2) continue
        let d = Math.sqrt(d2)
        if (d < 1e-3) {
          // Two people on the same point: split them along a direction fixed by their order.
          dx = self < j ? 0.6 : -0.6
          dz = self < j ? 0.8 : -0.8
          d = 1
        }
        const wgt = ((MOVE.separationRadiusM - Math.min(d, MOVE.separationRadiusM)) / MOVE.separationRadiusM)
          * (standing[j] === 1 ? 1 : MOVING_NEIGHBOUR_WEIGHT)
        sepX += (dx / d) * wgt
        sepZ += (dz / d) * wgt
        if (wgt > push) push = wgt
      }
    }
  }
}

/**
 * Asks the person standing at grid index j to make room for someone who
 * wants to be at (x, z) and needs `need` metres from them. They take a small
 * step straight away, unless that puts them into a fixture, a wall or the
 * rope, or presses them against somebody else. Returns true if they moved.
 */
function stepAside(self: number, j: number, x: number, z: number, need: number): boolean {
  const ox = posX[j]
  const oz = posZ[j]
  const dx = ox - x
  const dz = oz - z
  const d = Math.hypot(dx, dz)
  if (d < 1e-4) return false
  const by = Math.min(MOVE.stepAsideM, need - d)
  const nx = ox + (dx / d) * by
  const nz = oz + (dz / d) * by
  if (nx < STORE.x0 + MOVE.bodyRadiusM || nx > STORE.x1 - MOVE.bodyRadiusM) return false
  if (nz < STORE.z0 + MOVE.bodyRadiusM || nz > STORE.z1 - MOVE.bodyRadiusM) return false
  nav.resolveFixtures(nx, nz, tmp)
  if (tmp[0] !== nx || tmp[1] !== nz || nav.crossesRope(ox, oz, nx, nz)) return false
  const squeeze2 = MOVE.squeezeApartM * MOVE.squeezeApartM
  const cx = Math.min(COLS - 1, Math.max(0, Math.floor((nx - STORE.x0) / CELL_M)))
  const cz = Math.min(ROWS - 1, Math.max(0, Math.floor((nz - STORE.z0) / CELL_M)))
  const x0 = cx > 0 ? cx - 1 : 0
  const x1 = cx < COLS - 1 ? cx + 1 : COLS - 1
  const z0 = cz > 0 ? cz - 1 : 0
  const z1 = cz < ROWS - 1 ? cz + 1 : ROWS - 1
  for (let gz = z0; gz <= z1; gz++) {
    for (let gx = x0; gx <= x1; gx++) {
      for (let k = cellHead[gz * COLS + gx]; k >= 0; k = nextInCell[k]) {
        if (k === j || k === self || solid[k] === 0) continue
        const now2 = (nx - posX[k]) * (nx - posX[k]) + (nz - posZ[k]) * (nz - posZ[k])
        if (now2 >= squeeze2) continue
        if (now2 < (ox - posX[k]) * (ox - posX[k]) + (oz - posZ[k]) * (oz - posZ[k])) return false
      }
    }
  }
  posX[j] = nx
  posZ[j] = nz
  const n = shoppers.length
  const other = j < n ? shoppers[j] : staff[j - n]
  other.x = nx
  other.z = nz
  return true
}

/**
 * The no-overlap rule for one step from (fromX, fromZ) to (toX, toZ): the
 * step may not end closer than `apart` to anyone on the floor, and where
 * two people already are closer than that it may not bring them closer
 * still. A step that would is bent round the other person. Returns false
 * when no such place is left, otherwise true with the place in keptX, keptZ.
 *
 * Everyone is looked up where they stand now, not where they stood when the
 * step began, so two people walking at each other cannot both take the gap.
 */
export function keepApart(
  self: number, fromX: number, fromZ: number, toX: number, toZ: number, apart: number, ask = false,
): boolean {
  let x = toX
  let z = toZ
  for (let pass = 0; pass < 4; pass++) {
    let pushed = false
    const cx = Math.min(COLS - 1, Math.max(0, Math.floor((x - STORE.x0) / CELL_M)))
    const cz = Math.min(ROWS - 1, Math.max(0, Math.floor((z - STORE.z0) / CELL_M)))
    const x0 = cx > 0 ? cx - 1 : 0
    const x1 = cx < COLS - 1 ? cx + 1 : COLS - 1
    const z0 = cz > 0 ? cz - 1 : 0
    const z1 = cz < ROWS - 1 ? cz + 1 : ROWS - 1
    for (let gz = z0; gz <= z1; gz++) {
      for (let gx = x0; gx <= x1; gx++) {
        for (let j = cellHead[gz * COLS + gx]; j >= 0; j = nextInCell[j]) {
          if (j === self || reach[j] === 0) continue
          const need = reach[j] < apart ? reach[j] : apart
          const need2 = need * need
          let ox = posX[j]
          let oz = posZ[j]
          let dx = x - ox
          let dz = z - oz
          let d2 = dx * dx + dz * dz
          if (d2 >= need2) continue
          const was2 = (fromX - ox) * (fromX - ox) + (fromZ - oz) * (fromZ - oz)
          const limit = was2 < need2 ? Math.sqrt(was2) : need
          if (d2 >= limit * limit) continue
          // Asked once per step, so nobody is hurried more than a small step out of the way.
          if (ask && pass === 0 && yielding[j] === 1 && stepAside(self, j, x, z, limit + APART_SLACK_M)) {
            ox = posX[j]
            oz = posZ[j]
            dx = x - ox
            dz = z - oz
            d2 = dx * dx + dz * dz
            if (d2 >= limit * limit) continue
          }
          let d = Math.sqrt(d2)
          if (d < 1e-4) {
            // Aimed exactly at the other person: step back toward where we came from.
            dx = fromX - ox
            dz = fromZ - oz
            d = Math.hypot(dx, dz)
            if (d < 1e-4) { dx = self < j ? 0.6 : -0.6; dz = self < j ? 0.8 : -0.8; d = 1 }
          }
          x = ox + (dx / d) * (limit + APART_SLACK_M)
          z = oz + (dz / d) * (limit + APART_SLACK_M)
          pushed = true
        }
      }
    }
    if (!pushed) {
      keptX = x
      keptZ = z
      return true
    }
  }
  return false
}

/**
 * One candidate step under every rule at once: people, fixtures, walls and
 * the queue rope. Returns false when it cannot be taken, otherwise true with
 * where it ends in stepX, stepZ. With `exact` the place must be free as it
 * is; otherwise the step may be bent round a person or slid along a fixture,
 * and with `ask` people standing in the way are asked to make room.
 */
export function tryStep(
  self: number, fromX: number, fromZ: number, toX: number, toZ: number, apart: number, exact: boolean, ask = false,
): boolean {
  if (!keepApart(self, fromX, fromZ, toX, toZ, apart, ask)) return false
  if (exact && (keptX !== toX || keptZ !== toZ)) return false
  let x = keptX
  let z = keptZ
  nav.resolveFixtures(x, z, tmp)
  if (tmp[0] !== x || tmp[1] !== z) {
    if (exact) return false
    // Out of the fixture again, unless that lands on someone.
    if (!(keepApart(self, fromX, fromZ, tmp[0], tmp[1], apart) && keptX === tmp[0] && keptZ === tmp[1])) return false
    x = tmp[0]
    z = tmp[1]
  }
  if (nav.crossesRope(fromX, fromZ, x, z)) return false
  stepX = x
  stepZ = z
  return true
}

/** Far enough that nobody in the store is nearer: a step "from" here is judged on where it ends alone. */
const FROM_NOWHERE = 1e6

/**
 * The nearest place to (x, z) that leaves a full body width to everyone on
 * the floor, for someone about to stop there who may have shouldered in
 * closer than that. Returns false when there is none nearby clear of
 * fixtures and ropes, otherwise true with the place in stepX, stepZ.
 */
export function standClear(self: number, x: number, z: number): boolean {
  if (!keepApart(self, FROM_NOWHERE, FROM_NOWHERE, x, z, MOVE.keepApartM)) return false
  const cx = keptX
  const cz = keptZ
  nav.resolveFixtures(cx, cz, tmp)
  if (tmp[0] !== cx || tmp[1] !== cz || nav.crossesRope(x, z, cx, cz)) return false
  stepX = cx
  stepZ = cz
  return true
}

/** True when someone who is not going anywhere stands on the spot, or within a body width of it. */
export function spotTaken(self: number, x: number, z: number): boolean {
  const cx = Math.min(COLS - 1, Math.max(0, Math.floor((x - STORE.x0) / CELL_M)))
  const cz = Math.min(ROWS - 1, Math.max(0, Math.floor((z - STORE.z0) / CELL_M)))
  const x0 = cx > 0 ? cx - 1 : 0
  const x1 = cx < COLS - 1 ? cx + 1 : COLS - 1
  const z0 = cz > 0 ? cz - 1 : 0
  const z1 = cz < ROWS - 1 ? cz + 1 : ROWS - 1
  for (let gz = z0; gz <= z1; gz++) {
    for (let gx = x0; gx <= x1; gx++) {
      for (let j = cellHead[gz * COLS + gx]; j >= 0; j = nextInCell[j]) {
        if (j === self || solid[j] === 0 || standing[j] === 0) continue
        const dx = x - posX[j]
        const dz = z - posZ[j]
        if (dx * dx + dz * dz < MOVE.keepApartM * MOVE.keepApartM) return true
      }
    }
  }
  return false
}

/**
 * True when nobody on the open floor is within a body width of (x, z). Asked
 * before someone standing in a queue is called out of it: in the line people
 * may squeeze past them, on the floor nobody may, so they are called once
 * whoever is squeezing past has gone by. Reads the world itself, not the
 * step's grid, because it is asked while the step is still being worked out.
 */
export function floorClearAt(w: World, self: Mover, x: number, z: number): boolean {
  const apart2 = MOVE.keepApartM * MOVE.keepApartM
  for (const o of w.shoppers) {
    if (o === self || o.phase === PH.fitQueue || o.phase === PH.payQueue) continue
    if (o.phase === PH.fitting && o.sub >= FIT_ENTER) continue
    if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < apart2) return false
  }
  for (const o of w.staff) if ((o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < apart2) return false
  return true
}

