/**
 * Keeps a smooth pose for every shopper between engine reports, keyed by the
 * engine's interpolation id. The id never leaves this file: it is not drawn,
 * logged or stored anywhere else.
 *
 * Four things are added to what the engine reports, all in the drawing only:
 * a queue steps forward as a ripple instead of as a block (queueRipple.ts),
 * people standing at a rack now and then take a half step or turn a little,
 * someone the engine has stopped slows over their last half metre instead of
 * halting between two frames, and each slot says what its figure is doing
 * (browsing, queueing) so the figure can be posed for it.
 *
 * A paused store is a frozen moment. Whether someone is walking is normally
 * read off what is drawn, and nothing drawn moves while the simulation
 * stands still, so paused it is read off the engine once and then held:
 * walkers stay in mid stride instead of settling into a standing pose.
 */
import { FITTING_QUEUE_PATH } from '../../sim/layout'
import { payPath } from '../../sim/queues'
import { MOTION_BLOCKING, SHOPPER_PHASES, type QueueLayout, type ShopperView } from '../../sim/types'
import { QueueRipple } from './queueRipple'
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
const PHASE_BROWSING = SHOPPER_PHASES.indexOf('browsing')
const PHASE_FIT_QUEUE = SHOPPER_PHASES.indexOf('fitQueue')
const PHASE_PAY_QUEUE = SHOPPER_PHASES.indexOf('payQueue')
const PHASE_EXITING = SHOPPER_PHASES.indexOf('exiting')

/** Engine speed below which a shopper is standing, m/s. */
const STANDING_BELOW_MPS = 0.05
/**
 * The half step of someone looking along a rack: how far to either side and
 * towards or away from it, how far they turn, how often (simulated seconds)
 * and how fast. Two neighbours at a rack stand 0.72 m apart and the engine keeps standing people 0.50 m apart
 * (MOVE.keepApartM): with both stepping towards each other they are still 0.50 m apart.
 */
const FIDGET_SIDE_M = 0.11
const FIDGET_FORE_M = 0.05
const FIDGET_TURN_RAD = 0.5
const FIDGET_FIRST_S = 1
const FIDGET_EVERY_S = 4
const FIDGET_SPREAD_S = 7
const FIDGET_MPS = 0.42
/** Walking away, the offset is given back at this pace. */
const FIDGET_RETURN_MPS = 0.9
/** Faster than this, a half step would be over in a frame and read as jitter: people stand still at their racks. */
const FIDGET_MAX_RATE = 4
/**
 * Coming to a stop. The engine halts a walker within one of its steps when the way ahead is taken; drawn like
 * that, someone reaching the back of a queue freezes in mid stride. When the engine reports a walker stopped who
 * is still drawn at a walking pace, the figure covers what is left (the engine step it runs behind) at a pace
 * that falls with the distance: this deceleration, down to a last creep. It ends exactly where the engine has
 * it, about half a second later.
 */
const ARRIVE_DECEL_MPS2 = 2
const ARRIVE_CREEP_MPS = 0.1
/** Only someone drawn at more than this pace has a stop worth easing: the engine itself slows people onto a spot, and the ripple eases a queue's shuffle. */
const ARRIVE_FROM_MPS = 0.7
/** A target that moved more than this since the last report is on its way again. */
const STOPPED_M = 0.02
const ARRIVED_M = 0.006
/** How far someone waiting in a line stands turned from it, either way, by person: nobody queues square to the person ahead. */
const QUEUE_TURN_RAD = 0.24

