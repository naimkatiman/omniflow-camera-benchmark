import { describe, expect, it } from 'vitest'
import { dist, pointAlong, polylineLength, queueSlots } from './geometry'
import {
  FITTING_ATTENDANT_POST, FITTING_QUEUE_PATH, FITTING_ROOM_COUNT, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, QUEUE_SPACING_M, STORE,
  WALKWAY, ZONES, fittingRoomDoor, type Pt,
} from './layout'
import { arriveAtCheckout, payQueueCount, setQueueLayout } from './checkout'
import { createShopper } from './journey'
import { insideFixtureBody, navFor } from './nav'
import { DT_S, MOVE, QUEUE } from './params'
import {
  FIT_SLOTS, LINE_PATH_WITH_OVERFLOW, LINE_SLOTS, SERPENTINE_MOUTH, SERPENTINE_SLOTS, inThroughRoute, payJoinPoint,
  payJoinReached, payPath, paySlots, slotAt, slotsInThroughRoute, stepQueue,
} from './queues'
import { RAIL_HALF_M, RAIL_OFFSET_M, nearestPostM } from './rails'
import { storeMetric } from './rules'
import { senseTick } from './sense'
import { quietWorld } from './testKit'
import type { QueueLayout } from './types'
import { PH, indexShoppers, shopperById, type Shopper, type World } from './world'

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

/** A quiet store whose checkout queue is the given places, one person standing on each. */
function storeWithQueue(layout: QueueLayout, places: readonly Pt[]): World {
  const w = quietWorld()
  w.checkout.layout = layout
  for (const [x, z] of places) {
    const s = createShopper(w)
    s.x = x
    s.z = z
    s.phase = PH.payQueue
    w.shoppers.push(s)
    w.checkout.queue.push(s.id)
  }
  indexShoppers(w)
  return w
}

describe('joining the checkout queue', () => {
  const join: Pt = [0, 0]

  it('sends a newcomer to the straight line from behind its tail, on the line itself', () => {
    for (let n = 0; n < LINE_SLOTS.length - 1; n++) {
      const w = storeWithQueue('line', LINE_SLOTS.slice(0, n))
      payJoinPoint(w, join)
      const tail = LINE_SLOTS[n]
      // On the polyline the line stands on, at or beyond the next free place, never a step to the side of it.
      const along = Array.from({ length: 400 }, (_, i) => pointAlong(LINE_PATH_WITH_OVERFLOW, (i / 399) * polylineLength(LINE_PATH_WITH_OVERFLOW)))
      expect(Math.min(...along.map((p) => dist(p[0], p[1], join[0], join[1])))).toBeLessThan(0.03)
      expect(dist(join[0], join[1], tail[0], tail[1])).toBeLessThanOrEqual(QUEUE.approachOffsetM + 1e-9)
      if (n < 12) {
        expect(join[0]).toBeCloseTo(QUEUE_PATH_LINE[0][0], 9)
        expect(join[1]).toBeCloseTo(tail[1] + QUEUE.approachOffsetM, 9)
      }
    }
  })

  it('takes a newcomer into the straight line only from close to the next free place', () => {
    const w = storeWithQueue('line', LINE_SLOTS.slice(0, 4))
    const tail = LINE_SLOTS[4]
    expect(payJoinReached(w, tail[0], tail[1] + QUEUE.joinRadiusM - 0.01)).toBe(true)
    expect(payJoinReached(w, tail[0], tail[1] + QUEUE.joinRadiusM + 0.01)).toBe(false)
    // Behind the rail, level with the place: the nearest a walker's centre can get is too far to join.
    expect(payJoinReached(w, tail[0] - RAIL_OFFSET_M - RAIL_HALF_M - MOVE.bodyRadiusM, tail[1])).toBe(false)
  })

  it('sends a newcomer to the serpentine through the open end of its last lane, however long the queue is', () => {
    const end = QUEUE_PATH_SERPENTINE[QUEUE_PATH_SERPENTINE.length - 1]
    for (const n of [0, 5, 20]) {
      const w = storeWithQueue('serpentine', SERPENTINE_SLOTS.slice(0, n))
      payJoinPoint(w, join)
      expect(join).toEqual(SERPENTINE_MOUTH)
    }
    // Straight out of the last lane, outside the roped area.
    expect(SERPENTINE_MOUTH[0]).toBeCloseTo(end[0], 9)
    expect(SERPENTINE_MOUTH[1]).toBeLessThan(end[1] - 0.4)
    const w = storeWithQueue('serpentine', [])
    expect(payJoinReached(w, SERPENTINE_MOUTH[0], SERPENTINE_MOUTH[1])).toBe(true)
    expect(payJoinReached(w, SERPENTINE_MOUTH[0] - 1, SERPENTINE_MOUTH[1])).toBe(false)
    // Standing at the head of the queue is not having joined it: the way in is the mouth.
    expect(payJoinReached(w, SERPENTINE_SLOTS[0][0], SERPENTINE_SLOTS[0][1])).toBe(false)
  })
})

