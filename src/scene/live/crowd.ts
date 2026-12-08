/**
 * Keeps a smooth pose for every shopper between engine reports, keyed by the
 * engine's interpolation id. The id never leaves this file: it is not drawn,
 * logged or stored anywhere else.
 *
 * Four things are added to what the engine reports, all in the drawing only:
 * a queue steps forward as a ripple instead of as a block (queueRipple.ts),
 * people standing at a rack now and then take a half step or turn a little,
 * people waiting in a line stand each in their own way and shift about,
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
 * Appearing and leaving, per real second. Someone new fades in over about a third of a second where the engine
 * puts them, just outside the door line, and is whole after their first step; someone gone fades out a little
 * quicker. Nobody is ever drawn smaller than they are.
 */
const APPEAR_RATE = 9
const LEAVE_RATE = 14
/** Played fast, someone leaving walks on at no more than this many times real time while they fade. */
const LEAVE_ON_RATE = 3
/** Seen again far from where they were held: they reappear from this much, not from nothing. */
const REAPPEAR_FROM = 0.3
/**
 * Drawn pace, in metres per simulated second, above which a figure is walking.
 * Taken from what is drawn, not from the engine's own flag: a queue member
 * stepping forward is not "walking" to the engine, and would slide.
 */
const WALKING_ABOVE_MPS = 0.12
const PHASE_BROWSING = SHOPPER_PHASES.indexOf('browsing')
const PHASE_FIT_QUEUE = SHOPPER_PHASES.indexOf('fitQueue')
const PHASE_PAY_QUEUE = SHOPPER_PHASES.indexOf('payQueue')
const PHASE_PAYING = SHOPPER_PHASES.indexOf('paying')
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
const FIDGET_FIRST_S = 0.5
const FIDGET_EVERY_S = 2.5
const FIDGET_SPREAD_S = 5
const FIDGET_MPS = 0.42
/**
 * Waiting in a line. Nobody stands on the exact pitch or square to the back ahead: each person has their own
 * place a little to one side and a little forward or back of it, and their own way of standing turned (about one
 * in five stands half turned to the side, as people who came together do). That much is there in a frozen moment
 * too. While the store runs they also shift: every few seconds a small step, a turn of the body, a look back down
 * the line. Lanes are 1.4 m wide with the rope 0.7 m from the line, and the engine keeps 0.75 m between places
 * with a floor of 0.62 m (QUEUE.minGapM): two neighbours both at the end of their range are still 0.59 m apart.
 */
const QUEUE_SIDE_M = 0.09
const QUEUE_FORE_M = 0.07
const QUEUE_STEP_SIDE_M = 0.05
const QUEUE_STEP_FORE_M = 0.03
/** After a look back people face forward again soon: the next shift comes within these seconds. */
const QUEUE_LOOK_HOLD_S = 1.2
const QUEUE_LOOK_SPREAD_S = 1.6
/** A small change of facing, radians either way. */
const QUEUE_REAIM_RAD = 0.35
const QUEUE_EVERY_S = 1.5
const QUEUE_SPREAD_S = 3.5
/** Share of the people in a line who stand half turned, and how far, radians. */
const QUEUE_SIDEWAYS_SHARE = 0.2
const QUEUE_SIDEWAYS_RAD = 0.75
/** A look back down the line, or across the store: how far the body turns, radians, and how often of all shifts. */
const QUEUE_LOOK_RAD = 1.15
const QUEUE_LOOK_SHARE = 0.22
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

/**
 * What someone standing in this phase is doing: 1 busy with their hands in front of them (browsing at a rack, or
 * at the counter handing over what they are buying), -1 queueing, 0 neither.
 */
