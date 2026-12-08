import { describe, expect, it } from 'vitest'
import { FITTING_QUEUE_PATH, QUEUE_PATH_LINE, QUEUE_SPACING_M, type Pt } from '../../sim/layout'
import { DT_S } from '../../sim/params'
import { SHOPPER_PHASES, type ShopperView } from '../../sim/types'
import { Crowd } from './crowd'

const FPS = 60
const WALK_MPS = 1.25
const TO_CHECKOUT = SHOPPER_PHASES.indexOf('toCheckout')
const BROWSING = SHOPPER_PHASES.indexOf('browsing')
const FIT_QUEUE = SHOPPER_PHASES.indexOf('fitQueue')
const PAY_QUEUE = SHOPPER_PHASES.indexOf('payQueue')

function view(count: number): ShopperView {
  return {
    count,
    id: new Uint32Array(count),
    x: new Float32Array(count),
    z: new Float32Array(count),
    heading: new Float32Array(count),
    speed: new Float32Array(count),
    phase: new Uint8Array(count).fill(TO_CHECKOUT),
    motion: new Uint8Array(count),
    zone: new Uint8Array(count),
    variant: new Uint8Array(count),
  }
}

/**
 * One walker going along +x at a steady pace that the engine halts dead at stopAtS, the way it does to someone
 * who reaches the back of a queue. Returns the drawn x at each frame and the place the engine stopped it.
 */
function walkAndHalt(stopAtS: number, seconds: number): { drawn: number[]; endX: number } {
  const crowd = new Crowd()
  const v = view(1)
  v.id[0] = 4711
  const uncertain = new Uint8Array(6)
  const drawn: number[] = []
  let endX = 0
  for (let f = 0; f < seconds * FPS; f++) {
    const reportS = Math.floor(f / FPS / DT_S) * DT_S
    const walkedS = Math.min(reportS, stopAtS)
    v.x[0] = WALK_MPS * walkedS
    v.speed[0] = reportS >= stopAtS ? 0 : WALK_MPS
    v.heading[0] = Math.PI / 2
    endX = v.x[0]
    crowd.update(v, uncertain, 1 / FPS, 100 + reportS, 1, 'line')
    drawn.push(crowd.x[0])
  }
  return { drawn, endX }
}

/** A line of people standing a queue pitch apart on a queue's path, facing up it, head first. */
function waitingLine(n: number, phase: number, path: readonly Pt[]): ShopperView {
  const v = view(n)
  const [hx, hz] = path[0]
  const [tx, tz] = path[1]
  const len = Math.hypot(tx - hx, tz - hz)
  const ux = (tx - hx) / len
  const uz = (tz - hz) / len
  for (let i = 0; i < n; i++) {
    v.id[i] = 300 + i * 7
    v.x[i] = hx + ux * QUEUE_SPACING_M * i
    v.z[i] = hz + uz * QUEUE_SPACING_M * i
    v.phase[i] = phase
    // Heading 0 faces +z: everyone faces the head of the line.
    v.heading[i] = Math.atan2(-ux, -uz)
  }
  return v
}

function paceAt(drawn: number[], f: number): number {
  return (drawn[f] - drawn[f - 1]) * FPS
}

