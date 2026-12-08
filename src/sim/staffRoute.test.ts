/**
 * The way a member of staff sent to a counter walks, which is also the
 * route drawn on the floor: round the head of the queue by the north
 * corridor and down behind the counters, never through the line, its
 * posts, or the stretch of walkway where the line spills.
 */
import { describe, expect, it } from 'vitest'
import { COUNTERS, STAFF_POSTS, type Pt } from './layout'
import { navFor } from './nav'
import { MOVE } from './params'
import { paySlots } from './queues'
import { railsOf } from './rails'
import { RULE_INFO } from './rules'
import { createStoreSim } from './sim'
import { assignStaff } from './staff'
import { quietWorld } from './testKit'
import type { QueueLayout } from './types'

const LAYOUTS: QueueLayout[] = ['line', 'serpentine']
/** Places of the straight line that matter: the roped part and the walkway stretch it spills into. */
const LINE_PLACES = 13

/** A point every 10 cm along a route, its corners included. */
function along(from: Pt, route: readonly (readonly [number, number])[]): Pt[] {
  const pts: Pt[] = [[from[0], from[1]]]
  let [ax, az] = from
  for (const [bx, bz] of route) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1))
    for (let i = 1; i <= n; i++) pts.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n])
    ax = bx
    az = bz
  }
  return pts
}

function nearestM(pts: readonly Pt[], to: readonly Pt[]): number {
  let best = Infinity
  for (const [x, z] of pts) for (const [tx, tz] of to) best = Math.min(best, Math.hypot(x - tx, z - tz))
  return best
}

function queuePlaces(layout: QueueLayout): Pt[] {
  return layout === 'line' ? paySlots(layout).slice(0, LINE_PLACES) : paySlots(layout)
}

describe('the way to a counter', () => {
  const starts: Pt[] = [...STAFF_POSTS, [-0.1, 5.1], [4.4, 1.6], [-12, 7], [6, 7], [3, -8.8]]

  it.each(LAYOUTS)('%s: goes round the head of the queue, a body width clear of every place in it and every post', (layout) => {
    for (const start of starts) {
      for (const counter of [0, 1, 2]) {
        const w = quietWorld()
        w.checkout.layout = layout
        const s = w.staff[0]
        s.x = start[0]
        s.z = start[1]
        const task = (['counter1', 'counter2', 'counter3'] as const)[counter]
        // Counters 1 and 2 have their cashiers: free the counter so the posting is allowed.
        for (const o of w.staff) if (o !== s && o.task === task) o.task = 'break'
        w.checkout.counters[counter].staffId = null
        expect(assignStaff(w, s.id, task).ok, `${layout} from ${start} to counter ${counter + 1}`).toBe(true)
        const route = s.path
        const label = `${layout} from ${start} to counter ${counter + 1}: ${JSON.stringify(route)}`
        expect(route[route.length - 1], label).toEqual(COUNTERS[counter].cashier)
        const pts = along(start, route)
        expect(nearestM(pts, queuePlaces(layout)), label).toBeGreaterThanOrEqual(MOVE.keepApartM)
        expect(nearestM(pts, railsOf(layout).posts), label).toBeGreaterThanOrEqual(MOVE.keepApartM)
        const nav = navFor(layout)
        for (const [x, z] of pts.slice(1)) expect(nav.insideFixtureBody(x, z), label).toBe(false)
        let [ax, az] = start
        for (const [bx, bz] of route) {
          expect(nav.crossesRope(ax, az, bx, bz), label).toBe(false)
          ax = bx
          az = bz
        }
        // And not past the cashiers already at work: the lane behind the counters, not their standing places.
        const others = COUNTERS.filter((_, i) => i !== counter).map((c) => c.cashier)
        expect(nearestM(pts, others), label).toBeGreaterThanOrEqual(MOVE.keepApartM)
      }
    }
  })

  it('seed 7, the walkway alert answered with "open counter 3": the drawn route is clear of everyone in the line', () => {
    const sim = createStoreSim({ seed: 7, policy: 'manual', standInPhones: true })
    let id: string | null = null
    for (let t = 1; t <= 1200 && id === null; t++) {
      sim.runTo(t)
      const walkway = sim.snapshot().incidents.find((i) => i.status === 'new' && i.rule === RULE_INFO.pay.name)
      if (walkway !== undefined) {
        sim.decide(walkway.id, 'dispatch', 'open_counter_3')
        id = walkway.id
      }
    }
    expect(id).not.toBeNull()
    const snap = sim.snapshot()
    const sent = snap.staff.find((s) => s.route.length > 0)
    if (sent === undefined) throw new Error('nobody was sent')
    const w = sim.world
    const pts = along([sent.x, sent.z], sent.route)
    const inLine: Pt[] = w.checkout.queue.map((q) => w.shoppers.find((s) => s.id === q)).map((s): Pt => [s?.x ?? 0, s?.z ?? 0])
    expect(inLine.length).toBeGreaterThanOrEqual(8)
    expect(nearestM(pts, inLine)).toBeGreaterThanOrEqual(MOVE.keepApartM)
    expect(nearestM(pts, railsOf(w.checkout.layout).posts)).toBeGreaterThanOrEqual(MOVE.keepApartM)
    expect(sent.route[sent.route.length - 1]).toEqual(COUNTERS[2].cashier)
  }, 120_000)
})
