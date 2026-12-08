/**
 * Walking. One steering routine for shoppers and staff: follow the planned
 * waypoints, keep apart from neighbours, slow down with local density
 * (Weidmann), shoulder slowly past people who stand in the way, go round
 * the tail of the checkout line when there is room, and never enter a
 * fixture or a wall.
 *
 * The neighbour grid and the bypass hint are scratch data, rebuilt from the
 * world at the top of every step. Nothing here survives between steps.
 */
import { QUEUE_PATH_LINE, STORE, type Pt } from './layout'
import { angleDelta, headingOf } from './geometry'
import { clearBetween, detour, resolveFixtures } from './nav'
import { DT_S, MOVE } from './params'
import { FIT_ENTER, PH, type Mover, type World } from './world'

const CELL_M = 1.25
const COLS = Math.ceil((STORE.x1 - STORE.x0) / CELL_M)
const ROWS = Math.ceil((STORE.z1 - STORE.z0) / CELL_M)
const cellHead = new Int16Array(COLS * ROWS)
let cap = 512
let posX = new Float32Array(cap)
let posZ = new Float32Array(cap)
let standing = new Uint8Array(cap)
let nextInCell = new Int16Array(cap)

const SENSE_AREA_M2 = Math.PI * MOVE.senseRadiusM * MOVE.senseRadiusM
const SENSE_R2 = MOVE.senseRadiusM * MOVE.senseRadiusM
const SEP_R2 = MOVE.separationRadiusM * MOVE.separationRadiusM
/** Movers yield less to people who are walking too than to people standing still. */
const MOVING_NEIGHBOUR_WEIGHT = 0.7
const KEEP_RIGHT = 0.3
const LINE_X = QUEUE_PATH_LINE[0][0]

// Results of the last senseCrowd call.
let sepX = 0
let sepZ = 0
let heads = 0
let push = 0

// Where the checkout line ends inside the walkway, and whether a person can pass beyond it.
let bypassOpen = false
let bypassZ = 0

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
    posX = new Float32Array(cap)
    posZ = new Float32Array(cap)
    standing = new Uint8Array(cap)
    nextInCell = new Int16Array(cap)
  }
  cellHead.fill(-1)
  const n = w.shoppers.length
  for (let i = 0; i < total; i++) {
    const m: Mover = i < n ? w.shoppers[i] : w.staff[i - n]
    posX[i] = m.x
    posZ[i] = m.z
    standing[i] = m.path.length === 0 ? 1 : 0
    if (i < n) {
      const s = w.shoppers[i]
      if (s.phase === PH.fitting && s.sub >= FIT_ENTER) { nextInCell[i] = -1; continue }
    }
    const c = cellOf(m.x, m.z)
    nextInCell[i] = cellHead[c]
    cellHead[c] = i
  }
  bypassOpen = w.checkout.layout === 'line' && w.walkway.lineEndZ > 0 && w.walkway.passable
  bypassZ = w.walkway.lineEndZ
}

