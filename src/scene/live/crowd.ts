/**
 * Keeps a smoothed pose for every shopper between snapshots, keyed by the
 * engine's interpolation id. The id never leaves this file: it is not drawn,
 * logged or stored anywhere else.
 */
import { MOTION_BLOCKING, MOTION_WAIT, MOTION_WALK, type ShopperView } from '../../sim/types'
import { C, damp, dampAngle } from './shared'

export const MAX_SHOPPERS = 256

const POSITION_LAMBDA = 11
const HEADING_LAMBDA = 7
/** Further than this in one step is a jump in time (seek or reset), not walking: cut instead of sliding across the store. */
const TELEPORT_M = 3.5
const GONE_BELOW = 0.04

export class Crowd {
  readonly alive = new Uint8Array(MAX_SHOPPERS)
  readonly x = new Float32Array(MAX_SHOPPERS)
  readonly z = new Float32Array(MAX_SHOPPERS)
  readonly heading = new Float32Array(MAX_SHOPPERS)
  /** 0 to 1, eases in when a figure appears and out when it leaves. */
  readonly scale = new Float32Array(MAX_SHOPPERS)
  /** 0 standing to 1 walking, eased, drives the bob and lean. */
  readonly walk = new Float32Array(MAX_SHOPPERS)
  /** 0 to 1 strength of the disc under the feet, and its eased colour. */
  readonly mark = new Float32Array(MAX_SHOPPERS)
  readonly markR = new Float32Array(MAX_SHOPPERS)
  readonly markG = new Float32Array(MAX_SHOPPERS)
  readonly markB = new Float32Array(MAX_SHOPPERS)
  /** 1 when the figure blocks the walkway, eased, so the red disc can be drawn larger. */
  readonly blocking = new Float32Array(MAX_SHOPPERS)
  /** 1 while the figure stands where the store cannot see: frozen at its last observed pose. */
  readonly ghost = new Uint8Array(MAX_SHOPPERS)
  readonly variant = new Uint8Array(MAX_SHOPPERS)
  /** Stable per-figure offset for stride and idle phase. */
  readonly phase = new Float32Array(MAX_SHOPPERS)

  private readonly key = new Uint32Array(MAX_SHOPPERS)
  private readonly seen = new Int32Array(MAX_SHOPPERS)
  private readonly tx = new Float32Array(MAX_SHOPPERS)
  private readonly tz = new Float32Array(MAX_SHOPPERS)
  private readonly th = new Float32Array(MAX_SHOPPERS)
  private readonly motion = new Uint8Array(MAX_SHOPPERS)
  private readonly zone = new Uint8Array(MAX_SHOPPERS)
  private readonly moving = new Uint8Array(MAX_SHOPPERS)
  private readonly slotOf = new Map<number, number>()
  private readonly free = new Int16Array(MAX_SHOPPERS)
  private freeTop = MAX_SHOPPERS
  private stamp = 0
  private primed = false

  constructor() {
    for (let i = 0; i < MAX_SHOPPERS; i++) this.free[i] = MAX_SHOPPERS - 1 - i
  }

  /** uncertain follows ShopperView.zone: 1 where that area cannot be seen right now. */
  update(view: ShopperView, uncertain: Uint8Array, dt: number): void {
    const stamp = ++this.stamp
    const n = Math.min(view.count, MAX_SHOPPERS)
    for (let i = 0; i < n; i++) {
      const key = view.id[i]
      let s = this.slotOf.get(key)
      if (s === undefined) {
        if (this.freeTop === 0) continue
        s = this.free[--this.freeTop]
        this.slotOf.set(key, s)
        this.key[s] = key
        this.alive[s] = 1
        this.x[s] = view.x[i]
        this.z[s] = view.z[i]
        this.heading[s] = view.heading[i]
        // The crowd that is already there when the page opens does not animate in.
        this.scale[s] = this.primed ? 0 : 1
        this.walk[s] = 0
        this.mark[s] = 0
        this.blocking[s] = 0
        this.ghost[s] = 0
        this.variant[s] = view.variant[i] & 7
        this.phase[s] = (key * 2.399963) % 6.2831853
        this.markR[s] = C.building.r; this.markG[s] = C.building.g; this.markB[s] = C.building.b
      }
      this.seen[s] = stamp
      this.tx[s] = view.x[i]
      this.tz[s] = view.z[i]
      this.th[s] = view.heading[i]
      this.motion[s] = view.motion[i]
      this.zone[s] = view.zone[i] < 6 ? view.zone[i] : 0
      this.moving[s] = view.motion[i] === MOTION_WALK && view.speed[i] > 0.05 ? 1 : 0
    }

    const snapNow = !this.primed
    for (let s = 0; s < MAX_SHOPPERS; s++) {
      if (!this.alive[s]) continue
      if (this.seen[s] !== stamp) {
        this.scale[s] = damp(this.scale[s], 0, 16, dt)
        this.mark[s] = damp(this.mark[s], 0, 16, dt)
        if (this.scale[s] < GONE_BELOW) {
          this.alive[s] = 0
          this.slotOf.delete(this.key[s])
          this.free[this.freeTop++] = s
        }
        continue
      }
      const hidden = uncertain[this.zone[s]] === 1
      if (hidden) {
        this.ghost[s] = 1
        this.walk[s] = damp(this.walk[s], 0, 10, dt)
        this.mark[s] = damp(this.mark[s], 0, 10, dt)
        this.scale[s] = damp(this.scale[s], 1, 12, dt)
        continue
      }
      const dx = this.tx[s] - this.x[s]
      const dz = this.tz[s] - this.z[s]
      if (this.ghost[s] === 1) {
        // Seen again. It reappears where it really is instead of sliding out of the frozen pose.
        this.ghost[s] = 0
        if (dx * dx + dz * dz > 1) {
          this.x[s] = this.tx[s]; this.z[s] = this.tz[s]; this.heading[s] = this.th[s]
          this.scale[s] = 0.5
        }
      } else if (dx * dx + dz * dz > TELEPORT_M * TELEPORT_M) {
        this.x[s] = this.tx[s]; this.z[s] = this.tz[s]; this.heading[s] = this.th[s]
        if (!snapNow) this.scale[s] = 0.5
      } else {
        const k = 1 - Math.exp(-POSITION_LAMBDA * dt)
        this.x[s] += dx * k
        this.z[s] += dz * k
        this.heading[s] = dampAngle(this.heading[s], this.th[s], HEADING_LAMBDA, dt)
      }
      this.scale[s] = damp(this.scale[s], 1, 12, dt)
      this.walk[s] = damp(this.walk[s], this.moving[s], 8, dt)

      const motion = this.motion[s]
      const standing = motion === MOTION_WAIT || motion === MOTION_BLOCKING
      this.mark[s] = snapNow ? (standing ? 1 : 0) : damp(this.mark[s], standing ? 1 : 0, 9, dt)
      if (standing) {
        const tint = motion === MOTION_BLOCKING ? C.blocked : C.building
        const k = snapNow ? 1 : 1 - Math.exp(-9 * dt)
        this.markR[s] += (tint.r - this.markR[s]) * k
        this.markG[s] += (tint.g - this.markG[s]) * k
        this.markB[s] += (tint.b - this.markB[s]) * k
        this.blocking[s] += ((motion === MOTION_BLOCKING ? 1 : 0) - this.blocking[s]) * k
      }
    }
    this.primed = true
  }
}
