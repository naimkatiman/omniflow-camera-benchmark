import { describe, expect, it } from 'vitest'
import { planStanchions } from '../scene/live/stanchions'
import { QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, type Pt } from './layout'
import { navFor, pathLength } from './nav'
import { MOVE, QUEUE } from './params'
import { SERPENTINE_MOUTH, paySlots } from './queues'
import { RAIL_HALF_M, RAIL_OFFSET_M, nearestPostM, railsOf } from './rails'
import type { QueueLayout } from './types'

const LAYOUTS: QueueLayout[] = ['line', 'serpentine']
const PATHS: Record<QueueLayout, Pt[]> = { line: QUEUE_PATH_LINE, serpentine: QUEUE_PATH_SERPENTINE }

/** The posts the 3D scene draws for a layout. */
function drawnPosts(layout: QueueLayout): Pt[] {
  const plan = planStanchions(layout, PATHS[layout])
  return Array.from({ length: plan.used }, (_, i): Pt => [plan.posts[i * 2], plan.posts[i * 2 + 1]])
}

describe('stanchions as the engine sees them', () => {
  it('has a post exactly where the scene draws one, and no others', () => {
    for (const layout of LAYOUTS) {
      const drawn = drawnPosts(layout)
      const known = railsOf(layout).posts
      expect(known.length).toBe(drawn.length)
      // The scene keeps its posts in 32-bit floats, hence the tolerance.
      for (const [x, z] of drawn) expect(nearestPostM(layout, x, z)).toBeLessThan(1e-4)
      for (const [x, z] of known) {
        expect(Math.min(...drawn.map((p) => Math.hypot(p[0] - x, p[1] - z)))).toBeLessThan(1e-4)
      }
    }
  })

  it('runs a thin box along every belt, from post to post', () => {
    for (const layout of LAYOUTS) {
      const { chains, rects } = railsOf(layout)
      expect(rects.length).toBe(chains.reduce((n, c) => n + c.length - 1, 0))
      for (const r of rects) {
        const thin = Math.min(r.x1 - r.x0, r.z1 - r.z0)
        expect(thin).toBeCloseTo(RAIL_HALF_M * 2, 9)
      }
    }
  })

  it('keeps every queue place and the way into the serpentine clear of the posts', () => {
    for (const layout of LAYOUTS) {
      for (const [x, z] of paySlots(layout)) expect(nearestPostM(layout, x, z)).toBeGreaterThan(0.4)
    }
    expect(nearestPostM('serpentine', SERPENTINE_MOUTH[0], SERPENTINE_MOUTH[1])).toBeGreaterThan(0.45)
    expect(navFor('serpentine').insideFixtureClearance(SERPENTINE_MOUTH[0], SERPENTINE_MOUTH[1])).toBe(false)
  })

  it('stops a step across a belt and allows one along it', () => {
    const line = navFor('line')
    const railX = QUEUE_PATH_LINE[0][0] - RAIL_OFFSET_M
    expect(line.crossesRope(railX - 0.5, 2, railX + 0.5, 2)).toBe(true)
    expect(line.crossesRope(railX - 0.5, 1, railX - 0.5, 4)).toBe(false)
    // Past the end of the rail, in the walkway, there is nothing to cross.
    expect(line.crossesRope(railX - 0.5, 6.5, railX + 0.5, 6.5)).toBe(false)
    // The serpentine has belts where the straight line has none.
    expect(line.crossesRope(8.0, 2, 8.6, 2)).toBe(false)
    expect(navFor('serpentine').crossesRope(8.0, 2, 8.6, 2)).toBe(true)
  })

  it('cannot be joined through: nobody behind the rail is within joining distance of the line', () => {
    const nearestCentreM = RAIL_OFFSET_M + RAIL_HALF_M + MOVE.bodyRadiusM
    expect(nearestCentreM).toBeGreaterThan(QUEUE.joinRadiusM)
  })

  it('plans every way to the queue round the belts, never across one', () => {
    const starts: Pt[] = [[4.4, 1.6], [4.6, -2.6], [5.5, 7], [-0.6, 5.0], [12.0, 5.6], [8.0, 6.5]]
    for (const layout of LAYOUTS) {
      const nav = navFor(layout)
      const goals: Pt[] = layout === 'serpentine' ? [SERPENTINE_MOUTH] : [[10.4, 2.45], [10.4, 6.2], [10.4, 0.2 + 0.85]]
      for (const from of starts) {
        for (const goal of goals) {
          const way = nav.route(from, goal)
          expect(way.length).toBeGreaterThan(0)
          let [ax, az] = from
          for (const [bx, bz] of way) {
            expect(nav.crossesRope(ax, az, bx, bz)).toBe(false)
            ax = bx
            az = bz
          }
          expect(way[way.length - 1]).toEqual(goal)
        }
      }
    }
  })

  it('sends the tail of a re-laid line round by the near side of the lanes, not across the store and back', () => {
    const nav = navFor('serpentine')
    // The places of the straight line that stand in the walkway: the people a re-lay sends round.
    for (const from of [[10.4, 5.45], [10.4, 6.2], [10.4, 7.7], [10.4, 9.2]] as Pt[]) {
      const way = nav.route(from, SERPENTINE_MOUTH)
      // West along the walkway, north past the end of the lanes: about 16 m. By the centre aisle it is 28.
      expect(pathLength(from, way)).toBeLessThan(19)
      for (const [x] of way) expect(x).toBeGreaterThan(4)
    }
  })
})
