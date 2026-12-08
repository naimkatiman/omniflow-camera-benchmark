/**
 * Engine acceptance tests. These are the specification the engine is built
 * against and are owned by the project lead: the engine changes to satisfy
 * them, never the other way round.
 */
import { describe, expect, it } from 'vitest'
import { createSim, runComparison, runMonteCarlo } from './index'
import { MIN_FLOOR_COVERAGE, ZONES } from './layout'
import type { Incident, Sim, Snapshot } from './types'

const SEED = 7
const OPEN: Incident['status'][] = ['new', 'watching', 'dispatched', 'accepted', 'actioned']

function fingerprint(s: Snapshot): string {
  const n = s.shoppers.count
  let acc = 0
  for (let i = 0; i < n; i++) acc += s.shoppers.x[i] * 3.1 + s.shoppers.z[i] * 7.3 + s.shoppers.phase[i]
  return JSON.stringify([s.timeS, n, acc.toFixed(3), s.metrics, s.checkout.queue, s.fitting.queue, s.zones.A.trueCount])
}

function runUntil(sim: Sim, pred: (s: Snapshot) => boolean, limitS: number): Snapshot {
  let snap = sim.snapshot()
  while (!pred(snap) && sim.timeS < limitS) {
    sim.step(1)
    snap = sim.snapshot()
  }
  return snap
}

describe('determinism', () => {
  it('gives the same result for the same seed', () => {
    const a = createSim({ seed: SEED, policy: 'baseline' })
    const b = createSim({ seed: SEED, policy: 'baseline' })
    a.runTo(600)
    b.runTo(600)
    expect(fingerprint(a.snapshot())).toBe(fingerprint(b.snapshot()))
  })

  it('does not depend on how the caller slices time', () => {
    const a = createSim({ seed: SEED, policy: 'baseline' })
    const b = createSim({ seed: SEED, policy: 'baseline' })
    for (let i = 0; i < 1200; i++) a.step(0.25)
    for (let i = 0; i < 300; i++) b.step(1)
    expect(fingerprint(a.snapshot())).toBe(fingerprint(b.snapshot()))
  })

  it('gives a different crowd for a different seed', () => {
    const a = createSim({ seed: SEED, policy: 'baseline' })
    const b = createSim({ seed: SEED + 1, policy: 'baseline' })
    a.runTo(600)
    b.runTo(600)
    expect(fingerprint(a.snapshot())).not.toBe(fingerprint(b.snapshot()))
  })

  it('clones into an independent copy that continues identically', () => {
    const a = createSim({ seed: SEED, policy: 'baseline' })
    a.runTo(300)
    const before = fingerprint(a.snapshot())
    const c = a.clone()
    c.runTo(600)
    expect(fingerprint(a.snapshot())).toBe(before)
    a.runTo(600)
    expect(fingerprint(a.snapshot())).toBe(fingerprint(c.snapshot()))
  })

  it('runs a full 30 minute scenario in well under three seconds', () => {
    const t0 = performance.now()
    const a = createSim({ seed: SEED, policy: 'baseline' })
    a.runTo(1800)
    expect(performance.now() - t0).toBeLessThan(3000)
    expect(a.timeS).toBeCloseTo(1800, 1)
  })
})

describe('the festive surge without OmniFlow', () => {
  const sim = createSim({ seed: SEED, policy: 'baseline' })
  sim.runTo(1800)
  const end = sim.snapshot()

  it('lets the checkout line stand in the walkway', () => {
    expect(end.metrics.walkwayBlockedS).toBeGreaterThanOrEqual(120)
    expect(end.metrics.maxPayQueue).toBeGreaterThanOrEqual(10)
  })

  it('overfills the main sale zone while zone B stays under its limit', () => {
    expect(Math.max(...end.series.zoneA)).toBeGreaterThan(ZONES.A.capacity)
    expect(Math.max(...end.series.zoneB)).toBeLessThanOrEqual(ZONES.B.capacity)
    expect(end.metrics.overCapS).toBeGreaterThan(60)
  })

  it('builds a fitting room queue while rooms sit unverified', () => {
    expect(Math.max(...end.series.fitQueue)).toBeGreaterThanOrEqual(6)
  })

  it('takes no action and moves no staff', () => {
    expect(end.metrics.staffMoves).toBe(0)
    expect(end.checkout.counters.find((c) => c.id === 3)?.state).toBe('closed')
    expect(end.sign.active).toBe(false)
  })

  it('still serves shoppers and keeps the books balanced', () => {
    expect(end.metrics.served).toBeGreaterThan(40)
    expect(end.metrics.entered).toBe(end.metrics.left + end.store.inside)
    expect(end.series.t.length).toBe(end.series.inside.length)
    expect(end.series.t.length).toBeGreaterThanOrEqual(179)
  })
})

