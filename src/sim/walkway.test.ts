import { describe, expect, it } from 'vitest'
import { CLEAR_WIDTH_AMBER_M, CLEAR_WIDTH_GREEN_M, WALKWAY, WALKWAY_WIDTH_M } from './layout'
import { WALK } from './params'
import { LINE_SLOTS } from './queues'
import {
  USABLE_WIDTH_M, blockedPercent, clearWidthAcross, createWalkway, flowPerMinPerM, lightIndex, lightName,
} from './walkway'

/** Positions across the walkway of the first n people of the straight checkout line. */
function lineZs(n: number): number[] {
  return LINE_SLOTS.slice(0, n).map((s) => s[1])
}

describe('clear width formula', () => {
  it('leaves the walkway width less 0.2 m at each wall when nobody stands in it', () => {
    expect(USABLE_WIDTH_M).toBeCloseTo(WALKWAY_WIDTH_M - 0.4, 12)
    expect(clearWidthAcross([])).toBeCloseTo(2.6, 12)
  })

  it('ignores people who stand well clear of the walkway', () => {
    expect(clearWidthAcross([0.2, 2.45, 4.7])).toBeCloseTo(2.6, 12)
    expect(clearWidthAcross([WALKWAY.z1 + 1.2])).toBeCloseTo(2.6, 12)
  })

  it('takes a 0.3 m body plus 0.5 m of room off the side a person stands on', () => {
    // Someone at the inner edge: their footprint reaches 0.8 m in, 0.6 m past the wall buffer.
    expect(clearWidthAcross([WALKWAY.z0])).toBeCloseTo(2.6 - 0.6, 9)
    // Someone 1 m in from the edge leaves 3 - 0.2 - 1.8 = 1.0 m on the far side and nothing usable behind them.
    expect(clearWidthAcross([WALKWAY.z0 + 1])).toBeCloseTo(1.0, 9)
  })

  it('reports the widest gap, not the sum of the gaps', () => {
    // One person a third of the way across: 0.2 m behind (unusable) and 1.5 m in front.
    expect(clearWidthAcross([6.3])).toBeCloseTo(8.3 - 7.1, 9)
    // One person against the far side: the gap is on the near side.
    expect(clearWidthAcross([8.0])).toBeCloseTo(7.2 - 5.7, 9)
  })

  it('counts a gap narrower than 0.6 m as no way through', () => {
    // Dead centre: 0.5 m each side of the footprint.
    expect(clearWidthAcross([7.0])).toBe(0)
    expect(clearWidthAcross([6.95])).toBe(0)
    // Just enough on one side.
    expect(clearWidthAcross([7.11])).toBeGreaterThanOrEqual(WALK.minGapM)
  })

  it('merges overlapping footprints and does not depend on the order given', () => {
    const a = clearWidthAcross([5.95, 6.6, 5.45])
    const b = clearWidthAcross([5.45, 5.95, 6.6])
    expect(a).toBe(b)
    expect(a).toBeCloseTo(8.3 - 7.4, 9)
    expect(clearWidthAcross([6.0, 6.0, 6.0])).toBeCloseTo(clearWidthAcross([6.0]), 12)
  })

  it('is never negative and never more than the usable width', () => {
    for (let z = 3; z <= 11; z += 0.05) {
      const cw = clearWidthAcross([z])
      expect(cw).toBeGreaterThanOrEqual(0)
      expect(cw).toBeLessThanOrEqual(USABLE_WIDTH_M + 1e-12)
    }
  })

  it('narrows as the checkout line grows into the walkway', () => {
    // Up to seven people: nobody near the walkway.
    expect(clearWidthAcross(lineZs(7))).toBeCloseTo(2.6, 9)
    // The eighth stands just short of the edge, but their room reaches in: 2.05 m, still green.
    expect(clearWidthAcross(lineZs(8))).toBeCloseTo(2.05, 9)
    expect(lightName(lightIndex(clearWidthAcross(lineZs(8))))).toBe('green')
    // The ninth stands 0.7 m inside the walkway: 1.3 m left, red. Two people can no longer pass each other.
    expect(clearWidthAcross(lineZs(9))).toBeCloseTo(1.3, 9)
    expect(lightName(lightIndex(clearWidthAcross(lineZs(9))))).toBe('red')
    // The tenth leaves 0.55 m, which is less than a person needs: closed.
    expect(clearWidthAcross(lineZs(10))).toBe(0)
    let last = Infinity
    for (let n = 0; n <= 13; n++) {
      const cw = clearWidthAcross(lineZs(n))
      expect(cw).toBeLessThanOrEqual(last)
      last = cw
    }
  })
})

describe('walkway light', () => {
  it('is green at 2.0 m or more, amber from 1.5 m, red below', () => {
    expect(lightName(lightIndex(2.6))).toBe('green')
    expect(lightName(lightIndex(CLEAR_WIDTH_GREEN_M))).toBe('green')
    expect(lightName(lightIndex(CLEAR_WIDTH_GREEN_M - 0.01))).toBe('amber')
    expect(lightName(lightIndex(CLEAR_WIDTH_AMBER_M))).toBe('amber')
    expect(lightName(lightIndex(CLEAR_WIDTH_AMBER_M - 0.01))).toBe('red')
    expect(lightName(lightIndex(0))).toBe('red')
  })

  it('reports the blocked share of the usable width', () => {
    expect(blockedPercent(USABLE_WIDTH_M)).toBe(0)
    expect(blockedPercent(USABLE_WIDTH_M / 2)).toBe(50)
    expect(blockedPercent(0)).toBe(100)
    expect(blockedPercent(99)).toBe(0)
  })
})

describe('walkway flow', () => {
  it('is zero for an empty walkway and scales with passes per metre of clear width', () => {
    const wk = createWalkway()
    expect(flowPerMinPerM(wk)).toBe(0)
    for (let i = 0; i < 13; i++) wk.passTimes.push(i)
    // 13 passes in the 60 s window over 2.6 m: 5 people per minute per metre.
    expect(flowPerMinPerM(wk)).toBeCloseTo((13 * (60 / WALK.flowWindowS)) / 2.6, 9)
    // The same passes through a blocked walkway are squeezed through the minimum gap, not divided by zero.
    wk.clearWidthM = 0
    expect(Number.isFinite(flowPerMinPerM(wk))).toBe(true)
    expect(flowPerMinPerM(wk)).toBeCloseTo((13 * (60 / WALK.flowWindowS)) / WALK.minGapM, 9)
  })
})
