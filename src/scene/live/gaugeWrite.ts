/**
 * Writes live values into the gauge DOM. Each writer remembers what it last
 * wrote and touches the DOM only when the value on screen has to change, so
 * running them every frame costs a handful of comparisons.
 */
import type { DataQuality, ZoneState } from '../../sim/types'
import { color, zoneLook } from '../../theme/tokens'
import { mmss } from '../../ui/lib/format'
import { inkedText } from './dom'
import { OVER_LEN, RING, RING_LEN, type GaugeSink } from './gaugeParts'
import { createHeld, flushHeld, hold, type Held } from './held'
import { STATE_ORDER } from './icons'
import { damp } from './shared'

const TICK_LAMBDA = 9
/** A head count that wobbles by this much around the shown number is not redrawn (see held.ts). */
const COUNT_BAND = 1

/** State words are small type on white: the lighter state colours are deepened toward ink so they stay readable. */
const WORD_COLOR: Record<ZoneState, string> = {
  clear: inkedText(color.clear, 82),
  building: inkedText(color.building, 62),
  spilling: inkedText(color.spilling, 80),
  blocked: inkedText(color.blocked, 90),
}

export interface GaugeMemo {
  primed: boolean
  look: string
  /** Flips between two values so the same pulse can be started again. */
  pulse: boolean
  held: Held
  shown: number
  num: number
  cap: number
  arc: number
  tick: number
  hide: number
  compact: number
  alert: number
  travel: number
  /** Age of the last delivered count in whole seconds, as written; -1 while the store can see. */
  age: number
}

export function createMemo(): GaugeMemo {
  return {
    primed: false, look: '', pulse: false, held: createHeld(), shown: 0, num: NaN, cap: NaN, arc: NaN, tick: NaN,
    hide: -1, compact: -1, alert: -1, travel: -1, age: -1,
  }
}

/**
 * Colour, glyph and word for the state, or the uncertain look when data is
 * stale or lost. Ring, glyph and word always change together. A change of
 * state after the first frame gives the pill one short pulse. Returns true
 * when blind. A blind pill does not say "uncertain": the link chip says that
 * once for the whole store, and the pill keeps its last number with its age
 * (writeAge).
 */
export function writeLook(sink: GaugeSink, memo: GaugeMemo, state: ZoneState, quality: DataQuality): boolean {
  const blind = quality !== 'good'
  const key = blind ? 'blind' : state
  if (key === memo.look || !sink.root) return blind
  const changed = memo.look !== ''
  memo.look = key
  const look = zoneLook(state, quality)
  sink.root.dataset.blind = blind ? '1' : '0'
  // Anything but clear puts the state colour on the pill's edge, so a place over its limit is never a plain grey pill.
  sink.root.dataset.warn = !blind && state !== 'clear' ? '1' : '0'
  sink.root.style.setProperty('--ofl-state', look.color)
  if (changed) {
    memo.pulse = !memo.pulse
    sink.root.dataset.pulse = memo.pulse ? 'a' : 'b'
    // The number shown belongs to the old state: let the next write take the current one at once.
    memo.held.primed = false
  }
  if (sink.track) sink.track.style.stroke = blind ? `url(#${sink.hatch})` : color.line
  if (sink.arc) sink.arc.style.stroke = look.color
  if (sink.over) sink.over.style.stroke = look.color
  for (let i = 0; i < STATE_ORDER.length; i++) {
    const glyph = sink.glyphs[i]
    if (glyph) glyph.style.display = !blind && STATE_ORDER[i] === state ? '' : 'none'
  }
  if (sink.blind) sink.blind.style.display = blind ? '' : 'none'
  if (sink.word) {
    if (!blind) sink.word.textContent = look.word
    sink.word.style.color = blind ? color.uncertain : WORD_COLOR[state]
  }
  // Values written below depend on blind, so make them write again.
  memo.arc = NaN
  memo.tick = NaN
  memo.age = -1
  return blind
}

/** While the store cannot see, the place of the state word carries the age of the number beside it, as m:ss. */
export function writeAge(sink: GaugeSink, memo: GaugeMemo, ageS: number, blind: boolean): void {
  if (!blind || !sink.word) return
  const whole = Math.max(0, Math.round(ageS))
  if (whole === memo.age) return
  memo.age = whole
  sink.word.textContent = mmss(whole)
}

/** The count to draw: the observed count, held steady against flicker. nowS is real time in seconds. */
export function heldCount(memo: GaugeMemo, count: number, nowS: number): number {
  return memo.primed ? hold(memo.held, count, nowS, COUNT_BAND) : flushHeld(memo.held, count)
}

/**
 * Main number. It ticks toward the target instead of jumping. While the store cannot see, the target is the last
 * count that was delivered, so the number stays and the stylesheet greys it.
 */
export function writeCount(sink: GaugeSink, memo: GaugeMemo, target: number, dt: number): void {
  memo.shown = memo.primed ? damp(memo.shown, target, TICK_LAMBDA, dt) : target
  const n = Math.round(memo.shown)
  if (n === memo.num || !sink.num) return
  memo.num = n
  sink.num.textContent = String(n)
}

export function writeCapacity(sink: GaugeSink, memo: GaugeMemo, capacity: number): void {
  if (capacity === memo.cap || !sink.cap) return
  memo.cap = capacity
  sink.cap.textContent = `/${capacity}`
}