function senseCrowd(x: number, z: number, self: number): void {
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

/** Share of free speed left at a local density, people per square metre (Weidmann, research). */
export function densitySpeedShare(rho: number): number {
  if (rho <= 0) return 1
  const share = 1 - Math.exp(-MOVE.weidmannGamma * (1 / rho - 1 / MOVE.weidmannRhoMax))
  return Math.min(1, Math.max(MOVE.minSpeedShare, share))
}

/**
 * Advances one mover by one fixed step along its path. `self` is its index
 * in the neighbour grid. Returns true on the step it reaches the end of its
 * path (the path is then empty).
 */
export function walk(m: Mover, self: number): boolean {
  const path = m.path
  if (path.length === 0) return true
  let tgt = path[0]
  let dx = tgt[0] - m.x
  let dz = tgt[1] - m.z
  let d = Math.hypot(dx, dz)
  // Drop intermediate waypoints once reached, or once the next one is in plain view from close by.
  while (path.length > 1) {
    const nxt = path[1]
    const seen = d < MOVE.waypointReachM || (d < 1.1 && !m.noclip && clearBetween(m.x, m.z, nxt[0], nxt[1]))
    if (!seen) break
    path.shift()
    tgt = path[0]
    dx = tgt[0] - m.x
    dz = tgt[1] - m.z
    d = Math.hypot(dx, dz)
  }
  const last = path.length === 1
  let vmax = m.freeSpeed
  if (last) vmax = Math.min(vmax, 0.25 + d * 2.2)
  if (last && d <= vmax * DT_S + MOVE.arriveM) {
    m.x = tgt[0]
    m.z = tgt[1]
    m.vx = 0
    m.vz = 0
    m.stuckS = 0
    path.length = 0
    return true
  }
  // Going round the tail of the checkout line instead of through it, while there is room to pass.
  if (bypassOpen && !m.noclip && (m.x - LINE_X) * (tgt[0] - LINE_X) < 0) {
    const zCross = m.z + (dz * (LINE_X - m.x)) / dx
    if (zCross < bypassZ + MOVE.bodyRadiusM && zCross > QUEUE_PATH_LINE[0][1]) {
      dx = LINE_X - m.x
      dz = bypassZ + MOVE.bodyRadiusM + 0.05 - m.z
      d = Math.max(1e-6, Math.hypot(dx, dz))
    }
  }
  let ux = dx / d
  let uz = dz / d
  if (m.noclip) {
    // Scripted hop through a room door: straight, nobody to avoid.
  } else if (m.slipS > 0) {
    m.slipS -= DT_S
    vmax *= MOVE.slipSpeedShare
  } else {
    senseCrowd(m.x, m.z, self)
    vmax *= densitySpeedShare((heads + 1) / SENSE_AREA_M2)
    if (sepX !== 0 || sepZ !== 0) {
      // Close to the destination the push fades, so people settle onto their spot.
      const fade = last && d < 0.9 ? d / 0.9 : 1
      const mag = Math.hypot(sepX, sepZ)
      const sx = (sepX - uz * mag * KEEP_RIGHT) * fade
      const sz = (sepZ + ux * mag * KEEP_RIGHT) * fade
      let tx = ux + MOVE.separationGain * sx
      let tz = uz + MOVE.separationGain * sz
      const forward = tx * ux + tz * uz
      if (forward < 0.15) {
        // Never be pushed backwards: keep the sidestep, restore a little progress.
        tx += (0.15 - forward) * ux
        tz += (0.15 - forward) * uz
      }
      const n = Math.hypot(tx, tz)
      ux = tx / n
      uz = tz / n
      vmax *= 1 - (1 - MOVE.squeezeShare) * Math.min(1, push * 1.4 * fade)
    }
    vmax = Math.max(vmax, Math.min(m.freeSpeed * MOVE.minSpeedShare, 0.25 + d * 2.2))
  }
  const k = Math.min(1, DT_S / MOVE.accelTauS)
  m.vx += (ux * vmax - m.vx) * k
  m.vz += (uz * vmax - m.vz) * k
  const fromX = m.x
  const fromZ = m.z
  m.x += m.vx * DT_S
  m.z += m.vz * DT_S
  if (!m.noclip) {
    resolveFixtures(m.x, m.z, tmp)
    if (tmp[0] !== m.x || tmp[1] !== m.z) {
      // Shouldered off the planned line and into a fixture. Keep only the
      // movement that really happened, so the walker slides along the face
      // and a pinned walker reads as stuck, and plan round the fixture when
      // it now stands between the walker and the waypoint.
      m.x = tmp[0]
      m.z = tmp[1]
      m.vx = (m.x - fromX) / DT_S
      m.vz = (m.z - fromZ) / DT_S
      if (!clearBetween(m.x, m.z, tgt[0], tgt[1])) {
        const way = detour([m.x, m.z], [tgt[0], tgt[1]])
        if (way.length > 1) path.splice(0, 1, ...way)
      }
    }
  }
  const speed = Math.hypot(m.vx, m.vz)
  if (speed > 0.05) m.heading += angleDelta(m.heading, headingOf(m.vx, m.vz)) * Math.min(1, DT_S * 9)
  if (speed < 0.18) {
    m.stuckS += DT_S
    if (m.stuckS > MOVE.stuckAfterS) {
      m.slipS = MOVE.slipForS
      m.stuckS = 0
    }
  } else if (m.stuckS > 0) m.stuckS = Math.max(0, m.stuckS - DT_S * 0.5)
  return false
}

/** Turns a standing mover smoothly toward the heading it should hold. */
export function turnToward(m: Mover, face: number): void {
  m.heading += angleDelta(m.heading, face) * Math.min(1, DT_S * 6)
}