describe('crowd', () => {
  it('draws a steady walker at a steady pace', () => {
    const { drawn } = walkAndHalt(99, 4)
    for (let f = 2 * FPS; f < 4 * FPS; f++) expect(paceAt(drawn, f)).toBeCloseTo(WALK_MPS, 1)
  })

  it('slows a walker the engine halts dead instead of stopping it within a tenth of a second', () => {
    const { drawn } = walkAndHalt(3, 6)
    let fast = 0
    let slow = 0
    for (let f = 3 * FPS; f < drawn.length; f++) {
      const pace = paceAt(drawn, f)
      if (pace > 0.8 * WALK_MPS) fast = f
      if (slow === 0 && pace < 0.15) slow = f
    }
    expect((slow - fast) / FPS).toBeGreaterThan(0.3)
    expect((slow - fast) / FPS).toBeLessThan(0.9)
  })

  it('never speeds up, backs off or overshoots while stopping, and ends where the engine has the walker', () => {
    const { drawn, endX } = walkAndHalt(3, 6)
    for (let f = Math.round(3.3 * FPS); f < drawn.length; f++) {
      expect(paceAt(drawn, f)).toBeLessThanOrEqual(paceAt(drawn, f - 1) + 0.02)
      expect(paceAt(drawn, f)).toBeGreaterThanOrEqual(0)
      expect(drawn[f]).toBeLessThanOrEqual(endX + 1e-4)
    }
    expect(drawn[Math.round(4.5 * FPS)]).toBeCloseTo(endX, 3)
  })

  it('draws a paused store as a frozen moment: walkers stay in mid stride, and only people standing at a rack are posed for it', () => {
    const crowd = new Crowd()
    // 0 walks to the checkout, 1 walks from one rack to the next, 2 stands at a rack.
    const v = view(3)
    for (let i = 0; i < 3; i++) {
      v.id[i] = 50 + i
      v.x[i] = i * 3
    }
    v.phase[1] = BROWSING
    v.phase[2] = BROWSING
    v.speed[0] = WALK_MPS
    v.speed[1] = WALK_MPS
    // The page opens on a moment of the scenario with the simulation paused, the way every still is taken.
    for (let f = 0; f < 2 * FPS; f++) crowd.update(v, new Uint8Array(6), 1 / FPS, 700, 10, 'line', false)
    expect(crowd.walk[0]).toBe(1)
    expect(crowd.pace[0]).toBeCloseTo(WALK_MPS, 5)
    expect(crowd.walk[1]).toBe(1)
    expect(crowd.activity[1]).toBe(0)
    expect(crowd.walk[2]).toBe(0)
    expect(crowd.activity[2]).toBe(1)
  })

  it('lets someone new fade in where they stand, and never reports them smaller than they are', () => {
    const crowd = new Crowd()
    const v = view(2)
    v.id[0] = 7
    v.count = 1
    for (let f = 0; f < 30; f++) crowd.update(v, new Uint8Array(6), 1 / FPS, 100 + f / FPS, 1, 'line')
    // Whoever is there when the page opens is simply there.
    expect(crowd.shown[0]).toBe(1)
    v.count = 2
    v.id[1] = 8
    v.x[1] = 5
    crowd.update(v, new Uint8Array(6), 1 / FPS, 100.5, 1, 'line')
    const first = crowd.shown[1]
    expect(first).toBeLessThan(0.25)
    for (let f = 1; f < 0.6 * FPS; f++) crowd.update(v, new Uint8Array(6), 1 / FPS, 100.5 + f / FPS, 1, 'line')
    expect(crowd.shown[1]).toBeGreaterThan(0.95)
    // The crowd no longer has a size to ease: figures are full size from the first frame.
    expect('scale' in crowd).toBe(false)
  })

  it('a queue in a frozen moment is people, not a ruled row: spacing, side and facing differ by person', () => {
    const crowd = new Crowd()
    const n = 11
    const v = waitingLine(n, FIT_QUEUE, FITTING_QUEUE_PATH)
    for (let f = 0; f < 2 * FPS; f++) crowd.update(v, new Uint8Array(6), 1 / FPS, 1500, 10, 'line', false)
    const gaps: number[] = []
    const sides: number[] = []
    const turns: number[] = []
    for (let i = 0; i < n; i++) {
      // The fitting queue runs along x: z is to the side of it.
      sides.push(crowd.z[i] - v.z[i])
      turns.push(crowd.heading[i] - v.heading[i])
      if (i > 0) gaps.push(Math.hypot(crowd.x[i] - crowd.x[i - 1], crowd.z[i] - crowd.z[i - 1]))
      expect(Math.hypot(crowd.x[i] - v.x[i], crowd.z[i] - v.z[i])).toBeLessThanOrEqual(0.25)
    }
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThanOrEqual(0.1)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.55)
    expect(Math.max(...sides) - Math.min(...sides)).toBeGreaterThanOrEqual(0.1)
    expect(Math.max(...turns) - Math.min(...turns)).toBeGreaterThanOrEqual(0.6)
  })

  it('people kept waiting shift where they stand: within any 5 s at 1x most of a line has moved or turned', () => {
    const crowd = new Crowd()
    const n = 10
    const v = waitingLine(n, PAY_QUEUE, QUEUE_PATH_LINE)
    const run = (fromS: number, seconds: number): void => {
      for (let f = 0; f < seconds * FPS; f++) {
        const reportS = fromS + Math.floor(f / FPS / DT_S) * DT_S
        crowd.update(v, new Uint8Array(6), 1 / FPS, reportS, 1, 'line')
      }
    }
    run(1000, 8)
    for (let window = 0; window < 3; window++) {
      const x0 = Array.from(crowd.x.subarray(0, n))
      const z0 = Array.from(crowd.z.subarray(0, n))
      const h0 = Array.from(crowd.heading.subarray(0, n))
      let changed = 0
      let furthest = 0
      const moved = new Float32Array(n)
      const turned = new Float32Array(n)
      for (let f = 0; f < 5 * FPS; f++) {
        const reportS = 1008 + window * 5 + Math.floor(f / FPS / DT_S) * DT_S
        crowd.update(v, new Uint8Array(6), 1 / FPS, reportS, 1, 'line')
        for (let i = 0; i < n; i++) {
          moved[i] = Math.max(moved[i], Math.hypot(crowd.x[i] - x0[i], crowd.z[i] - z0[i]))
          turned[i] = Math.max(turned[i], Math.abs(crowd.heading[i] - h0[i]))
          furthest = Math.max(furthest, Math.hypot(crowd.x[i] - v.x[i], crowd.z[i] - v.z[i]))
          if (i > 0) expect(Math.hypot(crowd.x[i] - crowd.x[i - 1], crowd.z[i] - crowd.z[i - 1])).toBeGreaterThanOrEqual(0.55)
        }
      }
      for (let i = 0; i < n; i++) if (moved[i] > 0.03 || turned[i] > 0.2) changed++
      expect(changed).toBeGreaterThanOrEqual(6)
      expect(furthest).toBeLessThanOrEqual(0.25)
    }
  })

  it('gives the same person the same number in whichever slot, and different people different ones', () => {
    const numbers = new Set<number>()
    for (let run = 0; run < 2; run++) {
      const crowd = new Crowd()
      // The second run fills the slots in the other order.
      const v = view(40)
      for (let i = 0; i < 40; i++) v.id[i] = run === 0 ? 1000 + i : 1039 - i
      crowd.update(v, new Uint8Array(6), 1 / FPS, 100, 1, 'line')
      for (let s = 0; s < 40; s++) {
        if (run === 0) numbers.add(crowd.person[s])
        else expect(numbers.has(crowd.person[s])).toBe(true)
      }
    }
    expect(numbers.size).toBe(40)
  })
})
