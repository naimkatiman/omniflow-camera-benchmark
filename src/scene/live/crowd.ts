/**
 * Keeps a smooth pose for every shopper between engine reports, keyed by the
 * engine's interpolation id. The id never leaves this file: it is not drawn,
 * logged or stored anywhere else.
 */
import { MOTION_BLOCKING, SHOPPER_PHASES, type ShopperView } from '../../sim/types'
import { damp, dampAngle } from './shared'
import { StepClock, gaitShare, headingLambda, smoothLambda } from './stepClock'

export const MAX_SHOPPERS = 256

const GONE_BELOW = 0.04
/**
 * Drawn pace, in metres per simulated second, above which a figure is walking.
 * Taken from what is drawn, not from the engine's own flag: a queue member
 * stepping forward is not "walking" to the engine, and would slide.
 */
const WALKING_ABOVE_MPS = 0.12
const PHASE_EXITING = SHOPPER_PHASES.indexOf('exiting')

export class Crowd {
  readonly alive = new Uint8Array(MAX_SHOPPERS)
  readonly x = new Float32Array(MAX_SHOPPERS)
  readonly z = new Float32Array(MAX_SHOPPERS)
  readonly heading = new Float32Array(MAX_SHOPPERS)
  /** 0 to 1, eases in when a figure appears and out when it leaves. */
  readonly scale = new Float32Array(MAX_SHOPPERS)
  /** 0 standing to 1 walking, eased. */
  readonly walk = new Float32Array(MAX_SHOPPERS)
  /** Metres that count toward the walk cycle (see gaitShare). */
  readonly walked = new Float32Array(MAX_SHOPPERS)
  /** 1 while the figure stands in the walkway through-route, eased: drives its floor ring and its tone. */
  readonly blocking = new Float32Array(MAX_SHOPPERS)
  /** 0 to 1, eased: a shopping bag in hand once the shopper has paid. */
  readonly bag = new Float32Array(MAX_SHOPPERS)
  /** 1 while the figure stands where the store cannot see: frozen at its last observed pose. */
  readonly ghost = new Uint8Array(MAX_SHOPPERS)
  readonly variant = new Uint8Array(MAX_SHOPPERS)

  private readonly key = new Uint32Array(MAX_SHOPPERS)
  private readonly seen = new Int32Array(MAX_SHOPPERS)
  /** Where the engine last reported the figure. */
  private readonly tx = new Float32Array(MAX_SHOPPERS)
  private readonly tz = new Float32Array(MAX_SHOPPERS)
  private readonly th = new Float32Array(MAX_SHOPPERS)
  /** Where the figure was drawn when that report arrived, and where along the way it is now. */
  private readonly fx = new Float32Array(MAX_SHOPPERS)
  private readonly fz = new Float32Array(MAX_SHOPPERS)
  private readonly ix = new Float32Array(MAX_SHOPPERS)
  private readonly iz = new Float32Array(MAX_SHOPPERS)
  private readonly motion = new Uint8Array(MAX_SHOPPERS)
  private readonly zone = new Uint8Array(MAX_SHOPPERS)
  private readonly paid = new Uint8Array(MAX_SHOPPERS)
  private readonly slotOf = new Map<number, number>()
  private readonly free = new Int16Array(MAX_SHOPPERS)
  private readonly clock = new StepClock()
  private freeTop = MAX_SHOPPERS
  private stamp = 0
  private primed = false

  constructor() {
    for (let i = 0; i < MAX_SHOPPERS; i++) this.free[i] = MAX_SHOPPERS - 1 - i
  }

  private place(s: number): void {
    this.x[s] = this.tx[s]
    this.z[s] = this.tz[s]
    this.ix[s] = this.tx[s]
    this.iz[s] = this.tz[s]
    this.fx[s] = this.tx[s]
    this.fz[s] = this.tz[s]
    this.heading[s] = this.th[s]
  }