describe('same seed, with OmniFlow', () => {
  const cmp = runComparison(SEED)

  it('feeds both arms the same arrivals', () => {
    expect(cmp.omniflow.metrics.entered).toBe(cmp.baseline.metrics.entered)
  })

  it('cuts walkway obstruction by at least half', () => {
    expect(cmp.omniflow.metrics.walkwayBlockedS).toBeLessThanOrEqual(cmp.baseline.metrics.walkwayBlockedS * 0.5)
  })

  it('shortens checkout and fitting waits', () => {
    expect(cmp.omniflow.metrics.avgPayWaitS).toBeLessThan(cmp.baseline.metrics.avgPayWaitS * 0.85)
    expect(cmp.omniflow.metrics.avgFitWaitS).toBeLessThan(cmp.baseline.metrics.avgFitWaitS)
  })

  // Measured 2026-12-08 over seeds 7 and 101 to 110: mean 1303 s with OmniFlow against 1766 s, lower at every seed
  // (smallest margin 13 percent, seed 108). Two things changed since this was a todo. Zone D now counts its whole
  // queue, also the tail standing in the walkway, so a line that spills is over the checkout's limit and a folded
  // one is not penalised for being inside the zone. And the entrance warning comes before the peak, so counter 3
  // and the attendant are out earlier. What this does not say: zone A still stands over its limit at the peak with
  // OmniFlow (mean 31 of 24), because zones A and B together have 44 places for about 47 to 56 browsers.
  it('lowers total time over capacity across seeds, not at one seed by a second', () => {
    const runs = [cmp, ...[101, 102, 103, 104, 105, 106, 107, 108, 109, 110].map((seed) => runComparison(seed))]
    let without = 0
    let withOmniFlow = 0
    for (const run of runs) {
      expect(run.omniflow.metrics.overCapS, `seed ${run.seed}`).toBeLessThan(run.baseline.metrics.overCapS)
      without += run.baseline.metrics.overCapS
      withOmniFlow += run.omniflow.metrics.overCapS
    }
    expect(withOmniFlow).toBeLessThan(without * 0.85)
  }, 300_000)

  it('does not serve fewer shoppers and does not add staff', () => {
    expect(cmp.omniflow.metrics.served).toBeGreaterThanOrEqual(cmp.baseline.metrics.served)
    expect(cmp.omniflow.staffHours).toBeLessThanOrEqual(cmp.baseline.staffHours + 1e-6)
    expect(cmp.omniflow.metrics.staffMoves).toBeGreaterThan(0)
  })

  it('holds across seeds, not just one lucky run', { timeout: 240_000 }, () => {
    const mc = runMonteCarlo([101, 102, 103, 104, 105, 106, 107, 108])
    expect(mc.omniflow.walkwayBlockedS.median).toBeLessThan(mc.baseline.walkwayBlockedS.median)
    expect(mc.omniflow.avgPayWaitS.median).toBeLessThan(mc.baseline.avgPayWaitS.median)
    expect(mc.baseline.walkwayBlockedS.q1).toBeLessThanOrEqual(mc.baseline.walkwayBlockedS.median)
    expect(mc.baseline.walkwayBlockedS.median).toBeLessThanOrEqual(mc.baseline.walkwayBlockedS.q3)
  })
})

