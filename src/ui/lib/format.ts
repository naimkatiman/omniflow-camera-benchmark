/** Number formatting for the interface. Durations use m:ss so a unit word is never needed. */

export function mmss(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** One decimal, for the decision stopwatch and observation age. */
export function tenths(seconds: number): string {
  return Math.max(0, seconds).toFixed(1)
}

export interface ByteSize { value: string; unit: string }

export function byteSize(bytes: number): ByteSize {
  const units = ['B', 'KB', 'MB', 'GB']
  let v = Math.max(0, bytes)
  let u = 0
  while (v >= 1000 && u < units.length - 1) {
    v /= 1000
    u++
  }
  return { value: v >= 100 || u === 0 ? String(Math.round(v)) : v.toFixed(1), unit: units[u] }
}

/**
 * Signed percentage change from a to b, worked from the whole numbers the readout prints, so a calculator fed the
 * two figures on screen gives the same percentage. Null when the printed base is zero, where a percentage means nothing.
 */
export function changePct(base: number, value: number): number | null {
  const b = Math.round(base)
  if (!(b > 0)) return null
  return Math.round(((Math.round(value) - b) / b) * 100)
}

export function signed(n: number): string {
  // U+2212 is the true minus; it has the same width as a plus in tabular figures.
  return n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0'
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

/** Missing value, shown in place of a number when the data behind it is stale. */
export const DASH = '–'
