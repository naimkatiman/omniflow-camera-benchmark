/**
 * Decides the canvas pixel ratio from how late frames are arriving. Plain
 * logic with no three.js or DOM in it, so the thresholds can be reasoned about
 * (and tested) apart from the renderer.
 */

/** A dense screen is never drawn above this: past it the extra pixels cost frames and add nothing at model scale. */
const RATIO_CAP = 1.5
/** Steps below the starting ratio. The last one is under native size: soft, but still better than a stutter. */
const STEPS = [1.25, 1, 0.8] as const
const WINDOW_FRAMES = 40
/** Frames to let shaders compile and textures upload before the pace means anything. */
const WARM_UP_FRAMES = 90
/** A gap this long is a hidden tab or a compile, not a rendering rate. */
const HITCH_S = 0.25
const SLOW_S = 1 / 48
const FAST_S = 1 / 56
const SLOW_WINDOWS = 2
const FAST_WINDOWS = 12
/** Stepping up and falling straight back means the higher level does not hold: wait longer before trying again. */
const RELAPSE_S = 12
const FIRST_HOLD_S = 30
const MAX_HOLD_S = 240

export class ResolutionGovernor {
  private readonly levels: number[]
  private level = 0
  private frames = 0
  private warmUp = WARM_UP_FRAMES
  private elapsed = 0
  private slow = 0
  private fast = 0
  private clock = 0
  private lastUpAt = -Infinity
  private holdUntil = 0
  private hold = FIRST_HOLD_S

  constructor(deviceRatio: number) {
    const top = Math.min(Math.max(deviceRatio, 1), RATIO_CAP)
    this.levels = [top, ...STEPS.filter((step) => step < top - 0.05)]
  }

  get ratio(): number {
    return this.levels[this.level]
  }

  /** Feed one frame's real duration. Returns true when the ratio changed. */
  frame(dtS: number, pinned: boolean): boolean {
    if (pinned) {
      this.frames = 0
      this.elapsed = 0
      this.slow = 0
      this.fast = 0
      if (this.level === 0) return false
      this.level = 0
      return true
    }
    if (dtS > HITCH_S) return false
    this.clock += dtS
    if (this.warmUp > 0) {
      this.warmUp--
      return false
    }
    this.elapsed += dtS
    if (++this.frames < WINDOW_FRAMES) return false
    const mean = this.elapsed / this.frames
    this.frames = 0
    this.elapsed = 0
    this.slow = mean > SLOW_S ? this.slow + 1 : 0
    this.fast = mean < FAST_S ? this.fast + 1 : 0

    if (this.slow >= SLOW_WINDOWS && this.level < this.levels.length - 1) {
      this.level++
      this.slow = 0
      if (this.clock - this.lastUpAt < RELAPSE_S) {
        this.holdUntil = this.clock + this.hold
        this.hold = Math.min(this.hold * 2, MAX_HOLD_S)
      }
      return true
    }
    if (this.fast >= FAST_WINDOWS && this.level > 0 && this.clock >= this.holdUntil) {
      this.level--
      this.fast = 0
      this.lastUpAt = this.clock
      return true
    }
    return false
  }
}
