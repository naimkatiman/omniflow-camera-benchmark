/**
 * Public entry of the engine. Placeholder until the engine lands: every
 * function throws, so nothing can silently run on fake numbers.
 */
import type { ComparisonResult, MonteCarloResult, Sim, SimConfig } from './types'

export * from './types'

export function createSim(_config: SimConfig): Sim {
  throw new Error('engine not built yet')
}

export function runComparison(_seed: number): ComparisonResult {
  throw new Error('engine not built yet')
}

export function runMonteCarlo(_seeds: number[], _onProgress?: (done: number, total: number) => void): MonteCarloResult {
  throw new Error('engine not built yet')
}