describe('alerts and the manager loop', () => {
  it('raises on a sustained symptom, one open incident per area', () => {
    const sim = createSim({ seed: SEED, policy: 'manual' })
    let worst = 0
    for (let t = 0; t < 1800; t += 5) {
      sim.step(5)
      const open = sim.snapshot().incidents.filter((i) => OPEN.includes(i.status))
      const perArea = new Map<string, number>()
      for (const i of open) perArea.set(i.stage + i.area, (perArea.get(i.stage + i.area) ?? 0) + 1)
      worst = Math.max(worst, ...perArea.values(), 0)
    }
    expect(worst).toBe(1)
    const pay = sim.snapshot().incidents.find((i) => i.stage === 'pay')
    expect(pay).toBeDefined()
    expect(pay?.evidence.sustainedS).toBeGreaterThanOrEqual(10)
    expect(pay?.rule.length).toBeGreaterThan(3)
    expect(sim.snapshot().metrics.alertsRaised).toBeLessThanOrEqual(12)
  })

  it('offers scored options with exactly one recommendation and waits for a decision', () => {
    const sim = createSim({ seed: SEED, policy: 'manual' })
    const snap = runUntil(sim, (s) => s.incidents.some((i) => i.stage === 'pay' && i.status === 'new'), 1800)
    const inc = snap.incidents.find((i) => i.stage === 'pay' && i.status === 'new')
    expect(inc).toBeDefined()
    if (!inc) return
    expect(inc.options.length).toBeGreaterThanOrEqual(3)
    expect(inc.options.filter((o) => o.recommended).length).toBe(1)
    expect(inc.options.find((o) => o.recommended)?.feasible).toBe(true)
    const none = inc.options.find((o) => o.id === 'no_action')
    const best = inc.options.find((o) => o.recommended)
    expect(none).toBeDefined()
    expect(best && none && best.predicted.blockedS).toBeLessThan(none?.predicted.blockedS ?? 0)
    sim.step(90)
    expect(sim.snapshot().checkout.counters.find((c) => c.id === 3)?.state).toBe('closed')
    expect(sim.snapshot().metrics.staffMoves).toBe(0)
  })

  it('carries a dispatch through accept, action and a verified outcome', () => {
    const sim = createSim({ seed: SEED, policy: 'manual' })
    const snap = runUntil(sim, (s) => s.incidents.some((i) => i.stage === 'pay' && i.status === 'new'), 1800)
    const inc = snap.incidents.find((i) => i.stage === 'pay' && i.status === 'new')
    if (!inc) throw new Error('no pay incident')
    sim.step(6)
    sim.decide(inc.id, 'dispatch', 'open_counter_3')
    let now = sim.snapshot().incidents.find((i) => i.id === inc.id)
    expect(now?.status).toBe('dispatched')
    expect(now?.chosen).toBe('open_counter_3')
    expect(now?.decidedAtS).not.toBeNull()
    expect(now?.receipt?.predicted.length).toBeGreaterThan(5)
    sim.staffReply(inc.id, 'accept')
    now = sim.snapshot().incidents.find((i) => i.id === inc.id)
    expect(now?.status).toBe('accepted')
    expect(now?.staffId).toMatch(/^S\d$/)
    const later = runUntil(sim, (s) => s.checkout.counters.find((c) => c.id === 3)?.state === 'open', sim.timeS + 240)
    expect(later.checkout.counters.find((c) => c.id === 3)?.state).toBe('open')
    const done = runUntil(sim, (s) => ['verified', 'cleared'].includes(s.incidents.find((i) => i.id === inc.id)?.status ?? ''), sim.timeS + 400)
    const fin = done.incidents.find((i) => i.id === inc.id)
    expect(['verified', 'cleared']).toContain(fin?.status)
    expect(fin?.outcome).not.toBeNull()
    expect(fin?.receipt?.actual.length).toBeGreaterThan(5)
    expect(done.metrics.decisionMedianS).toBeGreaterThan(0)
  })

  it('keeps minimum floor coverage while it moves staff around', () => {
    const sim = createSim({ seed: SEED, policy: 'omniflow' })
    let least = Infinity
    for (let t = 0; t < 1800; t += 5) {
      sim.step(5)
      least = Math.min(least, sim.snapshot().staff.filter((s) => s.task === 'floor').length)
    }
    expect(least).toBeGreaterThanOrEqual(MIN_FLOOR_COVERAGE)
  })

  it('only points shoppers to zone B while B has stock and room', () => {
    const sim = createSim({ seed: SEED, policy: 'omniflow' })
    let sawActive = false
    for (let t = 0; t < 1800; t += 5) {
      sim.step(5)
      const s = sim.snapshot()
      if (s.sign.active) {
        sawActive = true
        expect(s.sign.stockB).toBeGreaterThan(0)
        expect(s.zones.B.trueCount).toBeLessThanOrEqual(ZONES.B.capacity)
      }
    }
    expect(sawActive).toBe(true)
    expect(sim.snapshot().sign.divertedSoFar).toBeGreaterThan(0)
  })
})

