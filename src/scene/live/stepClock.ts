/**
 * The engine moves people in fixed steps of a quarter of a simulated second.
 * At normal speed that is four new positions a second, so drawing them as
 * they arrive (or chasing them) makes everyone lurch. This clock keeps a
 * smooth simulated time that runs one engine step behind the reports, and
 * says how far along the way to the latest report a pose should be drawn.
 * Because the measure is simulated time and not frames, a steady walker is
 * drawn at a steady pace at every playback speed, including the speeds where
 * reports arrive on some frames and not on others.
 */
import { DT_S } from '../../sim/params'

/** More simulated time than this between two reports is a seek or a reset. */
const SEEK_S = 20
/** Quick walking pace, to tell a long step at high speed from a jump in time. */
const FAST_WALK_MPS = 2.2
/** Further than this in one step is never walking at normal speed. */
const CUT_M = 3.5
/** Metres a drawn figure may trail the engine through the corner rounding (see smoothLambda). */
const TRAIL_M = 0.43
/** The corner rounding at normal speed, per second. */
const SMOOTH_LAMBDA = 18

export class StepClock {
  /** True on the frame a new engine report arrived. */
  stepped = false
  /** True when time jumped (seek, reset, first frame): poses should cut to the new place. */
  cut = true
  /** Fraction of the way from the pose held when the report arrived to the reported one, 0 to 1. */
  progress = 1
  /** Distance beyond which a move within this report is a cut, not a walk. */
  cutDistanceM = CUT_M

  private lastTimeS = Number.NaN
  /** Where the engine's own clock is, estimated between reports. */
  private engineS = 0
  /** The simulated time being drawn, and its value when the latest report arrived. */
  private drawnS = 0
  private fromS = 0

  /** Call once per frame with the snapshot's simulated time, the real frame duration and the playback speed. */
  tick(timeS: number, dtS: number, rate: number): void {
    this.stepped = timeS !== this.lastTimeS
    this.cut = false
    this.engineS += dtS * rate
    if (this.stepped) {
      const simDt = timeS - this.lastTimeS
      this.cut = !(simDt > 0 && simDt < SEEK_S)
      this.cutDistanceM = this.cut ? 0 : Math.max(CUT_M, FAST_WALK_MPS * simDt)
      this.lastTimeS = timeS
      this.fromS = this.drawnS
    }
    // The engine has reported timeS and not yet the step after it.
    this.engineS = Math.min(Math.max(this.engineS, timeS), timeS + DT_S)
    this.drawnS = this.engineS - DT_S
    if (this.cut) this.fromS = this.drawnS
    const span = timeS - this.fromS
    this.progress = span > 1e-6 ? Math.min(1, Math.max(0, (this.drawnS - this.fromS) / span)) : 1
  }
}

/**
 * How quickly a drawn position follows the interpolated one, per second. It
 * rounds the corner between one engine step and the next so starts, stops and
 * turns ease. A fixed value would let figures trail further and further
 * behind as the simulation speeds up, and cut straight through racks at 30x;
 * this keeps the trail under TRAIL_M at every speed.
 */
export function smoothLambda(rate: number): number {
  return SMOOTH_LAMBDA * Math.max(1, (rate * 1.3) / (TRAIL_M * SMOOTH_LAMBDA))
}

/**
 * How much of the distance covered counts toward the walk cycle. At normal
 * speed all of it, so feet do not slide; when the simulation runs fast the
 * cadence is held near a brisk walk instead of blurring into a strobe.
 */
export function gaitShare(rate: number): number {
  return Math.min(1, 2.5 / Math.max(rate, 1))
}

/**
 * How quickly a heading follows the engine's. A little quicker when the
 * simulation runs fast, because corners then take a fraction of the time, but
 * never quick enough to read as a snap.
 */
export function headingLambda(rate: number): number {
  return 7 * Math.min(2.5, Math.max(1, rate / 5))
}

/** Strength of the walk pose. Fades as the simulation speeds up, so a fast crowd glides instead of flailing. */
export function gaitStrength(rate: number): number {
  return rate <= 10 ? 1 : Math.max(0.35, 1 - (rate - 10) / 40)
}

/**
 * Clock for what standing figures do (weight shifts, looking round, reaching
 * for a garment). It runs in real seconds while the simulation is playing and
 * stands still while it is paused: a paused store is a frozen moment. After a
 * jump in time it restarts from the simulated time, so a still captured at a
 * given moment of the scenario shows the same poses every run. It advances
 * once per rendered frame even when two store models are mounted.
 */
const standing = { t: 0, frame: -1, fromS: Number.NaN }
export function tickStandingClock(frame: number, dtS: number, playing: boolean, timeS: number): void {
  if (frame === standing.frame) return
  standing.frame = frame
  // A seek or a reset: more simulated time passed than a frame at the fastest playback can cover.
  if (!(Math.abs(timeS - standing.fromS) < SEEK_S)) standing.t = timeS
  standing.fromS = timeS
  if (playing) standing.t += dtS
}
export function standingTime(): number {
  return standing.t
}

