import { describe, expect, it } from 'vitest'
import { createShopper } from './journey'
import { ZONES } from './layout'
import { DT_S } from './params'
import { LINE_SLOTS, SERPENTINE_SLOTS, inThroughRoute } from './queues'
import type { Pt } from './layout'
import { quietWorld } from './testKit'
import { PH, ZONE_D, ZONE_W, type World } from './world'
import { measureZones, zoneAt } from './zones'

/** An empty store with `n` people standing in the checkout queue on the given places. */
function withQueue(slots: readonly Pt[], n: number): World {
  const w = quietWorld()
  w.shoppers.length = 0
  w.checkout.queue.length = 0
  for (let k = 0; k < n; k++) {
    const s = createShopper(w)
    s.phase = PH.payQueue
    s.x = slots[k][0]
    s.z = slots[k][1]
    w.shoppers.push(s)
    w.checkout.queue.push(s.id)
  }
  w.zones.overCapS.fill(0)
  return w
}

describe('the checkout counts its own queue', () => {
  it('a straight line of 14 has half its people outside the zone on the floor plan, most of them in the walkway', () => {
    const outside = LINE_SLOTS.slice(0, 14).filter((p) => zoneAt(p[0], p[1]) !== ZONE_D)
    expect(outside.length).toBe(7)
    expect(outside.filter((p) => inThroughRoute(p[0], p[1])).length).toBeGreaterThanOrEqual(5)
  })

  it('counts every queue member at the checkout, wherever the tail of the line stands', () => {
    const w = withQueue(LINE_SLOTS, 14)
    measureZones(w)
    expect(w.zones.counts[ZONE_D]).toBe(14)
    // Nobody is counted twice: the walkway holds passers-by only.
    expect(w.zones.counts[ZONE_W]).toBe(0)
  })

  it('a line too long for the zone is over its limit whether it is straight or folded', () => {
    expect(ZONES.D.capacity).toBeLessThan(14)
    for (const slots of [LINE_SLOTS, SERPENTINE_SLOTS]) {
      const w = withQueue(slots, 14)
      measureZones(w)
      expect(w.zones.overCapS[ZONE_D]).toBe(DT_S)
    }
  })

  it('someone walking through the walkway is still counted there', () => {
    const w = withQueue(LINE_SLOTS, 3)
    const passer = createShopper(w)
    passer.phase = PH.exiting
    passer.x = 2
    passer.z = 7
    w.shoppers.push(passer)
    measureZones(w)
    expect(w.zones.counts[ZONE_W]).toBe(1)
    expect(w.zones.counts[ZONE_D]).toBe(3)
  })
})
