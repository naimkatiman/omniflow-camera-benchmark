/**
 * The festive surge at the entrance: a non-homogeneous Poisson process.
 * The planned rate is a synthetic scenario input (see params.ts), and the
 * arrival times are drawn from their own random stream by thinning, so they
 * depend on the seed and on time only, never on what happens in the store.
 */
import { ARRIVALS } from './params'
import { STREAM, rand, randExp } from './rng'
import type { World } from './world'

function smoothstep(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/** Planned arrivals per minute at a simulated time. Past the scenario it stays at the closing level. */
export function arrivalRatePerMin(timeS: number, demandScale: number): number {
  const a = ARRIVALS
  let surge: number
  if (timeS <= a.plateauStartS) surge = smoothstep((timeS - a.rampUpStartS) / (a.plateauStartS - a.rampUpStartS))
  else if (timeS <= a.plateauEndS) surge = 1
  else surge = 1 - smoothstep((timeS - a.plateauEndS) / (a.rampDownEndS - a.plateauEndS))
  return demandScale * (a.basePerMin + (a.peakPerMin - a.basePerMin) * surge)
}

/** The planned profile for the timeline: one value per 30 s bin, taken at the middle of the bin. */
export function arrivalProfile(durationS: number, demandScale: number): number[] {
  const bins = Math.max(1, Math.round(durationS / ARRIVALS.profileBinS))
  return Array.from({ length: bins }, (_, i) => arrivalRatePerMin((i + 0.5) * ARRIVALS.profileBinS, demandScale))
}

/** Draws the time of the next arrival after the current one and stores it in the world. */
export function drawNextArrival(w: World): void {
  const scale = w.config.demandScale
  const envelopePerS = (ARRIVALS.envelopePerMin * scale) / 60
  if (!(envelopePerS > 0)) {
    w.nextArrivalS = Infinity
    return
  }
  let t = w.nextArrivalS
  // Thinning: candidates at the envelope rate, each kept with probability rate(t) / envelope.
  for (;;) {
    t += randExp(w.rng, STREAM.arrivals, envelopePerS)
    if (rand(w.rng, STREAM.arrivals) * envelopePerS <= arrivalRatePerMin(t, scale) / 60) break
  }
  w.nextArrivalS = t
}