function doingIn(phase: number): number {
  if (phase === PHASE_BROWSING || phase === PHASE_PAYING) return 1
  return phase === PHASE_PAY_QUEUE || phase === PHASE_FIT_QUEUE ? -1 : 0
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
  /** 0 to 1: how much of the figure is there. Eases in when it appears and out when it leaves; it is drawn full size throughout. */
  readonly shown = new Float32Array(MAX_SHOPPERS)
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
  /**
   * The half step at a rack or in a line: where it is now (world metres from the engine's place), where it is
   * going (to the figure's left and forward of its own place), the turn that goes with it, when the next one is
   * due and how many there have been.
   */
  private readonly ox = new Float32Array(MAX_SHOPPERS)
  private readonly oz = new Float32Array(MAX_SHOPPERS)
  private readonly gSide = new Float32Array(MAX_SHOPPERS)
  private readonly gFore = new Float32Array(MAX_SHOPPERS)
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

      const still = this.espeed[s] < STANDING_BELOW_MPS
      const browsing = phase === PHASE_BROWSING && still
      const waiting = (phase === PHASE_PAY_QUEUE || phase === PHASE_FIT_QUEUE) && still
      // Heading 0 faces +z: forward is (sin, cos), the figure's left is (cos, -sin).
      const sin = Math.sin(this.eh[s])
      const cos = Math.cos(this.eh[s])
      // Someone's own place and way of standing in a line: there in a frozen moment too.
      let homeSide = 0
      let homeFore = 0
      let homeTurn = 0
      if (waiting) {
        const p = this.person[s] % 9973
        homeSide = (hash(p, 2) * 2 - 1) * QUEUE_SIDE_M
        homeFore = (hash(p, 3) * 2 - 1) * QUEUE_FORE_M
        homeTurn = hash(p, 4) < QUEUE_SIDEWAYS_SHARE
          ? (hash(p, 5) < 0.5 ? -1 : 1) * QUEUE_SIDEWAYS_RAD * (0.7 + 0.6 * hash(p, 6))
          : (hash(p, 1) * 2 - 1) * QUEUE_TURN_RAD
      }
      if ((browsing || waiting) && unhurried) {
        if (this.fidgetAtS[s] === 0) {
          this.fidgetAtS[s] = timeS + FIDGET_FIRST_S + (waiting ? QUEUE_SPREAD_S : FIDGET_SPREAD_S) * hash(s, 0)
        }
        if (timeS >= this.fidgetAtS[s]) {
          const n = ++this.fidgets[s]
          const kind = hash(s, n * 4 + 1)
          let side = 0
          let fore = 0
          if (browsing) {
            // One time in three they come back to where they stood.
            const back = kind < 0.33
            side = back ? 0 : (hash(s, n * 4 + 2) * 2 - 1) * FIDGET_SIDE_M
            fore = back ? 0 : (hash(s, n * 4 + 3) * 2 - 1) * FIDGET_FORE_M
            this.turned[s] = back ? 0 : (hash(s, n * 4 + 4) * 2 - 1) * FIDGET_TURN_RAD
            this.fidgetAtS[s] = timeS + FIDGET_EVERY_S + FIDGET_SPREAD_S * hash(s, n * 4 + 5)
          } else if (kind < QUEUE_LOOK_SHARE) {
            // A look back down the line or across the store, feet where they are. They face forward again soon.
            const way = hash(s, n * 4 + 2) < 0.5 ? -1 : 1
            this.turned[s] = way * QUEUE_LOOK_RAD * (0.7 + 0.6 * hash(s, n * 4 + 3)) - homeTurn
            side = this.gSide[s]
            fore = this.gFore[s]
            this.fidgetAtS[s] = timeS + QUEUE_LOOK_HOLD_S + QUEUE_LOOK_SPREAD_S * hash(s, n * 4 + 5)
          } else {
            // A small step and a change of facing; one time in three back to their own place and stance.
            const back = kind > 0.74
            side = back ? 0 : (hash(s, n * 4 + 2) * 2 - 1) * QUEUE_STEP_SIDE_M
            fore = back ? 0 : (hash(s, n * 4 + 3) * 2 - 1) * QUEUE_STEP_FORE_M
            this.turned[s] = back ? 0 : (hash(s, n * 4 + 4) * 2 - 1) * QUEUE_REAIM_RAD
            this.fidgetAtS[s] = timeS + QUEUE_EVERY_S + QUEUE_SPREAD_S * hash(s, n * 4 + 5)
          }
          this.gSide[s] = side
          this.gFore[s] = fore
        }
      } else {
        this.gSide[s] = 0
        this.gFore[s] = 0
        this.turned[s] = 0
        this.fidgetAtS[s] = 0
      }
      const side = homeSide + this.gSide[s]
      const fore = homeFore + this.gFore[s]
      const dx = cos * side + sin * fore - this.ox[s]
      const dz = -sin * side + cos * fore - this.oz[s]
      const d = Math.hypot(dx, dz)
      if (d > 1e-4) {
        const step = cut ? d : Math.min(d, (browsing || waiting ? FIDGET_MPS : FIDGET_RETURN_MPS) * simDtS)
        this.ox[s] += (dx / d) * step
        this.oz[s] += (dz / d) * step
      }
      this.px[s] = this.tx[s]
      this.pz[s] = this.tz[s]
      this.tx[s] = this.ex[s]
      this.tz[s] = this.ez[s]
      this.th[s] = this.eh[s] + this.turned[s] + homeTurn
    }
    // The lines place their members along the queue; everyone's own offset goes on top of that place.
    this.payLine.step(payPath(layout), this.payMembers, pay, this.ex, this.ez, this.tx, this.tz, simDtS)
    this.fitLine.step(FITTING_QUEUE_PATH, this.fitMembers, fit, this.ex, this.ez, this.tx, this.tz, simDtS)
    for (let s = 0; s < MAX_SHOPPERS; s++) {
      if (!this.alive[s] || this.seen[s] !== stamp) continue
      this.tx[s] += this.ox[s]
      this.tz[s] += this.oz[s]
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
        this.shown[s] = this.primed ? 0 : 1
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
        this.gSide[s] = 0
        this.gFore[s] = 0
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
        // Gone from the store: they walk on out through the door as they fade, they do not stop on the threshold.
        const onM = this.pace[s] * Math.min(simFrameS, dt * LEAVE_ON_RATE)
        this.x[s] += Math.sin(this.heading[s]) * onM
        this.z[s] += Math.cos(this.heading[s]) * onM
        this.walked[s] += onM * share
        this.shown[s] = damp(this.shown[s], 0, LEAVE_RATE, dt)
        this.blocking[s] = damp(this.blocking[s], 0, 16, dt)
        if (this.shown[s] < GONE_BELOW) {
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
        this.shown[s] = damp(this.shown[s], 1, APPEAR_RATE, dt)
        continue
      }
      const dx = this.tx[s] - this.ix[s]
      const dz = this.tz[s] - this.iz[s]
      if (this.ghost[s] === 1) {
        // Seen again. It reappears where it really is instead of sliding out of the frozen pose.
        this.ghost[s] = 0
        if (dx * dx + dz * dz > 1) {
          this.place(s)
          this.shown[s] = REAPPEAR_FROM
        } else {
          this.fx[s] = this.ix[s]
          this.fz[s] = this.iz[s]
        }
      } else if (clock.stepped) {
        if (clock.cut || dx * dx + dz * dz > cutSq) {
          // A jump in time (seek or reset), not walking: cut instead of sliding across the store. A cut is a
          // cut: the figure is simply there, whole, the way a still is taken.
          this.place(s)
          this.shown[s] = 1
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
      this.shown[s] = damp(this.shown[s], 1, APPEAR_RATE, dt)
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
