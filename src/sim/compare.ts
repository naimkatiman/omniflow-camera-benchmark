/**
 * Same-seed comparison runners. Each arm is a full, separate run of the
 * engine from the same seed, so both see the same shoppers arrive at the
 * same moments and differ only in what the policy does.
 *
 * Staff-hours are head count times duration and are therefore equal in
 * every arm: the benefit under test is redeployment, not fewer people.
 */
import { STAFF_COUNT } from './layout'
import { createStoreSim } from './sim'
import type { ArmSummary, ComparisonResult, Metrics, MonteCarloResult, Policy, Spread } from './types'

export function runArm(seed: number, policy: Policy): ArmSummary {
  const sim = createStoreSim({ seed, policy })
  sim.runTo(sim.config.durationS)
  const snap = sim.snapshot()
  return { metrics: snap.metrics, series: snap.series, staffHours: (STAFF_COUNT * sim.config.durationS) / 3600 }
}

export function compareSeed(seed: number): ComparisonResult {
  return { seed, baseline: runArm(seed, 'baseline'), omniflow: runArm(seed, 'omniflow') }
}

/** Median and quartiles by linear interpolation between order statistics. */
export function spreadOf(values: readonly number[]): Spread {
  if (values.length === 0) return { median: 0, q1: 0, q3: 0 }
  const sorted = [...values].sort((a, b) => a - b)
  const at = (q: number): number => {
    const pos = (sorted.length - 1) * q
    const lo = Math.floor(pos)
    const hi = Math.min(sorted.length - 1, lo + 1)
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo)
  }
  return { median: at(0.5), q1: at(0.25), q3: at(0.75) }
}

type ArmSpread = MonteCarloResult['baseline']
const SPREAD_KEYS = ['walkwayBlockedS', 'avgPayWaitS', 'avgFitWaitS', 'overCapS', 'served'] as const

function summarise(runs: readonly Metrics[]): ArmSpread {
  const out = {} as ArmSpread
  for (const key of SPREAD_KEYS) out[key] = spreadOf(runs.map((m) => m[key]))
  return out
}

/** Both arms of one seed, metrics only: small enough to post between threads. */
export interface SeedMetrics { seed: number; baseline: Metrics; omniflow: Metrics }

export function metricsForSeed(seed: number): SeedMetrics {
  return { seed, baseline: runArm(seed, 'baseline').metrics, omniflow: runArm(seed, 'omniflow').metrics }
}

/** Medians and quartiles do not depend on the order of the runs, so the seeds may finish in any order. */
export function summariseSeeds(runs: readonly SeedMetrics[]): MonteCarloResult {
  return {
    seeds: runs.map((r) => r.seed).sort((a, b) => a - b),
    baseline: summarise(runs.map((r) => r.baseline)),
    omniflow: summarise(runs.map((r) => r.omniflow)),
  }
}

export function compareSeeds(seeds: readonly number[], onProgress?: (done: number, total: number) => void): MonteCarloResult {
  const runs: SeedMetrics[] = []
  seeds.forEach((seed, i) => {
    runs.push(metricsForSeed(seed))
    onProgress?.(i + 1, seeds.length)
  })
  return { ...summariseSeeds(runs), seeds: [...seeds] }
}