describe('re-laying the queue', () => {
  function members(w: World): Shopper[] {
    return w.checkout.queue.map((id) => shopperById(w, id)).filter((s): s is Shopper => s !== null)
  }

  it('keeps the front of the line where it stands and sends everyone outside the new ropes round to the way in', () => {
    const w = storeWithQueue('line', LINE_SLOTS.slice(0, 16))
    const all = members(w)
    all.forEach((s, k) => { s.waitFromS = -100 - k })
    setQueueLayout(w, 'serpentine')
    // The two layouts share their first seven places; the eighth stands in the walkway, beyond the south rope.
    expect(w.checkout.queue).toEqual(all.slice(0, 7).map((s) => s.id))
    all.slice(0, 7).forEach((s, k) => {
      expect(s.phase).toBe(PH.payQueue)
      expect(dist(s.x, s.z, SERPENTINE_SLOTS[k][0], SERPENTINE_SLOTS[k][1])).toBeLessThan(1e-9)
    })
    for (const s of all.slice(7)) {
      expect(s.phase).toBe(PH.toCheckout)
      expect(s.rejoining).toBe(true)
    }
    // Nobody who stays has anywhere to go, so nobody walks through a belt.
    for (let step = 0; step < 40; step++) stepQueue(w, w.checkout.queue, SERPENTINE_SLOTS, payPath('serpentine'))
    all.slice(0, 7).forEach((s, k) => expect(dist(s.x, s.z, SERPENTINE_SLOTS[k][0], SERPENTINE_SLOTS[k][1])).toBeLessThan(1e-9))
  })

  it('takes someone sent round back in without a second thought, with the wait they have already served', () => {
    const w = storeWithQueue('line', LINE_SLOTS.slice(0, 16))
    const last = members(w)[15]
    last.waitFromS = -240
    // No patience at all: as a newcomer they would turn away from a queue this long.
    last.patienceU = 0
    setQueueLayout(w, 'serpentine')
    const joinsBefore = w.checkout.joins
    const balkedBefore = w.checkout.balked
    arriveAtCheckout(w, last)
    expect(w.checkout.queue[w.checkout.queue.length - 1]).toBe(last.id)
    expect(last.phase).toBe(PH.payQueue)
    expect(last.rejoining).toBe(false)
    expect(last.waitFromS).toBe(-240)
    expect(w.checkout.joins).toBe(joinsBefore)
    expect(w.checkout.balked).toBe(balkedBefore)
  })

  it('still counts the people sent round as queueing: the queue does not read shorter because it was re-laid', () => {
    const w = storeWithQueue('line', LINE_SLOTS.slice(0, 13))
    expect(payQueueCount(w)).toBe(13)
    setQueueLayout(w, 'serpentine')
    // Seven keep their places, six walk round to the way in. All thirteen are still waiting to pay.
    expect(w.checkout.queue.length).toBe(7)
    expect(payQueueCount(w)).toBe(13)
    expect(storeMetric(w, 'pay')).toBe(13)
    const camD = senseTick(w).find((e) => e.area === 'D')
    expect(camD?.payload.queueLen).toBe(13)
    const last = members(w).length
    expect(last).toBe(7)
    // One of them gets back: one more in line, the same number waiting.
    const back = w.shoppers.find((s) => s.rejoining)
    if (back === undefined) throw new Error('nobody was sent round')
    arriveAtCheckout(w, back)
    expect(w.checkout.queue.length).toBe(8)
    expect(payQueueCount(w)).toBe(13)
  })

  it('does the same when the serpentine is taken down, and nothing when the layout does not change', () => {
    const w = storeWithQueue('serpentine', SERPENTINE_SLOTS.slice(0, 12))
    const all = members(w)
    setQueueLayout(w, 'serpentine')
    expect(w.checkout.queue.length).toBe(12)
    setQueueLayout(w, 'line')
    expect(w.checkout.queue).toEqual(all.slice(0, 7).map((s) => s.id))
    for (const s of all.slice(7)) expect(s.rejoining).toBe(true)
  })

  it('leaves a short queue alone', () => {
    const w = storeWithQueue('line', LINE_SLOTS.slice(0, 5))
    setQueueLayout(w, 'serpentine')
    expect(w.checkout.queue.length).toBe(5)
    expect(w.shoppers.some((s) => s.rejoining)).toBe(false)
  })
})

