import { describe, expect, it } from 'vitest'
import { dist, pointAlong, polylineLength, queueSlots } from './geometry'
import {
  FITTING_QUEUE_PATH, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, QUEUE_SPACING_M, STORE, WALKWAY, ZONES, type Pt,
} from './layout'
import { insideFixtureBody } from './nav'
import {
  FIT_SLOTS, LINE_PATH_WITH_OVERFLOW, LINE_SLOTS, SERPENTINE_SLOTS, inThroughRoute, paySlots, slotAt,
  slotsInThroughRoute,
} from './queues'

const L_SHAPE: Pt[] = [[0, 0], [3, 0], [3, 4]]

describe('position along a polyline', () => {
  it('measures length over every leg', () => {
    expect(polylineLength(L_SHAPE)).toBeCloseTo(7, 12)
    expect(polylineLength([[2, 2]])).toBe(0)
  })

  it('walks the first leg, turns the corner, and walks the second', () => {
    expect(pointAlong(L_SHAPE, 0)).toEqual([0, 0])
    expect(pointAlong(L_SHAPE, 1.5)).toEqual([1.5, 0])
    expect(pointAlong(L_SHAPE, 3)).toEqual([3, 0])
    const p = pointAlong(L_SHAPE, 4.25)
    expect(p[0]).toBeCloseTo(3, 12)
    expect(p[1]).toBeCloseTo(1.25, 12)
  })

  it('clamps to both ends', () => {
    expect(pointAlong(L_SHAPE, -2)).toEqual([0, 0])
    expect(pointAlong(L_SHAPE, 99)).toEqual([3, 4])
  })

  it('skips a zero-length leg', () => {
    const p = pointAlong([[0, 0], [0, 0], [2, 0]], 1)
    expect(p[0]).toBeCloseTo(1, 12)
    expect(p[1]).toBeCloseTo(0, 12)
  })

  it('returns a fresh point, never a reference into the polyline', () => {
    const p = pointAlong(L_SHAPE, 0)
    p[0] = 99
    expect(L_SHAPE[0][0]).toBe(0)
  })

  it('places one slot per spacing, measured along the line and not across the corner', () => {
    const slots = queueSlots(L_SHAPE, 1)
    expect(slots.length).toBe(8)
    expect(slots[0]).toEqual([0, 0])
    expect(slots[3][0]).toBeCloseTo(3, 9)
    expect(slots[3][1]).toBeCloseTo(0, 9)
    expect(slots[7][1]).toBeCloseTo(4, 9)
    // A slot is included when the polyline ends exactly on it, despite rounding in the running sum.
    expect(queueSlots([[0, 0], [0, 0.3]], 0.1).length).toBe(4)
  })
})

