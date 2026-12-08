/**
 * How a queue is drawn stepping forward. The engine moves every member one
 * place in the same step, which on screen is a line that stands frozen and
 * then lurches as a block. A real line moves as a ripple: the person behind
 * steps once the person ahead has opened a gap. This keeps, for every member
 * standing on the queue's line, a drawn place along that line and lets it
 * follow the engine's place under that one rule, head first. Nobody is ever
 * drawn ahead of where the engine has them, and nobody closes in on the
 * person in front. Nobody stands exactly on the line either: each member
 * keeps a few centimetres to one side of it, their own, the whole way.
 *
 * It runs once per engine report and works in simulated seconds, so the
 * ripple is the same at every playback speed.
 */
import { QUEUE_SPACING_M, type Pt } from '../../sim/layout'
import { QUEUE } from '../../sim/params'

/** A member further than this from the queue's line is walking to it: drawn where the engine has them. */
const ON_LINE_M = 0.12
/** Pace of the step forward, metres per simulated second: a little quicker than the engine's shuffle, so the tail catches up between departures. */
const STEP_MPS = 0.9
/** Pace of someone several places behind where they should be (a re-laid queue walking its lanes). */
const CATCH_UP_MPS = 1.3
const CATCH_UP_BEYOND_M = QUEUE_SPACING_M * 1.6
/** The last part of a step is taken slower, down to this share of the pace. */
const EASE_OUT_M = 0.3
const EASE_OUT_FLOOR = 0.4
/** The first report of a step is taken at this share of the pace. */
const EASE_IN = 0.5
/** How far the person ahead must have moved off before this one follows: between these, by person. */
const REACT_MIN_M = 0.16
const REACT_SPREAD_M = 0.24
const ARRIVED_M = 0.02
/** How far to either side of the line a member stands. Small against the lane, enough that a line of backs is not a ruled row. */
const ASIDE_M = 0.06

// Result of the last nearest() call.
let nearArc = 0
let nearDist = 0

/** The point of a polyline nearest to (x, z): its arc length from the head and the distance to it. */
function nearest(path: readonly Pt[], x: number, z: number): void {
  nearDist = Infinity
  nearArc = 0
  let walked = 0
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]
    const b = path[i + 1]
    const dx = b[0] - a[0]
    const dz = b[1] - a[1]
    const len2 = dx * dx + dz * dz
    const len = Math.sqrt(len2)
    const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / len2)) : 0
    const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t))
    if (d < nearDist - 1e-9) {
      nearDist = d
      nearArc = walked + len * t
    }
    walked += len
  }
}

/** Stable pseudo-random number in [0, 1) for a slot. */
function spread(slot: number): number {
  const v = Math.sin(slot * 91.7 + 4.1) * 43758.5453
  return v - Math.floor(v)
}

/** Which side of the line a slot keeps to and how far, metres. */
function aside(slot: number): number {
  const v = Math.sin(slot * 37.3 + 1.9) * 43758.5453
  return ((v - Math.floor(v)) * 2 - 1) * ASIDE_M
}

export class QueueRipple {
  /** Drawn place of each slot along the line, metres from the head. NaN while the slot is not standing on the line. */
  private readonly arc: Float32Array
  /** Where the engine has it along the line. */
  private readonly want: Float32Array
  /** 0 standing, 1 first report of a step, 2 stepping. */
  private readonly stepping: Uint8Array
  private readonly order: Int16Array

  constructor(capacity: number) {
    this.arc = new Float32Array(capacity).fill(Number.NaN)
    this.want = new Float32Array(capacity)
    this.stepping = new Uint8Array(capacity)
    this.order = new Int16Array(capacity)
  }

  /** Forget every drawn place: after a jump in time or a re-laid line, everyone starts from where the engine has them. */
  reset(): void {
    this.arc.fill(Number.NaN)
    this.stepping.fill(0)
  }

  /** True while the slot is being drawn stepping forward along the line. */
  moving(slot: number): boolean {
    return this.stepping[slot] !== 0
  }

  /** The slot left the queue. */
  leave(slot: number): void {
    this.arc[slot] = Number.NaN
    this.stepping[slot] = 0
  }

  /**
   * One engine report. members[0..count) are the slots in this queue, in any
   * order; ex, ez is where the engine has each slot. For members standing on
   * the line, tx, tz (where the slot is drawn towards) is replaced by its
   * drawn place; the others are left as the caller set them. Someone new to
   * the line starts where the engine has them.
   */
  step(
    path: readonly Pt[], members: Int16Array, count: number, ex: Float32Array, ez: Float32Array,
    tx: Float32Array, tz: Float32Array, simDtS: number,
  ): void {
    const { arc, want, stepping, order } = this
    let n = 0
    for (let m = 0; m < count; m++) {
      const s = members[m]
      nearest(path, ex[s], ez[s])
      if (nearDist > ON_LINE_M) {
        arc[s] = Number.NaN
        stepping[s] = 0
        continue
      }
      want[s] = nearArc
      // Insertion sort by the engine's place, head first: a queue is a few dozen people and nearly in order already.
      let k = n++
      while (k > 0 && want[order[k - 1]] > nearArc) {
        order[k] = order[k - 1]
        k--
      }
      order[k] = s
    }

    let ahead = -Infinity
    for (let k = 0; k < n; k++) {
      const s = order[k]
      let a = arc[s]
      if (Number.isNaN(a)) a = want[s]
      const behind = a - want[s]
      if (behind <= ARRIVED_M) {
        a = want[s]
        stepping[s] = 0
      } else {
        if (stepping[s] === 0 && (k === 0 || a - ahead >= QUEUE_SPACING_M + REACT_MIN_M + REACT_SPREAD_M * spread(s))) stepping[s] = 1
        if (stepping[s] !== 0) {
          let pace = behind > CATCH_UP_BEYOND_M ? CATCH_UP_MPS : STEP_MPS * Math.min(1, Math.max(EASE_OUT_FLOOR, behind / EASE_OUT_M))
          if (stepping[s] === 1) pace *= EASE_IN
          stepping[s] = 2
          let next = Math.max(want[s], a - pace * simDtS)
          // Never close in on the person in front as they are drawn.
          if (next - ahead < QUEUE.minGapM) next = Math.min(a, ahead + QUEUE.minGapM)
          if (a - next < 1e-4) stepping[s] = 0
          a = next
          if (a - want[s] <= ARRIVED_M) {
            a = want[s]
            stepping[s] = 0
          }
        }
      }
      arc[s] = a
      ahead = a
      this.place(path, a, s, tx, tz)
    }
  }

  /** Writes the point at arc length a of the polyline, moved to the slot's own side of it, into tx, tz of the slot. */
  private place(path: readonly Pt[], a: number, s: number, tx: Float32Array, tz: Float32Array): void {
    let left = Math.max(0, a)
    const side = aside(s)
    for (let i = 0; i < path.length - 1; i++) {
      const p = path[i]
      const q = path[i + 1]
      const len = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (left <= len && len > 0) {
        const ux = (q[0] - p[0]) / len
        const uz = (q[1] - p[1]) / len
        tx[s] = p[0] + ux * left - uz * side
        tz[s] = p[1] + uz * left + ux * side
        return
      }
      left -= len
    }
    const end = path[path.length - 1]
    tx[s] = end[0]
    tz[s] = end[1]
  }
}
