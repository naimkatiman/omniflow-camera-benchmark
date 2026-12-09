/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FIVEG_TRACE_RTT_MS, FIVEG_TRACE_UP_MBPS, LTE_TRACE_RTT_MS, LTE_TRACE_UP_MBPS, traceSampleAt } from './fiveGTraces'
import { createSim } from './index'
import { LINK_PROFILES } from './layout'
import { currentRttMs, currentUpMbps, drawDelayS } from './link'
import { createWorld } from './setup'

const dataset = JSON.parse(readFileSync(new URL('../../public/dashboard/5g-dataset.json', import.meta.url), 'utf8'))

describe('empirical 5G/4G dataset trace replay', () => {
  it('replays checked-in SIGCOMM 2022 walking RTT and uplink samples deterministically by simulated second', () => {
    expect(FIVEG_TRACE_RTT_MS.length).toBe(dataset.sigcomm2022Walking.fiveG.rttMs.n)
    expect(LTE_TRACE_RTT_MS.length).toBe(dataset.sigcomm2022Walking.lte4G.rttMs.n)
    expect(FIVEG_TRACE_UP_MBPS.length).toBe(1800)
    expect(LTE_TRACE_UP_MBPS.length).toBe(1800)

    const w5 = createWorld({ seed: 7, policy: 'omniflow', link: '5g_trace' })
    const w4 = createWorld({ seed: 7, policy: 'omniflow', link: '4g_trace' })
    for (const sec of [0, 12, 500, 1037, 1799]) {
      w5.timeS = sec
      w4.timeS = sec
      expect(currentRttMs(w5)).toBe(traceSampleAt('5g', sec).rttMs)
      expect(currentUpMbps(w5)).toBe(traceSampleAt('5g', sec).upMbps)
      expect(drawDelayS(w5)).toBeCloseTo(traceSampleAt('5g', sec).rttMs / 2000, 8)
      expect(currentRttMs(w4)).toBe(traceSampleAt('4g', sec).rttMs)
      expect(currentUpMbps(w4)).toBe(traceSampleAt('4g', sec).upMbps)
      expect(drawDelayS(w4)).toBeCloseTo(traceSampleAt('4g', sec).rttMs / 2000, 8)
    }
  })

  it('keeps the synthetic 5G profile intact while adding 5g_trace and 4g_trace with trace provenance', () => {
    expect(LINK_PROFILES['5g'].trace).toBeUndefined()
    expect(LINK_PROFILES['5g_trace'].trace).toBe('5g')
    expect(LINK_PROFILES['4g_trace'].trace).toBe('4g')
  })

  it('matches the recorded 30-minute seed-7 engineTraceReplay figures in 5g-dataset.json', () => {
    for (const [id, key] of [['5g_trace', 'fiveG'], ['4g_trace', 'lte4G']] as const) {
      const sim = createSim({ seed: 7, policy: 'omniflow', link: id })
      sim.runTo(sim.config.durationS)
      const end = sim.snapshot()
      expect(Math.round(end.metrics.walkwayBlockedS * 100) / 100).toBe(dataset.engineTraceReplay[key].walkwayBlockedS)
      expect(end.metrics.served).toBe(dataset.engineTraceReplay[key].served)
      expect(end.link.messagesLost).toBe(0)
    }
  })

  it('requires a floor verification walk on links with 0 of 5 live cameras (Poor 4G, Busy Wi-Fi), increasing walkway blockage over 5G', () => {
    const run = (link: '5g' | '5g_trace' | 'poor4g' | 'wifi') => {
      const sim = createSim({ seed: 7, policy: 'omniflow', link })
      const seen = new Set<number>()
      let floorChecks = 0
      for (let t = 0; t < sim.config.durationS; t += 0.25) {
        sim.step(0.25)
        for (const e of sim.snapshot().events) {
          if (seen.has(e.seq)) continue
          seen.add(e.seq)
          if (e.type === 'decided' && e.payload.action === 'verify_on_floor') floorChecks++
        }
      }
      return { blockedS: sim.snapshot().metrics.walkwayBlockedS, floorChecks }
    }
    const fiveG = run('5g')
    const trace5G = run('5g_trace')
    const poor4g = run('poor4g')
    const wifi = run('wifi')
    expect(fiveG.floorChecks).toBe(0)
    expect(trace5G.floorChecks).toBe(0)
    expect(poor4g.floorChecks).toBeGreaterThanOrEqual(1)
    expect(wifi.floorChecks).toBeGreaterThanOrEqual(1)
    expect(poor4g.blockedS).toBeGreaterThan(fiveG.blockedS + 20)
    expect(wifi.blockedS).toBeGreaterThan(fiveG.blockedS + 20)
  })
})