describe('walking the lanes', () => {
  it('walks someone who has just stepped in at the mouth down the lanes to the end of the queue', () => {
    const w = storeWithQueue('serpentine', [...SERPENTINE_SLOTS.slice(0, 6), SERPENTINE_MOUTH])
    const newcomer = w.shoppers[w.shoppers.length - 1]
    const lanes = QUEUE_PATH_SERPENTINE
    let offLaneM = 0
    const slots = SERPENTINE_SLOTS
    for (let step = 0; step < 400 && dist(newcomer.x, newcomer.z, slots[6][0], slots[6][1]) > 0.02; step++) {
      const fromX = newcomer.x
      const fromZ = newcomer.z
      stepQueue(w, w.checkout.queue, slots, payPath('serpentine'))
      // A brisk step, plus at most the few centimetres it takes to get exactly onto the lane.
      expect(Math.hypot(newcomer.x - fromX, newcomer.z - fromZ)).toBeLessThanOrEqual(QUEUE.reformSpeed * DT_S + 0.08 + 1e-9)
      expect(navFor('serpentine').crossesRope(fromX, fromZ, newcomer.x, newcomer.z)).toBe(false)
      // Once inside (past the open end), how far from the middle of a lane they are.
      if (newcomer.z > lanes[lanes.length - 1][1]) {
        let nearest = Infinity
        for (let i = 1; i < lanes.length; i++) {
          const [ax, az] = lanes[i - 1]
          const [bx, bz] = lanes[i]
          const t = Math.min(1, Math.max(0, ((newcomer.x - ax) * (bx - ax) + (newcomer.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)))
          nearest = Math.min(nearest, Math.hypot(newcomer.x - ax - (bx - ax) * t, newcomer.z - az - (bz - az) * t))
        }
        offLaneM = Math.max(offLaneM, nearest)
      }
      expect(nearestPostM('serpentine', newcomer.x, newcomer.z)).toBeGreaterThanOrEqual(0.25)
    }
    expect(dist(newcomer.x, newcomer.z, slots[6][0], slots[6][1])).toBeLessThanOrEqual(0.02)
    // Lanes are 1.4 m apart with a belt half way: staying within 0.45 m of a lane's middle is staying in the lane.
    expect(offLaneM).toBeLessThan(0.45)
  })

  it('moves the whole queue up one place when the head is called, each no closer than the gap to the one ahead', () => {
    const w = storeWithQueue('serpentine', SERPENTINE_SLOTS.slice(1, 21))
    const slots = SERPENTINE_SLOTS
    const queue = w.checkout.queue.map((id) => shopperById(w, id)).filter((s): s is Shopper => s !== null)
    for (let step = 0; step < 80; step++) {
      stepQueue(w, w.checkout.queue, slots, payPath('serpentine'))
      for (let k = 1; k < queue.length; k++) {
        expect(dist(queue[k].x, queue[k].z, queue[k - 1].x, queue[k - 1].z)).toBeGreaterThanOrEqual(QUEUE.minGapM - 1e-9)
      }
    }
    queue.forEach((s, k) => expect(dist(s.x, s.z, slots[k][0], slots[k][1])).toBeLessThan(0.02))
  })
})

describe('bodies in a queue', () => {
  function members(w: World): Shopper[] {
    return w.checkout.queue.map((id) => shopperById(w, id)).filter((s): s is Shopper => s !== null)
  }

  it('gets someone who joined from beside the person ahead onto their own place, round them and not through', () => {
    // Seen at seed 101 with OmniFlow, 876 s: (9.96, 0.96) beside (10.40, 0.95), both standing, for 25 seconds.
    const w = storeWithQueue('line', [LINE_SLOTS[0], LINE_SLOTS[1], [9.96, 0.96]])
    const [, ahead, joiner] = members(w)
    const startGap = dist(joiner.x, joiner.z, ahead.x, ahead.z)
    for (let step = 0; step < 60; step++) {
      stepQueue(w, w.checkout.queue, LINE_SLOTS, payPath('line'))
      expect(dist(joiner.x, joiner.z, ahead.x, ahead.z)).toBeGreaterThanOrEqual(startGap - 1e-9)
    }
    expect(dist(joiner.x, joiner.z, LINE_SLOTS[2][0], LINE_SLOTS[2][1])).toBeLessThan(0.02)
    expect([ahead.x, ahead.z]).toEqual(LINE_SLOTS[1])
  })

  it('has two people who step into the serpentine together walk the lanes one behind the other, not as one', () => {
    // Seen at seed 104 with OmniFlow, 1260 s: the later of two was a step further in, and they walked 24 m a quarter metre apart.
    const w = storeWithQueue('serpentine', [...SERPENTINE_SLOTS.slice(0, 6), [6.14, -1.67], [6.2, -1.4]])
    const all = members(w)
    const first = all[6]
    const second = all[7]
    let closestAfterStart = Infinity
    for (let step = 0; step < 400; step++) {
      stepQueue(w, w.checkout.queue, SERPENTINE_SLOTS, payPath('serpentine'))
      // The first two seconds are for the one behind to drop back.
      if (step >= 2 / DT_S) closestAfterStart = Math.min(closestAfterStart, dist(first.x, first.z, second.x, second.z))
    }
    expect(closestAfterStart).toBeGreaterThanOrEqual(QUEUE.minGapM - 1e-9)
    // Whoever was further in keeps the place ahead: nobody overtakes inside a roped lane.
    expect(w.checkout.queue.slice(6)).toEqual([second.id, first.id])
    expect(dist(second.x, second.z, SERPENTINE_SLOTS[6][0], SERPENTINE_SLOTS[6][1])).toBeLessThan(0.02)
    expect(dist(first.x, first.z, SERPENTINE_SLOTS[7][0], SERPENTINE_SLOTS[7][1])).toBeLessThan(0.02)
  })

  it('keeps the next in line off the heels of the person just called to a counter', () => {
    const w = storeWithQueue('line', LINE_SLOTS.slice(1, 5))
    // Called a moment ago: one slow step away from the front place, on the way to a counter.
    const called = createShopper(w)
    called.x = LINE_SLOTS[0][0] + 0.1
    called.z = LINE_SLOTS[0][1]
    called.phase = PH.paying
    w.shoppers.push(called)
    indexShoppers(w)
    const next = members(w)[0]
    for (let step = 0; step < 8; step++) {
      stepQueue(w, w.checkout.queue, LINE_SLOTS, payPath('line'), called)
      expect(dist(next.x, next.z, called.x, called.z)).toBeGreaterThanOrEqual(QUEUE.minGapM - 1e-9)
    }
    // Once they have walked on, the line moves up.
    called.x += 2
    for (let step = 0; step < 40; step++) stepQueue(w, w.checkout.queue, LINE_SLOTS, payPath('line'), called)
    expect(dist(next.x, next.z, LINE_SLOTS[0][0], LINE_SLOTS[0][1])).toBeLessThan(0.02)
  })
})

describe('the fitting attendant', () => {
  it('is posted beside the first room, clear of the queue and of the doors, not standing in the line', () => {
    const [px, pz] = FITTING_ATTENDANT_POST
    for (const [x, z] of FIT_SLOTS) expect(dist(px, pz, x, z)).toBeGreaterThanOrEqual(1)
    for (let i = 0; i < FITTING_ROOM_COUNT; i++) {
      const [dx, dz] = fittingRoomDoor(i)
      expect(dist(px, pz, dx, dz)).toBeGreaterThanOrEqual(1)
    }
    expect(navFor('line').insideFixtureClearance(px, pz)).toBe(false)
    // Still at the head of the queue, where the next customer is sent from.
    expect(dist(px, pz, FIT_SLOTS[0][0], FIT_SLOTS[0][1])).toBeLessThan(2)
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
