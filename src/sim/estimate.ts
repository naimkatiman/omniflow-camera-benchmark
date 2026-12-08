/**
 * Online rate estimates from counted events.
 *
 * Each rate is a Gamma-Poisson estimate with forgetting (research, topic
 * queue-sim): an exponentially weighted count of events over an
 * exponentially weighted exposure, started from a weak prior. The memory is
 * about five minutes, long enough to be stable at a handful of events per
 * minute and short enough to follow a surge.
 */
import type { RateEst } from './controlState'
import { FORECAST } from './params'

/** Lets `elapsedS` seconds of forgetting pass, then adds what was counted over `exposureMin` minutes. */
export function observeRate(e: RateEst, events: number, exposureMin: number, elapsedS: number): void {
  if (elapsedS > 0) {
    const keep = Math.exp(-elapsedS / FORECAST.memoryS)
    e.events *= keep
    e.minutes *= keep
  }
  e.events += events
  e.minutes += exposureMin
}

/** Events per minute. With nothing observed yet this is the prior. */
export function ratePerMin(
  e: RateEst, priorEvents: number = FORECAST.priorEvents, priorMin: number = FORECAST.priorMin,
): number {
  return (priorEvents + e.events) / (priorMin + e.minutes)
}

/**
 * Variance of the estimate itself, (events per minute) squared: the
 * posterior of a Gamma-Poisson rate has variance shape / rate squared.
 */
export function rateVariance(
  e: RateEst, priorEvents: number = FORECAST.priorEvents, priorMin: number = FORECAST.priorMin,
): number {
  const minutes = priorMin + e.minutes
  return (priorEvents + e.events) / (minutes * minutes)
}
