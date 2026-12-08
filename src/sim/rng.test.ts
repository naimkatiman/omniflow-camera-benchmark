import { describe, expect, it } from 'vitest'
import {
  STREAM, STREAMS, createRng, rand, randExp, randGamma, randInt, randLogNormal, randNormal, randRange,
} from './rng'

function draws(seed: number, stream: number, n: number): number[] {
  const r = createRng(seed)
  return Array.from({ length: n }, () => rand(r, stream))
}

function mean(v: readonly number[]): number {
  return v.reduce((a, b) => a + b, 0) / v.length
}

function variance(v: readonly number[]): number {
  const m = mean(v)
  return v.reduce((a, b) => a + (b - m) * (b - m), 0) / (v.length - 1)
}

describe('random streams', () => {
  it('repeats exactly for the same seed', () => {
    expect(draws(7, STREAM.arrivals, 200)).toEqual(draws(7, STREAM.arrivals, 200))
  })

  it('differs between seeds, including neighbouring ones', () => {
    const a = draws(7, STREAM.arrivals, 50)
    for (const other of [8, 6, 0, 107]) {
      const b = draws(other, STREAM.arrivals, 50)
      expect(a.filter((v, i) => v === b[i]).length).toBe(0)
    }
  })

  it('gives every purpose its own sequence', () => {
    const first = STREAMS.map((name) => draws(7, STREAM[name], 20).join(','))
    expect(new Set(first).size).toBe(STREAMS.length)
  })

  it('does not move one stream when another is drawn from', () => {
    const quiet = draws(7, STREAM.arrivals, 300)
    const r = createRng(7)
    const busy: number[] = []
    for (let i = 0; i < 300; i++) {
      // Draw unevenly from every other stream between arrival draws.
      for (const name of STREAMS) {
        if (name === 'arrivals') continue
        for (let k = 0; k < (i % 3) + 1; k++) rand(r, STREAM[name])
      }
      randNormal(r, STREAM.movement)
      busy.push(rand(r, STREAM.arrivals))
    }
    expect(busy).toEqual(quiet)
  })

  it('continues identically from a copied state', () => {
    const r = createRng(42)
    for (let i = 0; i < 37; i++) rand(r, STREAM.service)
    const copy = structuredClone(r)
    const a = Array.from({ length: 50 }, () => rand(r, STREAM.service))
    const b = Array.from({ length: 50 }, () => rand(copy, STREAM.service))
    expect(b).toEqual(a)
  })

  it('is uniform on [0, 1)', () => {
    const v = draws(11, STREAM.traits, 40000)
    expect(Math.min(...v)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...v)).toBeLessThan(1)
    expect(mean(v)).toBeCloseTo(0.5, 2)
    expect(variance(v)).toBeCloseTo(1 / 12, 2)
    // Ten equal bins, each within 6 percent of its share.
    const bins = new Array<number>(10).fill(0)
    for (const x of v) bins[Math.floor(x * 10)]++
    for (const b of bins) expect(Math.abs(b - 4000)).toBeLessThan(240)
  })

  it('has no visible serial correlation', () => {
    const v = draws(3, STREAM.movement, 40000)
    const m = mean(v)
    let cov = 0
    for (let i = 1; i < v.length; i++) cov += (v[i] - m) * (v[i - 1] - m)
    expect(Math.abs(cov / (v.length - 1) / variance(v))).toBeLessThan(0.02)
  })

  it('keeps ranges and integers inside their bounds', () => {
    const r = createRng(5)
    for (let i = 0; i < 5000; i++) {
      const x = randRange(r, STREAM.ops, -2, 3)
      expect(x).toBeGreaterThanOrEqual(-2)
      expect(x).toBeLessThan(3)
      const k = randInt(r, STREAM.ops, 8)
      expect(Number.isInteger(k)).toBe(true)
      expect(k).toBeGreaterThanOrEqual(0)
      expect(k).toBeLessThan(8)
    }
    const seen = new Set(Array.from({ length: 400 }, () => randInt(r, STREAM.ops, 8)))
    expect(seen.size).toBe(8)
  })
})

describe('samplers', () => {
  it('draws a standard normal', () => {
    const r = createRng(21)
    const v = Array.from({ length: 40000 }, () => randNormal(r, STREAM.service))
    expect(mean(v)).toBeCloseTo(0, 1)
    expect(Math.abs(mean(v))).toBeLessThan(0.02)
    expect(variance(v)).toBeGreaterThan(0.97)
    expect(variance(v)).toBeLessThan(1.03)
  })

  it('draws a lognormal with the arithmetic mean it was asked for', () => {
    const r = createRng(22)
    const wantMean = 190
    const sigma = 0.35
    const v = Array.from({ length: 60000 }, () => randLogNormal(r, STREAM.service, wantMean, sigma))
    expect(Math.min(...v)).toBeGreaterThan(0)
    expect(Math.abs(mean(v) - wantMean) / wantMean).toBeLessThan(0.01)
    // The underlying normal: sd of the logs is sigma, and their mean is ln(mean) - sigma^2 / 2.
    const logs = v.map(Math.log)
    expect(Math.sqrt(variance(logs))).toBeCloseTo(sigma, 2)
    expect(mean(logs)).toBeCloseTo(Math.log(wantMean) - (sigma * sigma) / 2, 2)
    // Median below mean: the right tail that makes a few customers very slow.
    const sorted = [...v].sort((a, b) => a - b)
    const median = sorted[sorted.length >> 1]
    expect(median).toBeLessThan(wantMean)
    expect(median / wantMean).toBeCloseTo(Math.exp(-(sigma * sigma) / 2), 2)
  })

  it('collapses the lognormal to its mean at zero spread', () => {
    const r = createRng(23)
    for (let i = 0; i < 20; i++) expect(randLogNormal(r, STREAM.service, 23, 0)).toBeCloseTo(23, 9)
  })

  it('draws exponential waits with mean one over the rate', () => {
    const r = createRng(24)
    const rate = 14 / 60
    const v = Array.from({ length: 60000 }, () => randExp(r, STREAM.arrivals, rate))
    expect(Math.min(...v)).toBeGreaterThanOrEqual(0)
    expect(Math.abs(mean(v) * rate - 1)).toBeLessThan(0.015)
    expect(Math.abs(Math.sqrt(variance(v)) * rate - 1)).toBeLessThan(0.03)
  })

  it('draws a gamma with the mean and shape it was asked for', () => {
    const r = createRng(25)
    const wantMean = 115
    const shape = 3.2
    const v = Array.from({ length: 60000 }, () => randGamma(r, STREAM.service, wantMean, shape))
    expect(Math.min(...v)).toBeGreaterThan(0)
    expect(Math.abs(mean(v) - wantMean) / wantMean).toBeLessThan(0.01)
    // Variance of a gamma is mean^2 / shape.
    expect(Math.abs(variance(v) / ((wantMean * wantMean) / shape) - 1)).toBeLessThan(0.04)
  })
})
