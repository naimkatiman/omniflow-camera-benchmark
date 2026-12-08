/**
 * Public entry of the engine.
 *
 * Built so far: the simulated world (arrivals, shoppers, zones, fitting,
 * checkout, walkway, staff pool, metrics), the complete 'baseline' policy,
 * and the same-seed runners.
 *
 * Not built yet: sensing, the simulated uplink, forecasts, incidents and
 * the 'omniflow' and 'manual' policies. Until they land, a sim created with
 * those policies records requests and behaves like the baseline, so a
 * comparison shows two identical arms. That is the honest result of a
 * policy that does nothing, not an estimate of OmniFlow.
 */
import { compareSeed, compareSeeds } from './compare'
import { createStoreSim } from './sim'
import type { ComparisonResult, MonteCarloResult, Sim, SimConfig } from './types'

export * from './types'

export function createSim(config: SimConfig): Sim {
  return createStoreSim(config)
}

export function runComparison(seed: number): ComparisonResult {
  return compareSeed(seed)
}

export function runMonteCarlo(seeds: number[], onProgress?: (done: number, total: number) => void): MonteCarloResult {
  return compareSeeds(seeds, onProgress)
}