/** A stable number for a person from the engine's id. One way: the id cannot be read back from it. */
function personOf(key: number): number {
  let h = Math.imul(key ^ 0x9e3779b9, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

/** What someone standing in this phase is doing: 1 browsing, -1 queueing, 0 neither. */
function doingIn(phase: number): number {
  return phase === PHASE_BROWSING ? 1 : phase === PHASE_PAY_QUEUE || phase === PHASE_FIT_QUEUE ? -1 : 0
}

/** Stable pseudo-random number in [0, 1) for a slot and a count. */
function hash(slot: number, n: number): number {
  const v = Math.sin(slot * 127.1 + n * 269.5 + 7.7) * 43758.5453
  return v - Math.floor(v)
}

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
  /** Drawn pace in metres per simulated second, eased: the length of the figure's step follows it. */
  readonly pace = new Float32Array(MAX_SHOPPERS)
  /** 1 while the figure stands in the walkway through-route, eased: drives its floor ring and its tone. */
  readonly blocking = new Float32Array(MAX_SHOPPERS)
  /** 0 to 1, eased: a shopping bag in hand once the shopper has paid. */
  readonly bag = new Float32Array(MAX_SHOPPERS)
  /** What a standing figure is doing, eased: towards 1 browsing at a rack, towards -1 waiting in a queue, 0 otherwise. */
  readonly activity = new Float32Array(MAX_SHOPPERS)
  /** 1 while the figure stands where the store cannot see: frozen at its last observed pose. */
  readonly ghost = new Uint8Array(MAX_SHOPPERS)
  readonly variant = new Uint8Array(MAX_SHOPPERS)
  /** A stable number per person, for looks and rhythm: the same person is drawn the same in whichever slot. */
  readonly person = new Uint32Array(MAX_SHOPPERS)
  /** The engine's phase, an index into SHOPPER_PHASES. */
  readonly phase = new Uint8Array(MAX_SHOPPERS)

  private readonly key = new Uint32Array(MAX_SHOPPERS)
  private readonly seen = new Int32Array(MAX_SHOPPERS)
  /** Where the engine last reported the figure. */
  private readonly ex = new Float32Array(MAX_SHOPPERS)
  private readonly ez = new Float32Array(MAX_SHOPPERS)
  private readonly eh = new Float32Array(MAX_SHOPPERS)
  private readonly espeed = new Float32Array(MAX_SHOPPERS)
  /** Where the figure is drawn towards: the engine's place, or its place in the queue ripple, plus its half step at a rack. */
  private readonly tx = new Float32Array(MAX_SHOPPERS)
  private readonly tz = new Float32Array(MAX_SHOPPERS)
  private readonly th = new Float32Array(MAX_SHOPPERS)
  /** Where it was drawn towards one report earlier: a target that has not moved means the engine has stopped the figure. */
  private readonly px = new Float32Array(MAX_SHOPPERS)
  private readonly pz = new Float32Array(MAX_SHOPPERS)
  /** Where the figure was drawn when that report arrived, and where along the way it is now. */
  private readonly fx = new Float32Array(MAX_SHOPPERS)
  private readonly fz = new Float32Array(MAX_SHOPPERS)
  private readonly ix = new Float32Array(MAX_SHOPPERS)
  private readonly iz = new Float32Array(MAX_SHOPPERS)
  /** Above 0 while the figure is slowing into a stop: the pace it came in at, metres per simulated second. */
  private readonly arriving = new Float32Array(MAX_SHOPPERS)
  private readonly motion = new Uint8Array(MAX_SHOPPERS)
  private readonly zone = new Uint8Array(MAX_SHOPPERS)
  private readonly paid = new Uint8Array(MAX_SHOPPERS)
  /** The half step at a rack: where it is now, where it is going, the turn that goes with it, when the next one is due and how many there have been. */
  private readonly ox = new Float32Array(MAX_SHOPPERS)
  private readonly oz = new Float32Array(MAX_SHOPPERS)
  private readonly gx = new Float32Array(MAX_SHOPPERS)
  private readonly gz = new Float32Array(MAX_SHOPPERS)
  private readonly turned = new Float32Array(MAX_SHOPPERS)
  private readonly fidgetAtS = new Float32Array(MAX_SHOPPERS)
  private readonly fidgets = new Uint16Array(MAX_SHOPPERS)
  private readonly slotOf = new Map<number, number>()
  private readonly free = new Int16Array(MAX_SHOPPERS)
  private readonly clock = new StepClock()
  private readonly payLine = new QueueRipple(MAX_SHOPPERS)
  private readonly fitLine = new QueueRipple(MAX_SHOPPERS)
  private readonly payMembers = new Int16Array(MAX_SHOPPERS)
  private readonly fitMembers = new Int16Array(MAX_SHOPPERS)
  private layout: QueueLayout | null = null
  private lastReportS = Number.NaN
  private freeTop = MAX_SHOPPERS
  private stamp = 0
  private primed = false

  constructor() {
    for (let i = 0; i < MAX_SHOPPERS; i++) this.free[i] = MAX_SHOPPERS - 1 - i
  }

  /** Puts a figure where the engine has it, with nothing drawn before to go by: it walks or stands as the engine says. */
  private place(s: number): void {
    const walking = this.espeed[s] > WALKING_ABOVE_MPS ? 1 : 0
    this.walk[s] = walking
    this.pace[s] = this.espeed[s]
    this.activity[s] = doingIn(this.phase[s]) * (1 - walking)
    this.x[s] = this.tx[s]
    this.z[s] = this.tz[s]
    this.ix[s] = this.tx[s]
    this.iz[s] = this.tz[s]
    this.fx[s] = this.tx[s]
    this.fz[s] = this.tz[s]
    this.heading[s] = this.th[s]
    this.arriving[s] = 0
  }

  /**
   * A new engine report: decides where each figure is drawn towards. Queue
   * members take their place in the ripple, people at a rack their half step.
   */
  private retarget(timeS: number, simDtS: number, rate: number, layout: QueueLayout, stamp: number, cut: boolean): void {
    if (cut || layout !== this.layout) {
      this.payLine.reset()
      if (cut) this.fitLine.reset()
      this.layout = layout
    }
    let pay = 0
    let fit = 0
    const unhurried = rate <= FIDGET_MAX_RATE && !cut
    for (let s = 0; s < MAX_SHOPPERS; s++) {
      if (!this.alive[s] || this.seen[s] !== stamp) continue
      const phase = this.phase[s]
      if (phase === PHASE_PAY_QUEUE) this.payMembers[pay++] = s
      else this.payLine.leave(s)
      if (phase === PHASE_FIT_QUEUE) this.fitMembers[fit++] = s
      else this.fitLine.leave(s)

      const standing = phase === PHASE_BROWSING && this.espeed[s] < STANDING_BELOW_MPS
      if (standing && unhurried) {
        if (this.fidgetAtS[s] === 0) this.fidgetAtS[s] = timeS + FIDGET_FIRST_S + FIDGET_SPREAD_S * hash(s, 0)
        if (timeS >= this.fidgetAtS[s]) {
          const n = ++this.fidgets[s]
          // One time in three they come back to where they stood.
          const back = hash(s, n * 4 + 1) < 0.33
          const side = back ? 0 : (hash(s, n * 4 + 2) * 2 - 1) * FIDGET_SIDE_M
          const fore = back ? 0 : (hash(s, n * 4 + 3) * 2 - 1) * FIDGET_FORE_M
          // Heading 0 faces +z: forward is (sin, cos), the figure's left is (cos, -sin).
          const sin = Math.sin(this.eh[s])
          const cos = Math.cos(this.eh[s])
          this.gx[s] = cos * side + sin * fore
          this.gz[s] = -sin * side + cos * fore
          this.turned[s] = back ? 0 : (hash(s, n * 4 + 4) * 2 - 1) * FIDGET_TURN_RAD
          this.fidgetAtS[s] = timeS + FIDGET_EVERY_S + FIDGET_SPREAD_S * hash(s, n * 4 + 5)
        }
      } else {
        this.gx[s] = 0
        this.gz[s] = 0
        this.turned[s] = 0
        this.fidgetAtS[s] = 0
      }
      const dx = this.gx[s] - this.ox[s]
      const dz = this.gz[s] - this.oz[s]
      const d = Math.hypot(dx, dz)
      if (d > 1e-4) {
        const step = cut ? d : Math.min(d, (standing ? FIDGET_MPS : FIDGET_RETURN_MPS) * simDtS)
        this.ox[s] += (dx / d) * step
        this.oz[s] += (dz / d) * step
      }
      this.px[s] = this.tx[s]
      this.pz[s] = this.tz[s]
      this.tx[s] = this.ex[s] + this.ox[s]
      this.tz[s] = this.ez[s] + this.oz[s]
      const waiting = (phase === PHASE_PAY_QUEUE || phase === PHASE_FIT_QUEUE) && this.espeed[s] < STANDING_BELOW_MPS
      this.th[s] = this.eh[s] + this.turned[s] + (waiting ? (hash(this.person[s] % 9973, 1) * 2 - 1) * QUEUE_TURN_RAD : 0)
    }
    this.payLine.step(payPath(layout), this.payMembers, pay, this.ex, this.ez, this.tx, this.tz, simDtS)
    this.fitLine.step(FITTING_QUEUE_PATH, this.fitMembers, fit, this.ex, this.ez, this.tx, this.tz, simDtS)
    for (let s = 0; s < MAX_SHOPPERS; s++) {
      if (!this.alive[s] || this.seen[s] !== stamp) continue
      if (!unhurried) this.arriving[s] = 0
      else if (this.arriving[s] > 0) {
        if (Math.hypot(this.tx[s] - this.px[s], this.tz[s] - this.pz[s]) >= STOPPED_M) this.arriving[s] = 0
      } else if (
        this.espeed[s] < STANDING_BELOW_MPS && this.pace[s] > ARRIVE_FROM_MPS && this.ghost[s] === 0
        // Not someone stepping forward in a queue: the ripple eases that step itself.
        && !this.payLine.moving(s) && !this.fitLine.moving(s)
      ) this.arriving[s] = this.pace[s]
    }
  }

  /**
   * uncertain follows ShopperView.zone: 1 where that area cannot be seen right
   * now. timeS is the snapshot's simulated time, rate the playback speed,
   * layout the checkout queue's current layout and playing false while the
   * simulation is paused.
   */
  update(view: ShopperView, uncertain: Uint8Array, dt: number, timeS: number, rate: number, layout: QueueLayout, playing = true): void {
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
        this.walked[s] = 0
        this.blocking[s] = 0
        // Someone who is already leaving when first seen carries the bag from the start.
        this.bag[s] = view.phase[i] === PHASE_EXITING ? 1 : 0
        this.ghost[s] = 0
        this.variant[s] = view.variant[i] & 7
        this.person[s] = personOf(key)
        this.arriving[s] = 0
        this.ox[s] = 0
        this.oz[s] = 0
        this.gx[s] = 0
        this.gz[s] = 0
        this.turned[s] = 0
        this.fidgetAtS[s] = 0
        this.fidgets[s] = 0
        this.payLine.leave(s)
        this.fitLine.leave(s)
      }
      this.seen[s] = stamp
      this.ex[s] = view.x[i]
      this.ez[s] = view.z[i]
      this.eh[s] = view.heading[i]
      this.espeed[s] = view.speed[i]
      this.phase[s] = view.phase[i]
      if (isNew) {
        this.tx[s] = this.ex[s]
        this.tz[s] = this.ez[s]
        this.th[s] = this.eh[s]
        this.place(s)
      }
      this.motion[s] = view.motion[i]
      this.zone[s] = view.zone[i] < 6 ? view.zone[i] : 0
      this.paid[s] = view.phase[i] === PHASE_EXITING ? 1 : 0
    }
    if (clock.stepped) {
      const simDtS = timeS - this.lastReportS
      this.lastReportS = timeS
      this.retarget(timeS, clock.cut || !(simDtS > 0) ? 0 : simDtS, rate, layout, stamp, clock.cut)
    }

    const snapNow = !this.primed
    const smooth = 1 - Math.exp(-smoothLambda(rate) * dt)
    const turn = headingLambda(rate)
    const share = gaitShare(rate)
    const cutSq = clock.cutDistanceM * clock.cutDistanceM
    const simFrameS = dt * Math.max(rate, 1)
    const walkingStepM = WALKING_ABOVE_MPS * simFrameS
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
        this.pace[s] = 0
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
      let stepM: number
      if (this.arriving[s] > 0) {
        const ax = this.tx[s] - this.x[s]
        const az = this.tz[s] - this.z[s]
        const left = Math.hypot(ax, az)
        if (left <= ARRIVED_M) {
          stepM = left
          this.x[s] = this.tx[s]
          this.z[s] = this.tz[s]
          this.arriving[s] = 0
        } else {
          const pace = Math.min(this.arriving[s], Math.sqrt(2 * ARRIVE_DECEL_MPS2 * left) + ARRIVE_CREEP_MPS)
          stepM = Math.min(left, pace * simFrameS)
          this.x[s] += (ax / left) * stepM
          this.z[s] += (az / left) * stepM
        }
        // The straight-line pose follows along, so walking on from here starts where the figure is drawn.
        this.ix[s] = this.x[s]
        this.iz[s] = this.z[s]
        this.fx[s] = this.x[s]
        this.fz[s] = this.z[s]
      } else {
        this.ix[s] = this.fx[s] + (this.tx[s] - this.fx[s]) * clock.progress
        this.iz[s] = this.fz[s] + (this.tz[s] - this.fz[s]) * clock.progress
        const mx = (this.ix[s] - this.x[s]) * smooth
        const mz = (this.iz[s] - this.z[s]) * smooth
        this.x[s] += mx
        this.z[s] += mz
        stepM = Math.hypot(mx, mz)
      }
      this.walked[s] += stepM * share
      this.heading[s] = dampAngle(this.heading[s], this.th[s], turn, dt)
      this.scale[s] = damp(this.scale[s], 1, 12, dt)
      if (playing) {
        this.pace[s] = damp(this.pace[s], simFrameS > 0 ? stepM / simFrameS : 0, 7, dt)
        this.walk[s] = damp(this.walk[s], stepM > walkingStepM ? 1 : 0, 8, dt)
        // A gesture belongs to standing: it lets go as soon as the figure steps off.
        this.activity[s] = damp(this.activity[s], doingIn(this.phase[s]) * (1 - this.walk[s]), 3, dt)
      }

      const blocking = this.motion[s] === MOTION_BLOCKING ? 1 : 0
      this.blocking[s] = snapNow ? blocking : damp(this.blocking[s], blocking, 9, dt)
      this.bag[s] = snapNow ? this.paid[s] : damp(this.bag[s], this.paid[s], 6, dt)
    }
    this.primed = true
  }
}
