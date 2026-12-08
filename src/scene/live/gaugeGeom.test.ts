import { describe, expect, it } from 'vitest'
import { MAX_POLY, boxHitsPoly, exitDistance, hullInto, insidePoly, nearestOnPoly, segmentHitsBox, weightTouching } from './gaugeGeom'

/** A 100 by 60 box with its top left corner at (10, 20), given corner by corner in no particular order. */
function boxHull(): { poly: Float32Array; n: number } {
  const pts = new Float32Array(MAX_POLY * 2)
  pts.set([110, 80, 10, 20, 110, 20, 10, 80, 60, 50])
  const poly = new Float32Array(MAX_POLY * 2)
  return { poly, n: hullInto(pts, 5, poly) }
}

describe('hullInto', () => {
  it('keeps the corners and drops a point inside', () => {
    const { poly, n } = boxHull()
    expect(n).toBe(4)
    const corners = new Set<string>()
    for (let i = 0; i < n; i++) corners.add(`${poly[i * 2]},${poly[i * 2 + 1]}`)
    expect(corners).toEqual(new Set(['10,20', '110,20', '110,80', '10,80']))
  })
})

describe('tests against a zone outline', () => {
  const { poly, n } = boxHull()

  it('knows inside from outside', () => {
    expect(insidePoly(60, 50, poly, n)).toBe(true)
    expect(insidePoly(5, 50, poly, n)).toBe(false)
    expect(insidePoly(60, 90, poly, n)).toBe(false)
  })

  it('measures the way out along a direction', () => {
    expect(exitDistance(poly, n, 60, 50, 1, 0)).toBeCloseTo(50)
    expect(exitDistance(poly, n, 60, 50, 0, -1)).toBeCloseTo(30)
  })

  it('finds a pill that touches the zone and passes one that stands clear', () => {
    expect(boxHitsPoly(100, 70, 140, 100, poly, n)).toBe(true)
    expect(boxHitsPoly(120, 20, 160, 80, poly, n)).toBe(false)
    expect(boxHitsPoly(30, 30, 50, 40, poly, n)).toBe(true)
  })

  it('separates a box from a slanted edge that its bounding box overlaps', () => {
    const tri = new Float32Array([0, 0, 100, 0, 0, 100])
    expect(boxHitsPoly(70, 70, 90, 90, tri, 3)).toBe(false)
    expect(boxHitsPoly(40, 40, 60, 60, tri, 3)).toBe(true)
  })

  it('gives the nearest point of the outline, its edge and the place along it', () => {
    const out = new Float32Array(4)
    nearestOnPoly(poly, n, 140, 50, out)
    expect(out[0]).toBeCloseTo(110)
    expect(out[1]).toBeCloseTo(50)
    const edge = out[2]
    const next = (edge + 1) % n
    // The point lies on the edge it names, half way along it.
    expect(poly[edge * 2]).toBe(110)
    expect(poly[next * 2]).toBe(110)
    expect(out[3]).toBeCloseTo(0.5)
  })
})

describe('weightTouching', () => {
  const rects = new Float32Array([0, 0, 10, 10, 1, 20, 0, 30, 10, 1.5, 100, 100, 110, 110, 1])

  it('sums the weight of the boxes touched', () => {
    expect(weightTouching(rects, 3, 5, 5, 25, 8, 8)).toBeCloseTo(2.5)
    expect(weightTouching(rects, 3, 40, 40, 60, 60, 8)).toBe(0)
  })

  it('stops at the ceiling', () => {
    expect(weightTouching(rects, 3, -5, -5, 200, 200, 2)).toBe(2)
  })

  it('does not count a box that only shares an edge', () => {
    expect(weightTouching(rects, 3, 10, 0, 20, 10, 8)).toBe(0)
  })
})

describe('segmentHitsBox', () => {
  it('finds a line through a box and one across its corner region', () => {
    expect(segmentHitsBox(0, 5, 20, 5, 5, 0, 10, 10)).toBe(true)
    expect(segmentHitsBox(0, 0, 20, 20, 5, 5, 10, 10)).toBe(true)
  })

  it('passes a line that stops short of the box or runs beside it', () => {
    expect(segmentHitsBox(0, 5, 4, 5, 5, 0, 10, 10)).toBe(false)
    expect(segmentHitsBox(0, 12, 20, 12, 5, 0, 10, 10)).toBe(false)
    expect(segmentHitsBox(12, 0, 12, 20, 5, 0, 10, 10)).toBe(false)
  })
})