  /**
   * uncertain follows ShopperView.zone: 1 where that area cannot be seen right
   * now. timeS is the snapshot's simulated time and rate the playback speed.
   */
  update(view: ShopperView, uncertain: Uint8Array, dt: number, timeS: number, rate: number): void {
    const stamp = ++this.stamp
    const clock = this.clock
    clock.tick(timeS, dt, rate)
    const n = Math.min(view.count, MAX_SHOPPERS)
    for (let i = 0; i < n; i++) {
      const key = view.id[i]
      let s = this.slotOf.get(key)
      const isNew = s === undefined
      if (s === undefined) {
        if (this.freeTop === 0) continue
        s = this.free[--this.freeTop]
        this.slotOf.set(key, s)
        this.key[s] = key
        this.alive[s] = 1
        // The crowd that is already there when the page opens does not animate in.
        this.scale[s] = this.primed ? 0 : 1
        this.walk[s] = 0
        this.walked[s] = 0
        this.blocking[s] = 0
        // Someone who is already leaving when first seen carries the bag from the start.
        this.bag[s] = view.phase[i] === PHASE_EXITING ? 1 : 0
        this.ghost[s] = 0
        this.variant[s] = view.variant[i] & 7
      }
      this.seen[s] = stamp
      this.tx[s] = view.x[i]
      this.tz[s] = view.z[i]
      this.th[s] = view.heading[i]
      if (isNew) this.place(s)
      this.motion[s] = view.motion[i]
      this.zone[s] = view.zone[i] < 6 ? view.zone[i] : 0
      this.paid[s] = view.phase[i] === PHASE_EXITING ? 1 : 0
    }

    const snapNow = !this.primed
    const smooth = 1 - Math.exp(-smoothLambda(rate) * dt)
    const turn = headingLambda(rate)
    const share = gaitShare(rate)
    const cutSq = clock.cutDistanceM * clock.cutDistanceM
    const walkingStepM = WALKING_ABOVE_MPS * dt * Math.max(rate, 1)
    for (let s = 0; s < MAX_SHOPPERS; s++) {
      if (!this.alive[s]) continue
      if (this.seen[s] !== stamp) {
        this.scale[s] = damp(this.scale[s], 0, 16, dt)
        this.blocking[s] = damp(this.blocking[s], 0, 16, dt)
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
        this.blocking[s] = damp(this.blocking[s], 0, 10, dt)
        this.scale[s] = damp(this.scale[s], 1, 12, dt)
        continue
      }
      const dx = this.tx[s] - this.ix[s]
      const dz = this.tz[s] - this.iz[s]
      if (this.ghost[s] === 1) {
        // Seen again. It reappears where it really is instead of sliding out of the frozen pose.
        this.ghost[s] = 0
        if (dx * dx + dz * dz > 1) {
          this.place(s)
          this.scale[s] = 0.5
        } else {
          this.fx[s] = this.ix[s]
          this.fz[s] = this.iz[s]
        }
      } else if (clock.stepped) {
        if (clock.cut || dx * dx + dz * dz > cutSq) {
          // A jump in time (seek or reset), not walking: cut instead of sliding across the store.
          this.place(s)
          if (!snapNow) this.scale[s] = 0.5
        } else {
          this.fx[s] = this.ix[s]
          this.fz[s] = this.iz[s]
        }
      }
      this.ix[s] = this.fx[s] + (this.tx[s] - this.fx[s]) * clock.progress
      this.iz[s] = this.fz[s] + (this.tz[s] - this.fz[s]) * clock.progress
      const mx = (this.ix[s] - this.x[s]) * smooth
      const mz = (this.iz[s] - this.z[s]) * smooth
      this.x[s] += mx
      this.z[s] += mz
      const stepM = Math.hypot(mx, mz)
      this.walked[s] += stepM * share
      this.heading[s] = dampAngle(this.heading[s], this.th[s], turn, dt)
      this.scale[s] = damp(this.scale[s], 1, 12, dt)
      this.walk[s] = damp(this.walk[s], stepM > walkingStepM ? 1 : 0, 8, dt)

      const blocking = this.motion[s] === MOTION_BLOCKING ? 1 : 0
      this.blocking[s] = snapNow ? blocking : damp(this.blocking[s], blocking, 9, dt)
      this.bag[s] = snapNow ? this.paid[s] : damp(this.bag[s], this.paid[s], 6, dt)
    }
    this.primed = true
  }
}
