/** Run history: the series sampled every 10 simulated seconds, and rolling event rates. */
import { SERIES } from './params'
import type { Series } from './types'
import { ZONE_A, ZONE_B, type World } from './world'

export function createSeries(): Series {
  return { t: [], inside: [], payQueue: [], fitQueue: [], zoneA: [], zoneB: [], blocked: [], backfilled: [] }
}

/**
 * Appends one sample of the current state. `blocked` is 1 when the walkway
 * was red at any moment since the previous sample, so a short obstruction
 * between two samples is not lost.
 */
export function sampleSeries(w: World): void {
  const s = w.series
  s.t.push(w.timeS)
  s.inside.push(w.shoppers.length)
  s.payQueue.push(w.checkout.queue.length)
  s.fitQueue.push(w.fitting.queue.length)
  s.zoneA.push(w.zones.counts[ZONE_A])
  s.zoneB.push(w.zones.counts[ZONE_B])
  s.blocked.push(w.walkway.redSinceSample ? 1 : 0)
  s.backfilled.push(0)
  w.walkway.redSinceSample = false
}

export function copySeries(s: Series): Series {
  return {
    t: s.t.slice(), inside: s.inside.slice(), payQueue: s.payQueue.slice(), fitQueue: s.fitQueue.slice(),
    zoneA: s.zoneA.slice(), zoneB: s.zoneB.slice(), blocked: s.blocked.slice(), backfilled: s.backfilled.slice(),
  }
}

/** Drops event times older than the window. The list is in time order. */
export function pruneTimes(times: number[], nowS: number, windowS: number): void {
  let drop = 0
  while (drop < times.length && times[drop] < nowS - windowS) drop++
  if (drop > 0) times.splice(0, drop)
}

/**
 * Events per minute over the rolling window. Early in a run the window is
 * as long as the run so far (at least 10 s), so the first minute is not
 * understated.
 */
export function perMinute(times: readonly number[], nowS: number, windowS: number): number {
  const span = Math.min(windowS, Math.max(10, nowS))
  let n = 0
  for (let i = times.length - 1; i >= 0 && times[i] >= nowS - span; i--) n++
  return (n * 60) / span
}

export function isSampleTick(tick: number, dtS: number): boolean {
  const every = Math.round(SERIES.everyS / dtS)
  return tick % every === 0
}
