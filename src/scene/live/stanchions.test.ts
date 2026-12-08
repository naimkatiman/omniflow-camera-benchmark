import { describe, expect, it } from 'vitest'
import { COUNTERS, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, WALKWAY, type Pt } from '../../sim/layout'
import { LINE_SLOTS, SERPENTINE_SLOTS } from '../../sim/queues'
import type { QueueLayout } from '../../sim/types'
import { planStanchions, type StanchionPlan } from './stanchions'

/** A standing body (0.22 m) plus a post base (0.15 m) plus room to see floor between them. */
const CLEAR_OF_QUEUE_M = 0.6
/** The head of the line walks to a counter without brushing a post. */
const CLEAR_OF_ROUTE_M = 0.45

const LAYOUTS: { layout: QueueLayout; path: Pt[]; slots: Pt[] }[] = [
  { layout: 'line', path: QUEUE_PATH_LINE, slots: LINE_SLOTS },
  { layout: 'serpentine', path: QUEUE_PATH_SERPENTINE, slots: SERPENTINE_SLOTS },
]

function toSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const len2 = dx * dx + dz * dz
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2))
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t))
}

function belts(plan: StanchionPlan): [Pt, Pt][] {
  const out: [Pt, Pt][] = []
  for (let j = 0; j < plan.beltCount; j++) {
    const a = plan.belts[j * 2]
    const b = plan.belts[j * 2 + 1]
    out.push([[plan.posts[a * 2], plan.posts[a * 2 + 1]], [plan.posts[b * 2], plan.posts[b * 2 + 1]]])
  }
  return out
}

/** Closest approach of two segments, sampled: enough for clearances of tens of centimetres. */
function segmentToSegment(a: Pt, b: Pt, c: Pt, d: Pt): number {
  let least = Infinity
  for (let i = 0; i <= 40; i++) {
    const p: Pt = [a[0] + ((b[0] - a[0]) * i) / 40, a[1] + ((b[1] - a[1]) * i) / 40]
    least = Math.min(least, toSegment(p, c, d))
  }
  return least
}

describe('queue stanchions', () => {
  for (const { layout, path, slots } of LAYOUTS) {
    const plan = planStanchions(layout, path)
    const ropes = belts(plan)

    it(`${layout}: has a roped lane`, () => {
      expect(plan.used).toBeGreaterThan(3)
      expect(ropes.length).toBeGreaterThan(2)
    })

    it(`${layout}: no rope or post within ${CLEAR_OF_QUEUE_M} m of anywhere a queue member stands`, () => {
      let least = Infinity
      for (const slot of slots) for (const [a, b] of ropes) least = Math.min(least, toSegment(slot, a, b))
      expect(least).toBeGreaterThanOrEqual(CLEAR_OF_QUEUE_M)
    })

    it(`${layout}: the head of the line reaches every counter without crossing a rope`, () => {
      let least = Infinity
      for (const counter of COUNTERS) for (const [a, b] of ropes) least = Math.min(least, segmentToSegment(slots[0], counter.serve, a, b))
      expect(least).toBeGreaterThanOrEqual(CLEAR_OF_ROUTE_M)
    })

    it(`${layout}: no post stands in the walkway`, () => {
      for (let i = 0; i < plan.used; i++) expect(plan.posts[i * 2 + 1]).toBeLessThan(WALKWAY.z0)
    })
  }
})
