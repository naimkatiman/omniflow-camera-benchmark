/**
 * Public entry of the engine.
 *
 * Two layers behind one Sim object. The store itself (engine.ts and what
 * it calls): arrivals, shoppers, zones, fitting, checkout, walkway, the
 * staff pool. On top of it the console (control.ts and what it calls):
 * edge sensors, the simulated uplink, the observed picture, forecasts,
 * alert rules, incidents, the roll-outs that score their options, and the
 * three policies. The console only ever reads what came over the uplink.
 *
 * Everything is synthetic and seeded: the same seed and the same calls give
 * the same run. No real network, camera or person is involved anywhere.
 */
import { compareSeed, compareSeeds } from './compare'
import { createStoreSim } from './sim'
import type { ComparisonResult, MonteCarloResult, Sim, SimConfig } from './types'

export * from './types'
export { metricsForSeed, summariseSeeds, type SeedMetrics } from './compare'

export function createSim(config: SimConfig): Sim {
  return createStoreSim(config)
}

export function runComparison(seed: number): ComparisonResult {
  return compareSeed(seed)
}

export function runMonteCarlo(seeds: number[], onProgress?: (done: number, total: number) => void): MonteCarloResult {
  return compareSeeds(seeds, onProgress)
}
