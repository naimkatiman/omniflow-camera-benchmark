/** Run history: the series sampled every 10 simulated seconds. The samples themselves come from observe.ts. */
import { SERIES } from './params'
import type { Series } from './types'

export function createSeries(): Series {
  return { t: [], inside: [], payQueue: [], fitQueue: [], zoneA: [], zoneB: [], blocked: [], backfilled: [] }
}

export function copySeries(s: Series): Series {
  return {
    t: s.t.slice(), inside: s.inside.slice(), payQueue: s.payQueue.slice(), fitQueue: s.fitQueue.slice(),
    zoneA: s.zoneA.slice(), zoneB: s.zoneB.slice(), blocked: s.blocked.slice(), backfilled: s.backfilled.slice(),
  }
}

export function isSampleTick(tick: number, dtS: number): boolean {
  const every = Math.round(SERIES.everyS / dtS)
  return tick % every === 0
}