/** Ring fill. Past capacity the ring is full and the excess runs on as a thinner outer arc. */
export function writeArc(sink: GaugeSink, memo: GaugeMemo, count: number, capacity: number, blind: boolean): void {
  const key = blind ? -1 : count * 4096 + capacity
  if (key === memo.arc || !sink.arc || !sink.over) return
  memo.arc = key
  const f = blind || capacity <= 0 ? 0 : count / capacity
  const inner = Math.min(f, 1)
  const outer = Math.min(Math.max(f - 1, 0), 1)
  sink.arc.style.strokeDasharray = `${(inner * RING_LEN).toFixed(2)} ${RING_LEN.toFixed(2)}`
  sink.arc.style.opacity = inner > 0.004 ? '1' : '0'
  sink.over.style.strokeDasharray = `${(outer * OVER_LEN).toFixed(2)} ${OVER_LEN.toFixed(2)}`
  sink.over.style.opacity = outer > 0.004 ? '1' : '0'
}

/** Arc of a ring between two fractions of a turn, clockwise from the top. */
function arcPath(r: number, from: number, to: number): string {
  const a0 = from * Math.PI * 2
  const a1 = to * Math.PI * 2
  const x0 = (RING.c + r * Math.sin(a0)).toFixed(2)
  const y0 = (RING.c - r * Math.cos(a0)).toFixed(2)
  const x1 = (RING.c + r * Math.sin(a1)).toFixed(2)
  const y1 = (RING.c - r * Math.cos(a1)).toFixed(2)
  return `M ${x0} ${y0} A ${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${x1} ${y1}`
}

/** Space left between the solid observed arc and the dashed forecast that continues it. */
const AHEAD_GAP = 0.03

/**
 * The 5 minute forecast on the ring: a dashed system-blue arc running on from
 * the observed value, ending in a tick. Up to capacity it runs on the main
 * ring, beyond it on the outer lap. Hidden when blind.
 */
export function writeTick(sink: GaugeSink, memo: GaugeMemo, count: number, forecast: number, capacity: number, blind: boolean): void {
  const rounded = Math.round(forecast)
  const key = blind ? -1 : (rounded * 4096 + count) * 4096 + capacity
  if (key === memo.tick || !sink.tickIn || !sink.tickOut || !sink.aheadIn || !sink.aheadOut) return
  memo.tick = key
  const now = blind || capacity <= 0 ? 0 : Math.min(count / capacity, 1.98)
  const f = blind || capacity <= 0 ? -1 : Math.min(rounded / capacity, 1.98)
  const lapTwo = f > 1
  const turn = `rotate(${((lapTwo ? f - 1 : Math.max(f, 0)) * 360).toFixed(1)}deg)`
  const shown = lapTwo ? sink.tickOut : sink.tickIn
  const hidden = lapTwo ? sink.tickIn : sink.tickOut
  shown.style.transform = turn
  shown.style.opacity = f < 0 ? '0' : '1'
  hidden.style.opacity = '0'

  const innerFrom = now + AHEAD_GAP
  const innerTo = Math.min(f, 1)
  const inner = f >= 0 && innerTo - innerFrom > 0.02
  if (inner) sink.aheadIn.setAttribute('d', arcPath(RING.r, innerFrom, innerTo))
  sink.aheadIn.style.opacity = inner ? '1' : '0'
  const outerFrom = Math.max(now - 1 + AHEAD_GAP, 0)
  const outerTo = f - 1
  const outer = outerTo - outerFrom > 0.02
  if (outer) sink.aheadOut.setAttribute('d', arcPath(RING.overR, outerFrom, outerTo))
  sink.aheadOut.style.opacity = outer ? '1' : '0'
}

/** Takes the gauge off the screen at once, with no fade: its detail card is open and shows the same numbers. */
export function writeHide(sink: GaugeSink, memo: GaugeMemo, hide: boolean): void {
  const n = hide ? 1 : 0
  if (n === memo.hide || !sink.root) return
  memo.hide = n
  sink.root.dataset.hide = hide ? '1' : '0'
}

/**
 * Where the pill stands in the picture. alert: its place has the open alert the alert card shows, so it is the one
 * pill drawn a step heavier, with a full edge in its state colour. compact: the one small form every other pill
 * takes (ring, count over limit, state glyph, no word). A pill never goes grey for standing outside the selected stage.
 */
export function writeRank(sink: GaugeSink, memo: GaugeMemo, alert: boolean, compact: boolean): void {
  if (!sink.root) return
  const a = alert ? 1 : 0
  const c = compact ? 1 : 0
  if (a !== memo.alert) { memo.alert = a; sink.root.dataset.alert = alert ? '1' : '0' }
  if (c !== memo.compact) { memo.compact = c; sink.root.dataset.compact = compact ? '1' : '0' }
}

/** Fades the pill out while the camera travels, so it never slides across the model or a card, and back in at rest. */
export function writeTravel(sink: GaugeSink, memo: GaugeMemo, travelling: boolean): void {
  const n = travelling ? 1 : 0
  if (n === memo.travel || !sink.root) return
  memo.travel = n
  sink.root.dataset.travel = travelling ? '1' : '0'
}
