import { describe, expect, it } from 'vitest'
import { placeInDoorway, stepStore } from './engine'
import { createShopper } from './journey'
import { ENTRANCE, STORE_CAPACITY } from './layout'
import { ENTRY, MOVE } from './params'
import { createWorld } from './setup'
import type { World } from './world'

/** A surge big enough to take the store past its limit if nobody holds the door (twice the planned arrivals). */
function busyStore(hosted: boolean): World {
  const w = createWorld({ seed: 7, policy: 'baseline', demandScale: 2 })
  if (hosted) w.staff[0].duty = 'host'
  return w
}

function run(w: World, untilS: number, each: () => void): void {
  while (w.timeS < untilS) {
    stepStore(w)
    each()
  }
}

describe('the entrance with someone holding the door', () => {
  it('without a host the surge takes the store past its limit', () => {
    const w = busyStore(false)
    let most = 0
    run(w, 1100, () => { most = Math.max(most, w.shoppers.length) })
    expect(most).toBeGreaterThan(STORE_CAPACITY)
    expect(w.outside.length).toBe(0)
  })

  it('with a host nobody comes in while the store is at its limit: they wait outside, one out, one in', () => {
    const w = busyStore(true)
    let most = 0
    let mostOutside = 0
    run(w, 1100, () => {
      most = Math.max(most, w.shoppers.length)
      mostOutside = Math.max(mostOutside, w.outside.length)
    })
    expect(most).toBe(STORE_CAPACITY * ENTRY.holdAtShare)
    expect(mostOutside).toBeGreaterThan(0)
  })

  it('everyone held comes in, in the order they arrived, once there is room or the host has gone', () => {
    const w = busyStore(true)
    run(w, 1100, () => undefined)
    const waiting = w.outside.map((s) => s.id)
    expect(waiting.length).toBeGreaterThan(0)
    expect([...waiting].sort((a, b) => a - b)).toEqual(waiting)
    const inside = new Set(w.shoppers.map((s) => s.id))
    for (const id of waiting) expect(inside.has(id)).toBe(false)
    // The host is called away: the people outside come in one after the other.
    w.staff[0].duty = 'post'
    const order: number[] = []
    const seen = new Set(w.shoppers.map((s) => s.id))
    run(w, w.timeS + waiting.length, () => {
      for (const s of w.shoppers) if (!seen.has(s.id)) { seen.add(s.id); order.push(s.id) }
    })
    expect(order.slice(0, waiting.length)).toEqual(waiting)
    expect(w.outside.length).toBe(0)
    // Nobody was lost at the door.
    expect(w.tally.entered).toBe(w.tally.left + w.shoppers.length)
  })
})

describe('coming through the door', () => {
  /** An empty store with people standing in the doorway at the given places across it. */
  function doorway(xs: number[]): { w: World; z: number } {
    const w = createWorld({ seed: 7, policy: 'baseline' })
    w.shoppers.length = 0
    const z = createShopper(w).z
    for (const x of xs) {
      const s = createShopper(w)
      s.x = x
      w.shoppers.push(s)
    }
    return { w, z }
  }

  it('a newcomer steps in a pace from whoever is in the doorway, not shoulder to shoulder', () => {
    const { w, z } = doorway([-11, -10.6])
    // The opening has room for three more a pace apart: one to the left of the pair, one to the right, one at the far left.
    for (let k = 0; k < 3; k++) {
      const s = createShopper(w)
      s.x = -11 + 0.1 * k
      w.shoppers.push(s)
      placeInDoorway(w, s)
      expect(s.z).toBe(z)
      expect(s.x).toBeGreaterThan(ENTRANCE.x0)
      expect(s.x).toBeLessThan(ENTRANCE.x1)
      for (const o of w.shoppers) if (o !== s) expect(Math.abs(o.x - s.x)).toBeGreaterThanOrEqual(ENTRY.spacingM - 1e-9)
    }
  })

  it('with the doorway full a newcomer still never shares a place with anyone', () => {
    const xs: number[] = []
    // One person every 1.1 m: nowhere a pace from both neighbours, but room for a body between any two.
    for (let x = ENTRANCE.x0 + 0.4; x < ENTRANCE.x1 - 0.3; x += 1.1) xs.push(x)
    const { w } = doorway(xs)
    const s = createShopper(w)
    s.x = xs[2]
    w.shoppers.push(s)
    placeInDoorway(w, s)
    for (const o of w.shoppers) if (o !== s) expect(Math.abs(o.x - s.x)).toBeGreaterThanOrEqual(MOVE.keepApartM)
  })
})