describe('checkout queue places', () => {
  it('puts the head on the first point of the layout line and spaces members evenly', () => {
    expect(LINE_SLOTS[0]).toEqual(QUEUE_PATH_LINE[0])
    expect(SERPENTINE_SLOTS[0]).toEqual(QUEUE_PATH_SERPENTINE[0])
    for (const slots of [LINE_SLOTS, SERPENTINE_SLOTS, FIT_SLOTS]) {
      for (let k = 1; k < slots.length; k++) {
        const gap = dist(slots[k][0], slots[k][1], slots[k - 1][0], slots[k - 1][1])
        // Exactly one spacing on a straight leg, a little less straight-line across a corner, never a pile-up.
        expect(gap).toBeLessThanOrEqual(QUEUE_SPACING_M + 1e-9)
        expect(gap).toBeGreaterThan(QUEUE_SPACING_M * 0.7)
      }
    }
  })

  it('keeps every place inside the store and out of fixtures', () => {
    for (const slots of [LINE_SLOTS, SERPENTINE_SLOTS, FIT_SLOTS]) {
      for (const [x, z] of slots) {
        expect(x).toBeGreaterThan(STORE.x0)
        expect(x).toBeLessThan(STORE.x1)
        expect(z).toBeGreaterThan(STORE.z0)
        expect(z).toBeLessThan(STORE.z1)
        expect(insideFixtureBody(x, z)).toBe(false)
      }
    }
  })

  it('never has two places of one layout on top of each other', () => {
    for (const slots of [LINE_SLOTS, SERPENTINE_SLOTS, FIT_SLOTS]) {
      for (let a = 0; a < slots.length; a++) {
        for (let b = a + 2; b < slots.length; b++) {
          expect(dist(slots[a][0], slots[a][1], slots[b][0], slots[b][1])).toBeGreaterThan(QUEUE_SPACING_M * 0.9)
        }
      }
    }
  })

  it('holds a festive queue: more places than the longest line the baseline builds', () => {
    expect(LINE_SLOTS.length).toBeGreaterThanOrEqual(18)
    expect(SERPENTINE_SLOTS.length).toBeGreaterThanOrEqual(18)
    expect(FIT_SLOTS.length).toBeGreaterThanOrEqual(14)
  })

  it('folds the straight line back beside itself when the layout line runs out', () => {
    const base = queueSlots(QUEUE_PATH_LINE, QUEUE_SPACING_M).length
    expect(LINE_SLOTS.slice(0, base)).toEqual(queueSlots(QUEUE_PATH_LINE, QUEUE_SPACING_M))
    expect(polylineLength(LINE_PATH_WITH_OVERFLOW)).toBeGreaterThan(polylineLength(QUEUE_PATH_LINE))
    for (const [x, z] of LINE_SLOTS.slice(base)) {
      expect(z).toBeGreaterThanOrEqual(WALKWAY.z0)
      expect(Math.abs(x - QUEUE_PATH_LINE[0][0])).toBeLessThanOrEqual(QUEUE_SPACING_M + 1e-9)
    }
  })

  it('answers with the last place for a member beyond the end', () => {
    expect(slotAt(LINE_SLOTS, 3)).toBe(LINE_SLOTS[3])
    expect(slotAt(LINE_SLOTS, 999)).toBe(LINE_SLOTS[LINE_SLOTS.length - 1])
  })

  it('selects the places by layout name', () => {
    expect(paySlots('line')).toBe(LINE_SLOTS)
    expect(paySlots('serpentine')).toBe(SERPENTINE_SLOTS)
  })
})

describe('spill counting', () => {
  it('treats the walkway and the door strip beyond it as the through-route', () => {
    expect(inThroughRoute(10.4, WALKWAY.z0 - 0.05)).toBe(false)
    expect(inThroughRoute(10.4, WALKWAY.z0)).toBe(true)
    expect(inThroughRoute(10.4, 7)).toBe(true)
    expect(inThroughRoute(10.4, 9.2)).toBe(true)
    expect(inThroughRoute(WALKWAY.x1 + 0.2, 7)).toBe(false)
  })

  it('keeps the first eight people of the straight line out of the walkway and counts everyone after them', () => {
    // Slot k stands at z = 0.2 + 0.75 k: slot 7 at 5.45 is the last one short of the walkway edge at 5.5.
    expect(LINE_SLOTS[7][1]).toBeCloseTo(5.45, 9)
    expect(LINE_SLOTS[8][1]).toBeCloseTo(6.2, 9)
    for (let n = 0; n <= 8; n++) expect(slotsInThroughRoute(LINE_SLOTS, n)).toBe(0)
    for (let n = 9; n <= LINE_SLOTS.length; n++) expect(slotsInThroughRoute(LINE_SLOTS, n)).toBe(n - 8)
  })

  it('does not count past the end of the layout', () => {
    expect(slotsInThroughRoute(LINE_SLOTS, 500)).toBe(LINE_SLOTS.length - 8)
    expect(slotsInThroughRoute(LINE_SLOTS, 0)).toBe(0)
  })

  it('keeps the whole serpentine inside zone D and out of the walkway', () => {
    expect(slotsInThroughRoute(SERPENTINE_SLOTS, SERPENTINE_SLOTS.length)).toBe(0)
    const d = ZONES.D.rect
    for (const [x, z] of SERPENTINE_SLOTS) {
      expect(x).toBeGreaterThanOrEqual(d.x0)
      expect(x).toBeLessThanOrEqual(d.x1)
      expect(z).toBeGreaterThanOrEqual(d.z0)
      expect(z).toBeLessThanOrEqual(d.z1)
    }
  })

  it('keeps the fitting queue out of the walkway', () => {
    expect(FIT_SLOTS[0]).toEqual(FITTING_QUEUE_PATH[0])
    expect(slotsInThroughRoute(FIT_SLOTS, FIT_SLOTS.length)).toBe(0)
  })
})
