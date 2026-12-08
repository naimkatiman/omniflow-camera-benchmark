import { describe, expect, it } from 'vitest'
import { DT_S } from '../../sim/params'
import { SHOPPER_PHASES, type ShopperView } from '../../sim/types'
import { Crowd } from './crowd'

const FPS = 60
const WALK_MPS = 1.25
const TO_CHECKOUT = SHOPPER_PHASES.indexOf('toCheckout')
const BROWSING = SHOPPER_PHASES.indexOf('browsing')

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
