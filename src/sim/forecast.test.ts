import { describe, expect, it } from 'vitest'
import { bandHalfWidth, fluid, lanesNeeded, spillForecast, spillLength, staleWiden } from './forecast'
import { FORECAST } from './params'
import { LINE_SLOTS, slotsInThroughRoute } from './queues'

describe('fluid forecast', () => {
  it('adds net flow times the horizon', () => {
    expect(fluid(40, 12, 7, 5)).toBe(65)
    expect(fluid(40, 12, 7, 2)).toBe(50)
    expect(fluid(40, 12, 7, 10)).toBe(90)
  })

  it('never goes below zero', () => {
    expect(fluid(6, 1, 9, 5)).toBe(0)
  })

  it('stays where it is when in and out balance', () => {
    expect(fluid(33, 8, 8, 10)).toBe(33)
  })
})

describe('forecast band', () => {
  it('widens with the horizon and with the rates', () => {
    const near = bandHalfWidth(6, 5, 0.1, 0.1, 2, 0)
    const far = bandHalfWidth(6, 5, 0.1, 0.1, 10, 0)
    expect(far).toBeGreaterThan(near)
    expect(bandHalfWidth(14, 9, 0.1, 0.1, 5, 0)).toBeGreaterThan(bandHalfWidth(4, 4, 0.1, 0.1, 5, 0))
  })

  it('widens when the rate estimates themselves are unsure', () => {
    expect(bandHalfWidth(6, 5, 4, 4, 5, 0)).toBeGreaterThan(bandHalfWidth(6, 5, 0.1, 0.1, 5, 0))
  })

  it('widens with the age of its inputs, up to a cap', () => {
    const freshBand = bandHalfWidth(6, 5, 0.1, 0.1, 5, 0)
    expect(bandHalfWidth(6, 5, 0.1, 0.1, 5, 6)).toBeGreaterThan(freshBand)
    expect(staleWiden(0)).toBe(1)
    expect(staleWiden(4)).toBeCloseTo(1 + 4 * FORECAST.widenPerAgeS, 12)
    expect(staleWiden(1e6)).toBe(FORECAST.widenCap)
    expect(staleWiden(-3)).toBe(1)
  })

  it('never claims certainty', () => {
    expect(bandHalfWidth(0, 0, 0, 0, 5, 0)).toBeGreaterThan(0)
  })
})

describe('spill length', () => {
  it('is the queue length at which that many members stand in the walkway', () => {
    const at2 = spillLength('line', 2)
    expect(slotsInThroughRoute(LINE_SLOTS, at2)).toBe(2)
    expect(slotsInThroughRoute(LINE_SLOTS, at2 - 1)).toBeLessThan(2)
    expect(spillLength('line', 3)).toBe(at2 + 1)
  })

  it('is never reached by the serpentine, which stays inside zone D', () => {
    expect(spillLength('serpentine', 1)).toBe(Infinity)
  })
})

describe('lanes needed', () => {
  it('is the smallest number of lanes that keeps up with arrivals', () => {
    expect(lanesNeeded(4.9, 2.5, 3)).toBe(2)
    expect(lanesNeeded(5.1, 2.5, 3)).toBe(3)
    expect(lanesNeeded(0.2, 2.5, 3)).toBe(1)
  })

  it('is capped at the counters that exist', () => {
    expect(lanesNeeded(40, 2.5, 3)).toBe(3)
    expect(lanesNeeded(5, 0, 3)).toBe(3)
  })
})

describe('spill probability', () => {
  const spillAt = spillLength('line', 2)

  it('is zero for an empty queue with nobody arriving', () => {
    const f = spillForecast(0, 0, 5, 0, 0, spillAt)
    expect(f.pSpill).toBe(0)
    expect(f.q5).toBe(0)
  })

  it('is one when the queue is already that long', () => {
    expect(spillForecast(spillAt, 2, 5, 0.3, 0.3, spillAt).pSpill).toBe(1)
  })

  it('rises with the arrival rate and falls with capacity', () => {
    const calm = spillForecast(4, 3, 5.2, 0.4, 0.4, spillAt).pSpill
    const busy = spillForecast(4, 6, 5.2, 0.4, 0.4, spillAt).pSpill
    const surge = spillForecast(4, 9, 5.2, 0.4, 0.4, spillAt).pSpill
    expect(busy).toBeGreaterThanOrEqual(calm)
    expect(surge).toBeGreaterThan(busy)
    expect(surge).toBeGreaterThan(0.9)
    expect(spillForecast(4, 9, 7.8, 0.4, 0.4, spillAt).pSpill).toBeLessThan(surge)
  })

  it('warns above one half when arrivals outrun the open lanes', () => {
    expect(spillForecast(3, 7, 5.2, 0.5, 0.4, spillAt).pSpill).toBeGreaterThanOrEqual(0.5)
  })

  it('gives the same answer for the same inputs', () => {
    const a = spillForecast(5, 6.3, 5.2, 0.6, 0.5, spillAt)
    const b = spillForecast(5, 6.3, 5.2, 0.6, 0.5, spillAt)
    expect(a).toEqual(b)
  })

  it('brackets the fluid forecast with its band', () => {
    const f = spillForecast(5, 6.3, 5.2, 0.6, 0.5, spillAt)
    expect(f.q5).toBeCloseTo(5 + (6.3 - 5.2) * 5, 9)
    expect(f.lo).toBeLessThanOrEqual(f.q5)
    expect(f.hi).toBeGreaterThanOrEqual(f.q5)
    expect(f.hi - f.lo).toBeGreaterThan(1)
  })
})