describe('forecast', () => {
  it('projects store occupancy with the fluid model on observed rates', () => {
    const sim = createSim({ seed: SEED, policy: 'baseline' })
    sim.runTo(420)
    const s = sim.snapshot().store
    const expected = Math.max(0, s.inside + (s.inPerMin - s.outPerMin) * 5)
    expect(Math.abs(s.forecast5 - expected)).toBeLessThanOrEqual(1.5)
    expect(s.forecastLo).toBeLessThanOrEqual(s.forecast5)
    expect(s.forecastHi).toBeGreaterThanOrEqual(s.forecast5)
  })

  it('warns of the checkout spill before it happens', () => {
    const sim = createSim({ seed: SEED, policy: 'baseline' })
    let firstWarnS = -1
    let firstSpillS = -1
    for (let t = 0; t < 1800 && firstSpillS < 0; t += 2) {
      sim.step(2)
      const s = sim.snapshot()
      if (firstWarnS < 0 && s.checkout.pSpill5 >= 0.5) firstWarnS = s.timeS
      if (s.checkout.spill >= 2) firstSpillS = s.timeS
    }
    expect(firstSpillS).toBeGreaterThan(0)
    expect(firstWarnS).toBeGreaterThan(0)
    expect(firstSpillS - firstWarnS).toBeGreaterThanOrEqual(30)
  })
})

describe('the simulated uplink', () => {
  it('marks zones stale, then lost, and recovers with a backfill', () => {
    const sim = createSim({ seed: SEED, policy: 'manual' })
    sim.runTo(300)
    const bandBefore = sim.snapshot().zones.A.forecast.hi5 - sim.snapshot().zones.A.forecast.lo5
    expect(sim.snapshot().zones.A.quality).toBe('good')
    sim.dropLink(40)
    sim.step(6)
    let s = sim.snapshot()
    expect(s.link.down).toBe(true)
    expect(s.zones.A.quality).toBe('stale')
    expect(s.zones.A.ageS).toBeGreaterThan(3)
    expect(s.zones.A.forecast.hi5 - s.zones.A.forecast.lo5).toBeGreaterThan(bandBefore)
    sim.step(14)
    s = sim.snapshot()
    expect(s.zones.A.quality).toBe('lost')
    expect(s.store.quality).not.toBe('good')
    sim.step(30)
    s = sim.snapshot()
    expect(s.link.down).toBe(false)
    expect(s.zones.A.quality).toBe('good')
    expect(s.series.backfilled.some((v) => v === 1)).toBe(true)
  })

  it('withholds a dispatch recommendation while it cannot see', () => {
    const sim = createSim({ seed: SEED, policy: 'manual' })
    runUntil(sim, (s) => s.checkout.queue >= 5, 1800)
    sim.dropLink(120)
    sim.step(60)
    const s = sim.snapshot()
    for (const inc of s.incidents.filter((i) => i.raisedAtS > s.timeS - 55)) {
      expect(inc.withheld).toBe(true)
      expect(inc.confidence).toBe('uncertain')
      expect(inc.options.some((o) => o.recommended && o.id !== 'verify_on_floor')).toBe(false)
    }
  })

  it('shows older observations on a worse link', () => {
    const age = (profile: '5g' | 'wifi'): number => {
      const sim = createSim({ seed: SEED, policy: 'baseline', link: profile })
      let total = 0
      for (let i = 0; i < 120; i++) {
        sim.step(1)
        total += sim.snapshot().link.ageS
      }
      return total / 120
    }
    expect(age('wifi')).toBeGreaterThan(age('5g'))
  })

  it('sends counts, not video', () => {
    const sim = createSim({ seed: SEED, policy: 'baseline' })
    sim.runTo(600)
    const l = sim.snapshot().link
    expect(l.bytesSent).toBeGreaterThan(0)
    expect(l.bytesSent).toBeLessThan(l.bytesVideoEquivalent / 100)
  })
})

describe('privacy', () => {
  it('logs zone aggregates only, every event marked simulated', () => {
    const sim = createSim({ seed: SEED, policy: 'omniflow' })
    const seen: string[] = []
    for (let t = 0; t < 900; t += 10) {
      sim.step(10)
      for (const e of sim.snapshot().events) {
        expect(e.simulated).toBe(true)
        seen.push(JSON.stringify(e))
      }
    }
    expect(seen.length).toBeGreaterThan(20)
    const all = seen.join('\n').toLowerCase()
    for (const banned of ['shopperid', 'personid', 'trackid', 'face', 'mac', 'gender', 'age"']) {
      expect(all.includes(banned)).toBe(false)
    }
  })

  it('never names staff', () => {
    const sim = createSim({ seed: SEED, policy: 'omniflow' })
    sim.runTo(60)
    for (const s of sim.snapshot().staff) expect(s.id).toMatch(/^S\d$/)
  })
})
