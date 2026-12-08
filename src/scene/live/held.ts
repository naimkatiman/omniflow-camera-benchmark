/**
 * A number on screen that follows its source without flickering. A count that
 * wobbles by one, or a width that flips to another value and straight back,
 * is not shown: a change has to last before it is drawn. Time here is real
 * time, because the eye reads the screen in real time whatever the playback
 * speed.
 */

/** A change larger than the dead band is shown once it has lasted this long. */
const FAR_HOLD_S = 1
/** A change inside the dead band is shown once the source has stayed off the shown value this long. */
const SETTLE_S = 2
/**
 * A level (how bad a state is) drops on screen once the lower level has lasted this long. Only used while the store
 * plays faster than real time: there the engine's own five seconds of calm pass in a fraction of a second.
 */
export const FAST_FALL_HOLD_S = 1.2
/**
 * A step in the store clock larger than this between two frames is a cut (the timeline was dragged, a still was
 * set up), not playback: whatever is held belongs to another moment and is dropped. Playback at 60x moves the
 * clock about 1 s a frame.
 */
export const CUT_STORE_S = 8

export interface Held {
  shown: number
  primed: boolean
  /** When the source last left the shown value, and when it last went beyond the dead band. -1: it has not. */
  offSince: number
  farSince: number
}

export function createHeld(): Held {
  return { shown: 0, primed: false, offSince: -1, farSince: -1 }
}

/** Takes the source value at once: for the first frame and for moments when the picture changes anyway (a new state, a cut in time). */
export function flushHeld(h: Held, target: number): number {
  h.shown = target
  h.primed = true
  h.offSince = -1
  h.farSince = -1
  return target
}

/** The value to draw now. band is the dead band, in the same unit as the value. */
export function hold(h: Held, target: number, nowS: number, band: number): number {
  if (!h.primed || target === h.shown) return flushHeld(h, target)
  if (h.offSince < 0) h.offSince = nowS
  if (Math.abs(target - h.shown) > band) {
    if (h.farSince < 0) h.farSince = nowS
  } else {
    h.farSince = -1
  }
  if ((h.farSince >= 0 && nowS - h.farSince >= FAR_HOLD_S) || nowS - h.offSince >= SETTLE_S) return flushHeld(h, target)
  return h.shown
}

/**
 * The level to draw now, for something ranked from calm to bad. A rise shows at once, because a worse state must
 * never be late. A fall shows only once the source has stayed below the shown level for holdS seconds, so a state
 * that hovers on a threshold does not make the picture blink. With holdS 0 the source is drawn as it comes. What is
 * drawn is always a level the source had: the hold delays a fall, it never invents a state.
 */
export function holdLevel(h: Held, target: number, nowS: number, holdS: number): number {
  if (!h.primed || target >= h.shown || holdS <= 0) return flushHeld(h, target)
  if (h.offSince < 0) h.offSince = nowS
  if (nowS - h.offSince >= holdS) return flushHeld(h, target)
  return h.shown
}
