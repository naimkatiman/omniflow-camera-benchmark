import { describe, expect, it } from 'vitest'
import type { RateEst } from './controlState'
import { observeRate, ratePerMin, rateVariance } from './estimate'
import { FORECAST } from './params'

const SECOND_MIN = 1 / 60

function fresh(): RateEst {
  return { events: 0, minutes: 0 }
}

/** Feeds one reading per second for `seconds`, with an event every `everyS` seconds. */
function feed(e: RateEst, seconds: number, everyS: number): void {
  for (let t = 1; t <= seconds; t++) observeRate(e, everyS > 0 && t % everyS === 0 ? 1 : 0, SECOND_MIN, 1)
}

describe('rate estimator', () => {
  it('starts at the weak prior when nothing has been observed', () => {
    expect(ratePerMin(fresh())).toBeCloseTo(FORECAST.priorEvents / FORECAST.priorMin, 12)
  })

  it('settles on a steady rate', () => {
    const e = fresh()
    feed(e, 900, 6)
    expect(ratePerMin(e)).toBeGreaterThan(9.3)
    expect(ratePerMin(e)).toBeLessThan(10.7)
  })

  it('forgets with a memory of about five minutes', () => {
    const e = fresh()
    feed(e, 1200, 6)
    const before = e.events
    feed(e, FORECAST.memoryS, 0)
    // One memory length of silence leaves 1/e of the old events.
    expect(e.events / before).toBeCloseTo(Math.exp(-1), 2)
    expect(ratePerMin(e)).toBeLessThan(5)
    expect(ratePerMin(e)).toBeGreaterThan(2)
  })

  it('follows a surge within a few minutes', () => {
    const e = fresh()
    feed(e, 600, 15)
    expect(ratePerMin(e)).toBeLessThan(5)
    feed(e, 300, 4)
    expect(ratePerMin(e)).toBeGreaterThan(10)
  })

  it('does not decay when no time has passed', () => {
    const e = fresh()
    observeRate(e, 3, SECOND_MIN, 0)
    observeRate(e, 2, SECOND_MIN, 0)
    expect(e.events).toBe(5)
    expect(e.minutes).toBeCloseTo(2 * SECOND_MIN, 12)
  })

  it('is more certain the longer it has watched', () => {
    const short = fresh()
    const long = fresh()
    feed(short, 30, 6)
    feed(long, 600, 6)
    expect(rateVariance(long)).toBeLessThan(rateVariance(short))
    expect(rateVariance(long)).toBeGreaterThan(0)
  })

  it('takes a different prior when one is given', () => {
    expect(ratePerMin(fresh(), 3.6, 1.5)).toBeCloseTo(2.4, 12)
    expect(rateVariance(fresh(), 3.6, 1.5)).toBeCloseTo(3.6 / 2.25, 12)
  })
})
