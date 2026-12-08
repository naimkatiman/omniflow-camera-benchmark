/**
 * Seeded random numbers with one independent stream per purpose.
 *
 * Why streams: the baseline and OmniFlow arms must see the same shoppers
 * arrive at the same moments whatever the policy does (common random
 * numbers). Arrival times only ever draw from `arrivals`, and everything
 * fixed about a shopper (tastes, dwell and service times) is drawn at the
 * door from `traits` and `service`, so those three never depend on policy.
 * Draws whose count depends on what happens in the store use `movement`
 * and `ops`. `sensor` and `link` belong to the sensing layer, and `policy`
 * times the stand-in manager and staff of the 'omniflow' policy. New
 * streams go at the end: a stream's seed depends only on its position.
 *
 * Generator: xoshiro128**, state of four 32 bit words per stream, all held
 * in one Uint32Array so the whole state clones with the world.
 */

export const STREAMS = ['arrivals', 'traits', 'service', 'movement', 'ops', 'sensor', 'link', 'policy'] as const
export type StreamName = (typeof STREAMS)[number]

/** Stream handles: the offset of the stream's four words inside the state array. */
export const STREAM: Record<StreamName, number> = {
  arrivals: 0, traits: 4, service: 8, movement: 12, ops: 16, sensor: 20, link: 24, policy: 28,
}

export type RngState = Uint32Array

function splitmix32(a: number): () => number {
  let s = a >>> 0
  return () => {
    s = (s + 0x9e3779b9) >>> 0
    let t = s ^ (s >>> 16)
    t = Math.imul(t, 0x21f0aaad)
    t ^= t >>> 15
    t = Math.imul(t, 0x735a2d97)
    return (t ^ (t >>> 15)) >>> 0
  }
}

export function createRng(seed: number): RngState {
  const state = new Uint32Array(STREAMS.length * 4)
  const root = splitmix32(Math.floor(seed) >>> 0)
  STREAMS.forEach((_, i) => {
    // Each stream is seeded from its own splitmix chain so streams of one seed share nothing.
    const sub = splitmix32(root() ^ Math.imul(i + 1, 0x85ebca6b))
    for (let k = 0; k < 4; k++) state[i * 4 + k] = sub()
    // xoshiro must not start at all zeros.
    if ((state[i * 4] | state[i * 4 + 1] | state[i * 4 + 2] | state[i * 4 + 3]) === 0) state[i * 4] = 1
  })
  return state
}

/** Uniform in [0, 1). Advances only the given stream. */
export function rand(state: RngState, stream: number): number {
  const s0 = state[stream]
  let s1 = state[stream + 1]
  let s2 = state[stream + 2]
  let s3 = state[stream + 3]
  const m = Math.imul(s1, 5)
  const result = Math.imul((m << 7) | (m >>> 25), 9) >>> 0
  const t = s1 << 9
  s2 ^= s0
  s3 ^= s1
  s1 ^= s2
  const n0 = s0 ^ s3
  s2 ^= t
  s3 = (s3 << 11) | (s3 >>> 21)
  state[stream] = n0
  state[stream + 1] = s1
  state[stream + 2] = s2
  state[stream + 3] = s3
  return result / 4294967296
}

export function randRange(state: RngState, stream: number, lo: number, hi: number): number {
  return lo + (hi - lo) * rand(state, stream)
}

/** Integer in [0, n). */
export function randInt(state: RngState, stream: number, n: number): number {
  return Math.min(n - 1, Math.floor(rand(state, stream) * n))
}

/** Standard normal by Box-Muller. Always consumes exactly two uniforms. */
export function randNormal(state: RngState, stream: number): number {
  const u1 = Math.max(rand(state, stream), 1e-12)
  const u2 = rand(state, stream)
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

/**
 * Lognormal given its arithmetic mean and the sigma of the underlying
 * normal. Parameterised by the mean because that is the number a person can
 * check against a stopwatch.
 */
export function randLogNormal(state: RngState, stream: number, mean: number, sigma: number): number {
  const mu = Math.log(mean) - (sigma * sigma) / 2
  return Math.exp(mu + sigma * randNormal(state, stream))
}

/** Exponential waiting time for an event rate per second. */
export function randExp(state: RngState, stream: number, ratePerS: number): number {
  return -Math.log(1 - rand(state, stream)) / ratePerS
}

/** Gamma with the given mean and shape (Marsaglia and Tsang). Shape must be at least 1. */
export function randGamma(state: RngState, stream: number, mean: number, shape: number): number {
  const d = shape - 1 / 3
  const c = 1 / Math.sqrt(9 * d)
  for (;;) {
    const x = randNormal(state, stream)
    const v = (1 + c * x) ** 3
    if (v <= 0) continue
    const u = Math.max(rand(state, stream), 1e-12)
    if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return (d * v * mean) / shape
  }
}
