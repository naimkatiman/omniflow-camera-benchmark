import { describe, expect, it } from 'vitest'
import { stepStore } from './engine'
import { createShopper } from './journey'
import { FITTING_ROOM_COUNT, QUEUE_SPACING_M, fittingRoomDoor } from './layout'
import { DT_S, MOVE } from './params'
import { FIT_SLOTS } from './queues'
import { quietWorld } from './testKit'
import { FIT_ENTER, FIT_TO_DOOR, PH, indexShoppers, type Shopper, type World } from './world'

/** A store with nobody in it but a fitting queue standing on its places, and one free room. */
function storeWithFittingQueue(length: number, freeRoom: number): World {
  const w = quietWorld()
  w.shoppers.length = 0
  w.nextArrivalS = Infinity
  w.spotUser.fill(0)
  // Staff stay at their posts; the floor round is put off so nobody walks the door row during the test.
  w.fitting.nextRoundS = Infinity
  w.fitting.rooms.forEach((r, i) => { r.state = i === freeRoom ? 'free' : 'occupied' })
  for (let k = 0; k < length; k++) {
    const s = createShopper(w)
    s.x = FIT_SLOTS[k][0]
    s.z = FIT_SLOTS[k][1]
    s.phase = PH.fitQueue
    w.shoppers.push(s)
    w.fitting.queue.push(s.id)
  }
  indexShoppers(w)
  return w
}

/** Runs until someone called from the queue has stepped through a room door. Returns how close they came to anyone still in line. */
function closestPassOfTheCalled(w: World): { closestM: number; called: Shopper | null; steps: number } {
  let closestM = Infinity
  let called: Shopper | null = null
  let steps = 0
  for (; steps < 60 / DT_S; steps++) {
    stepStore(w)
    called = called ?? w.shoppers.find((s) => s.phase === PH.fitting) ?? null
    if (called === null) continue
    if (called.sub >= FIT_ENTER) break
    if (called.sub !== FIT_TO_DOOR) continue
    closestM = Math.min(closestM, nearestInLineM(w, called))
  }
  return { closestM, called, steps }
}

/**
 * How near someone walking to a room is to the people still in line. Whoever is now first in line is left out:
 * they stood right behind the one called and step up into the place just vacated.
 */
function nearestInLineM(w: World, called: Shopper): number {
  let nearest = Infinity
  for (const o of w.shoppers) {
    if (o.phase !== PH.fitQueue || o.id === w.fitting.queue[0]) continue
    nearest = Math.min(nearest, Math.hypot(o.x - called.x, o.z - called.z))
  }
  return nearest
}

describe('called from the fitting queue to a room', () => {
  it('walks along the doors to a room at the far end, not down the line shoulder to shoulder', () => {
    // Seen at seed 7 with OmniFlow, 901 s (still S04): called from the head to room 8, the customer walked the
    // length of the queue 0.49 to 0.6 m beside it and was drawn in the same footprint as the second in line.
    const w = storeWithFittingQueue(7, FITTING_ROOM_COUNT - 1)
    const { closestM, called } = closestPassOfTheCalled(w)
    if (called === null) throw new Error('nobody was called')
    expect(called.room).toBe(FITTING_ROOM_COUNT - 1)
    expect(called.sub).toBeGreaterThanOrEqual(FIT_ENTER)
    // The people in line stand a pitch apart; passing them at less than that is brushing past.
    expect(closestM).toBeGreaterThanOrEqual(QUEUE_SPACING_M)
  })

  it('still steps straight to a room right beside the head of the queue', () => {
    const w = storeWithFittingQueue(4, 0)
    const { called, steps } = closestPassOfTheCalled(w)
    if (called === null) throw new Error('nobody was called')
    expect(called.room).toBe(0)
    const door = fittingRoomDoor(0)
    const walkM = Math.hypot(door[0] - FIT_SLOTS[0][0], door[1] - FIT_SLOTS[0][1])
    // Noticing the room takes up to 11 s without an attendant; the walk itself is a few steps.
    expect(steps * DT_S).toBeLessThan(11 + walkM / (MOVE.minSpeedShare * 1.2) + 2)
  })

  it('gets everyone in a queue of nine into rooms without anyone pushing through the line', () => {
    // Every room free: the head is called again and again, each to the nearest free room, further along each time.
    const w = storeWithFittingQueue(9, 0)
    w.fitting.rooms.forEach((r) => { r.state = 'free' })
    let closestM = Infinity
    const inRooms = new Set<number>()
    // Eight people each take up to 11 s to notice a room, then walk at most the length of the row.
    for (let step = 0; step < 110 / DT_S; step++) {
      stepStore(w)
      for (const s of w.shoppers) {
        if (s.phase !== PH.fitting) continue
        if (s.sub >= FIT_ENTER) inRooms.add(s.id)
        else closestM = Math.min(closestM, nearestInLineM(w, s))
      }
    }
    expect(inRooms.size).toBe(FITTING_ROOM_COUNT)
    expect(closestM).toBeGreaterThanOrEqual(QUEUE_SPACING_M)
  })
})
