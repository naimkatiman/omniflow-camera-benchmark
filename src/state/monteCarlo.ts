/**
 * The many-seed comparison, off the page's own thread. Sixty full store runs take the better part of a
 * minute on one thread, and the page would stand still for all of it, so the seeds are dealt out to a
 * few workers and the page only collects the results.
 */
import { summariseSeeds, type MonteCarloResult, type SeedMetrics } from '../sim'

const MAX_WORKERS = 4
/** Threads left for the page itself and the browser. */
const SPARE_THREADS = 2

export function runMonteCarloInBackground(
  seeds: readonly number[], onProgress: (done: number, total: number) => void,
): Promise<MonteCarloResult> {
  const count = Math.max(1, Math.min(MAX_WORKERS, navigator.hardwareConcurrency - SPARE_THREADS, seeds.length))
  return new Promise((resolve, reject) => {
    const runs: SeedMetrics[] = []
    const workers: Worker[] = []
    const stop = (): void => workers.forEach((w) => w.terminate())
    for (let w = 0; w < count; w++) {
      const worker = new Worker(new URL('./monteCarlo.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event: MessageEvent<SeedMetrics>): void => {
        runs.push(event.data)
        onProgress(runs.length, seeds.length)
        if (runs.length < seeds.length) return
        stop()
        resolve(summariseSeeds(runs))
      }
      worker.onerror = (event): void => {
        stop()
        reject(new Error(`seed comparison worker failed: ${event.message}`))
      }
      workers.push(worker)
      worker.postMessage(seeds.filter((_, i) => i % count === w))
    }
  })
}
