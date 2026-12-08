/**
 * Writes live values into the gauge DOM. Each writer remembers what it last
 * wrote and touches the DOM only when the value on screen has to change, so
 * running them every frame costs a handful of comparisons.
 */
import type { DataQuality, RoomState, ZoneState } from '../../sim/types'
import { color, stateColor, zoneLook } from '../../theme/tokens'
import { inkedText } from './dom'
import { OVER_LEN, RING, RING_LEN, ROOM_SEGMENTS, type GaugeSink } from './gaugeParts'
import { STATE_ORDER } from './icons'
import { damp } from './shared'

/** Shown instead of a number when the store cannot see. */
const NO_VALUE = '–'
const TICK_LAMBDA = 9

/** State words are small type on white: the lighter state colours are deepened toward ink so they stay readable. */
const WORD_COLOR: Record<ZoneState, string> = {
  clear: inkedText(stateColor.clear, 82),
  building: inkedText(stateColor.building, 62),
  spilling: inkedText(stateColor.spilling, 80),
  blocked: inkedText(stateColor.blocked, 90),
}

const ROOM_COLOR: Record<RoomState, string> = { free: color.clear, occupied: color.ink, reset: color.building }
const ROOM_CODE: Record<RoomState, number> = { free: 1, occupied: 2, reset: 3 }

export interface GaugeMemo {
  primed: boolean
  look: string
  shown: number
  shownSub: number
  num: number
  sub: number
  cap: number
  arc: number
  tick: number
  age: number
  forecast: number
  show: number
  hide: number
  rooms: number
}

export function createMemo(): GaugeMemo {
  return {
    primed: false, look: '', shown: 0, shownSub: 0, num: NaN, sub: NaN, cap: NaN, arc: NaN, tick: NaN, age: NaN,
    forecast: NaN, show: -1, hide: -1, rooms: NaN,
  }
}

/** Colour, icon shape and word for the state, or the uncertain look when data is stale or lost. Returns true when blind. */
export function writeLook(sink: GaugeSink, memo: GaugeMemo, state: ZoneState, quality: DataQuality): boolean {
  const blind = quality !== 'good'
  const key = blind ? quality : state
  if (key === memo.look || !sink.root) return blind
  memo.look = key
  const look = zoneLook(state, quality)
  sink.root.dataset.blind = blind ? '1' : '0'
  if (sink.track) sink.track.style.stroke = blind ? `url(#${sink.hatch})` : color.line
  if (sink.arc) sink.arc.style.stroke = look.color
  if (sink.over) sink.over.style.stroke = look.color
  for (let i = 0; i < STATE_ORDER.length; i++) {
    const icon = sink.icons[i]
    if (!icon) continue
    icon.style.opacity = !blind && STATE_ORDER[i] === state ? '1' : '0'
    icon.style.color = look.color
  }
  if (sink.blind) sink.blind.style.opacity = blind ? '1' : '0'
  if (sink.word) {
    sink.word.textContent = look.word
    sink.word.style.color = blind ? color.uncertain : WORD_COLOR[state]
  }
  // Values written below depend on blind, so make them write again.
  memo.num = NaN
  memo.sub = NaN
  memo.arc = NaN
  memo.tick = NaN
  memo.age = NaN
  memo.rooms = NaN
  return blind
}

/** Main number. It ticks toward the target instead of jumping, and becomes a dash when blind. */
export function writeCount(sink: GaugeSink, memo: GaugeMemo, target: number, blind: boolean, dt: number): void {
  memo.shown = memo.primed ? damp(memo.shown, target, TICK_LAMBDA, dt) : target
  const n = blind ? -1 : Math.round(memo.shown)
  if (n === memo.num || !sink.num) return
  memo.num = n
  sink.num.textContent = blind ? NO_VALUE : String(n)
}

export function writeSub(sink: GaugeSink, memo: GaugeMemo, target: number, blind: boolean, dt: number): void {
  memo.shownSub = memo.primed ? damp(memo.shownSub, target, TICK_LAMBDA, dt) : target
  const n = blind ? -1 : Math.round(memo.shownSub)
  if (n === memo.sub || !sink.sub) return
  memo.sub = n
  sink.sub.textContent = blind ? NO_VALUE : String(n)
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

/** Seconds since the last observation, shown only while blind: how stale the picture is. */
export function writeAge(sink: GaugeSink, memo: GaugeMemo, ageS: number, blind: boolean): void {
  const n = blind ? Math.round(ageS) : -1
  if (n === memo.age || !sink.age) return
  memo.age = n
  sink.age.textContent = blind ? `${n} s` : ''
}

export function writeForecast(sink: GaugeSink, memo: GaugeMemo, forecast: number, blind: boolean): void {
  const n = blind ? -1 : Math.round(forecast)
  if (n === memo.forecast || !sink.forecast || !sink.forecastChip) return
  memo.forecast = n
  sink.forecast.textContent = String(Math.max(n, 0))
  sink.forecastChip.style.display = blind ? 'none' : ''
}

export function writeShow(sink: GaugeSink, memo: GaugeMemo, show: boolean): void {
  const n = show ? 1 : 0
  if (n === memo.show || !sink.root) return
  memo.show = n
  sink.root.dataset.show = show ? '1' : '0'
}

/** Takes the gauge off the screen at once, with no fade: its detail card is open and shows the same numbers. */
export function writeHide(sink: GaugeSink, memo: GaugeMemo, hide: boolean): void {
  const n = hide ? 1 : 0
  if (n === memo.hide || !sink.root) return
  memo.hide = n
  sink.root.dataset.hide = hide ? '1' : '0'
}

/** One ring segment per fitting room: green free, ink occupied, amber waiting for a reset. */
export function writeRooms(sink: GaugeSink, memo: GaugeMemo, rooms: { state: RoomState }[], blind: boolean): void {
  if (sink.segs.length < ROOM_SEGMENTS) return
  // Base 4 digits, one per room, so the comparison allocates nothing.
  let key = -1
  if (!blind) {
    key = 0
    for (let i = 0; i < ROOM_SEGMENTS; i++) key = key * 4 + (rooms[i] ? ROOM_CODE[rooms[i].state] : 0)
  }
  if (key === memo.rooms) return
  memo.rooms = key
  for (let i = 0; i < ROOM_SEGMENTS; i++) {
    const seg = sink.segs[i]
    if (!seg) continue
    const room = rooms[i]
    seg.style.stroke = blind || !room ? 'transparent' : ROOM_COLOR[room.state]
  }
}
