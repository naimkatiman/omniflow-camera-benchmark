/**
 * Walking. One steering routine for shoppers and staff: follow the planned
 * waypoints, keep apart from neighbours, slow down with local density
 * (Weidmann), shoulder slowly past people who stand in the way, go round
 * the tail of the checkout line when there is room, and never enter a
 * fixture, a wall, the queue rope or another person.
 *
 * Steering only leans a walker away from others. What stops two people
 * ending up in the same place is the no-overlap rule in crowd.ts, applied
 * to every step after it: a step that would bring two people on the floor
 * closer than a body width is bent round the other person, swapped for a
 * sidestep, or not taken.
 */
import {
  bypassOpen, bypassZ, heads, keepApart, keptX, keptZ, moved, nav, push, senseCrowd, sepX, sepZ, spotTaken, standClear,
  stepX, stepZ, stopped, tryStep,
} from './crowd'
import { QUEUE_PATH_LINE } from './layout'
import { angleDelta, headingOf } from './geometry'
import { DT_S, MOVE } from './params'
import type { Mover } from './world'

const SENSE_AREA_M2 = Math.PI * MOVE.senseRadiusM * MOVE.senseRadiusM
const KEEP_RIGHT = 0.3
const LINE_X = QUEUE_PATH_LINE[0][0]
/** A step that keeps less than this share of its length has been stopped, and a way round is looked for. */
const PINNED_SHARE = 0.3
/** Ways round, as turns away from the intended step: a little to either side first, then square, then back and round. */
const TURN_COS = [Math.SQRT1_2, Math.SQRT1_2, 0, 0, -Math.SQRT1_2, -Math.SQRT1_2]
const TURN_SIN = [Math.SQRT1_2, -Math.SQRT1_2, 1, -1, Math.SQRT1_2, -Math.SQRT1_2]
/** A sidestep is shorter than a stride. */
const SIDESTEP_SHARE = 0.6
/** The most someone moves when stepping back to a body width as they stop: one pace, metres. */
const SETTLE_STEP_M = 0.35
/** Slower than this toward the next waypoint counts as getting nowhere, m/s. */
const NOWHERE_SPEED = 0.18

/** Share of free speed left at a local density, people per square metre (Weidmann, research). */
export function densitySpeedShare(rho: number): number {
  if (rho <= 0) return 1
  const share = 1 - Math.exp(-MOVE.weidmannGamma * (1 / rho - 1 / MOVE.weidmannRhoMax))
  return Math.min(1, Math.max(MOVE.minSpeedShare, share))
}

function arrive(m: Mover): void {
  m.vx = 0
  m.vz = 0
  m.stuckS = 0
  m.jamS = 0
  m.path.length = 0
}

/**
 * Advances one mover by one fixed step along its path. `self` is its index
 * in the neighbour grid. Returns true on the step it reaches the end of its
 * path (the path is then empty). `paceMps` caps the speed for someone
 * walking in file with others, who all keep one pace.
 */
