import { describe, expect, it } from 'vitest'
import { NODE, NODES } from './controlState'
import { createStoreSim } from './sim'
import { senseTick } from './sense'
import { createWorld } from './setup'
import type { SimEvent } from './types'
import { ZONE_A, type World } from './world'

/** A store with 10 people counted in zone A, 5 in the checkout queue's walkway overflow, 7 waiting at the fitting rooms. */
function crowded(countScale?: number): World {
  const w = createWorld(countScale === undefined ? { seed: 3, policy: 'manual' } : { seed: 3, policy: 'manual', countScale })
  w.zones.counts[ZONE_A] = 10
  w.walkway.spill = 5
  return w
}

function from(readings: readonly SimEvent[], node: number): SimEvent['payload'] {
  const r = readings.find((e) => e.source === NODES[node])
  if (!r) throw new Error(`no reading from node ${node}`)
  return r.payload
}

describe('camera count scale', () => {
  it('leaves every reading as it was when it is not set, or set to 1', () => {
    expect(senseTick(crowded(1))).toEqual(senseTick(crowded()))
    expect(from(senseTick(crowded()), NODE.camW).spill).toBe(5)
  })

  it('scales the head counts a camera reports, and nothing a camera does not count', () => {
    const plain = senseTick(crowded())
    const high = senseTick(crowded(1.4))
    const low = senseTick(crowded(0.76))
    // People standing in the walkway: 5 seen as 7 by a camera that counts 40% high, as 4 by one that counts 24% low.
    expect(from(high, NODE.camW).spill).toBe(7)
    expect(from(low, NODE.camW).spill).toBe(4)
    // A zone count keeps the engine's own off-by-one on top of the scale.
    expect(Math.abs((from(high, NODE.camA).count as number) - 14)).toBeLessThanOrEqual(1)
    expect(Math.abs((from(low, NODE.camA).count as number) - 8)).toBeLessThanOrEqual(1)
    // Geometry, the door counter, the room sensors and the tills are not head counts from a camera.
    for (const key of ['overlapPct', 'clearCm', 'passPerMin'] as const) expect(from(high, NODE.camW)[key]).toBe(from(plain, NODE.camW)[key])
    expect(from(high, NODE.door)).toEqual(from(plain, NODE.door))
    expect(from(high, NODE.rooms)).toEqual(from(plain, NODE.rooms))
    expect(from(high, NODE.pos)).toEqual(from(plain, NODE.pos))
  })

  it('does not change a run that does not ask for it', () => {
    const a = createStoreSim({ seed: 11, policy: 'omniflow', durationS: 600 })
    const b = createStoreSim({ seed: 11, policy: 'omniflow', durationS: 600, countScale: 1 })
    a.runTo(600)
    b.runTo(600)
    expect(b.snapshot().metrics).toEqual(a.snapshot().metrics)
  })

  it('changes what the engine acts on when the cameras count wrong', () => {
    const exact = createStoreSim({ seed: 7, policy: 'omniflow' })
    const high = createStoreSim({ seed: 7, policy: 'omniflow', countScale: 1.4 })
    exact.runTo(exact.config.durationS)
    high.runTo(high.config.durationS)
    const raised = (s: typeof exact): number[] => s.snapshot().incidents.map((i) => i.raisedAtS)
    expect(raised(high)).not.toEqual(raised(exact))
  })
})