export function walk(m: Mover, self: number, paceMps = Infinity): boolean {
  const path = m.path
  if (path.length === 0) return true
  let tgt = path[0]
  let dx = tgt[0] - m.x
  let dz = tgt[1] - m.z
  let d = Math.hypot(dx, dz)
  // Drop intermediate waypoints once reached, or once the next one is in plain view from close by.
  while (path.length > 1) {
    const nxt = path[1]
    const seen = d < MOVE.waypointReachM || (d < 1.1 && !m.noclip && nav.clearBetween(m.x, m.z, nxt[0], nxt[1]))
    if (!seen) break
    path.shift()
    tgt = path[0]
    dx = tgt[0] - m.x
    dz = tgt[1] - m.z
    d = Math.hypot(dx, dz)
  }
  const last = path.length === 1
  // Held up for a long time: the people standing in the way are asked to make room.
  const asking = m.jamS >= MOVE.giveWayAfterS
  // How close this walker may come to others: a body width, less while shouldering through.
  const apart = asking || m.slipS > 0 ? MOVE.squeezeApartM : MOVE.keepApartM
  let vmax = Math.min(m.freeSpeed, paceMps)
  if (last) vmax = Math.min(vmax, 0.25 + d * 2.2)
  if (last && d <= vmax * DT_S + MOVE.arriveM) {
    // The last short step onto the spot. Nobody ends a trip inside a body width of someone who is standing there:
    // shouldering is for getting past people, not for standing against them. Other people still walking are kept
    // off as on any step, or several heading for one spot would each wait for the rest to go first.
    if (keepApart(self, m.x, m.z, tgt[0], tgt[1], apart) && keptX === tgt[0] && keptZ === tgt[1]
      && !spotTaken(self, tgt[0], tgt[1])) {
      m.x = tgt[0]
      m.z = tgt[1]
      moved(self, m.x, m.z)
      stopped(self)
      arrive(m)
      return true
    }
    if (m.noclip) {
      // In a room doorway with someone standing right outside: wait for them to move on.
      m.vx = 0
      m.vz = 0
      return false
    }
  }
  // Someone is standing on the spot and is not about to leave it: this close to it is where the trip ends.
  if (last && !m.noclip && d <= MOVE.closeEnoughM && spotTaken(self, tgt[0], tgt[1])) {
    // Someone who shouldered up to here takes the step back that leaves a body width, when there is room for one.
    if (standClear(self, m.x, m.z) && Math.hypot(stepX - m.x, stepZ - m.z) <= SETTLE_STEP_M) {
      m.x = stepX
      m.z = stepZ
      moved(self, m.x, m.z)
    }
    stopped(self)
    arrive(m)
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
  // Straight toward the waypoint: what progress is measured along.
  const goX = dx / d
  const goZ = dz / d
  let ux = goX
  let uz = goZ
  if (m.noclip) {
    // Scripted hop through a room door: straight, nobody to avoid.
  } else if (m.slipS > 0) {
    // Held up for a while: stop giving way, turn sideways and shoulder through.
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
  const moveX = m.vx * DT_S
  const moveZ = m.vz * DT_S
  let toX = fromX + moveX
  let toZ = fromZ + moveZ
  let held = false
  if (!m.noclip) {
    const len = Math.hypot(moveX, moveZ)
    let took = tryStep(self, fromX, fromZ, toX, toZ, apart, false, asking)
    let endX = took ? stepX : fromX
    let endZ = took ? stepZ : fromZ
    if (len > 1e-6 && (endX - fromX) * moveX + (endZ - fromZ) * moveZ < PINNED_SHARE * len * len) {
      // Stopped by someone or something: try a sidestep, the nearest turn that is free as it stands.
      for (let t = 0; t < TURN_COS.length; t++) {
        const sideX = fromX + (moveX * TURN_COS[t] - moveZ * TURN_SIN[t]) * SIDESTEP_SHARE
        const sideZ = fromZ + (moveX * TURN_SIN[t] + moveZ * TURN_COS[t]) * SIDESTEP_SHARE
        if (!tryStep(self, fromX, fromZ, sideX, sideZ, apart, true)) continue
        took = true
        endX = stepX
        endZ = stepZ
        break
      }
    }
    held = !took || endX !== toX || endZ !== toZ
    toX = endX
    toZ = endZ
  }
  m.x = toX
  m.z = toZ
  moved(self, toX, toZ)
  if (held) {
    // Shouldered off the planned line, by a person or into a fixture. Keep
    // only the movement that really happened, so the walker slides along
    // the obstacle and a pinned walker reads as stuck, and plan round a
    // fixture when it now stands between the walker and the waypoint.
    m.vx = (m.x - fromX) / DT_S
    m.vz = (m.z - fromZ) / DT_S
    if (!nav.clearBetween(m.x, m.z, tgt[0], tgt[1])) {
      const way = nav.detour([m.x, m.z], [tgt[0], tgt[1]])
      if (way.length > 1) path.splice(0, 1, ...way)
    }
  }
  if (Math.hypot(m.vx, m.vz) > 0.05) m.heading += angleDelta(m.heading, headingOf(m.vx, m.vz)) * Math.min(1, DT_S * 9)
  if (m.noclip) return false
  if (((m.x - fromX) * goX + (m.z - fromZ) * goZ) / DT_S < NOWHERE_SPEED) {
    m.stuckS += DT_S
    m.jamS += DT_S
    if (m.stuckS > MOVE.stuckAfterS) {
      m.slipS = MOVE.slipForS
      m.stuckS = 0
    }
  } else {
    if (m.stuckS > 0) m.stuckS = Math.max(0, m.stuckS - DT_S * 0.5)
    if (m.jamS > 0) m.jamS = Math.max(0, m.jamS - DT_S * 0.5)
  }
  return false
}

/** Turns a standing mover smoothly toward the heading it should hold. */
export function turnToward(m: Mover, face: number): void {
  m.heading += angleDelta(m.heading, face) * Math.min(1, DT_S * 6)
}
