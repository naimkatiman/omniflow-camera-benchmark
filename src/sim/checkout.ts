/**
 * Checkout: three counters fed by one pooled queue.
 *
 * The queue stands on the straight line from layout.ts, which leaves zone D
 * and crosses the main walkway once it is longer than eight people. It can
 * be re-laid as a serpentine that stays inside zone D, and a third counter
 * can be opened by a cashier-trained member of staff.
 */
import { COUNTERS, type Pt } from './layout'
import { navFor } from './nav'
import { beginExit } from './journey'
import { floorClearAt } from './crowd'
import { CHECKOUT, DT_S, QUEUE } from './params'
import { paySlots, slotAt } from './queues'
import type { QueueLayout } from './types'
import {
  FIT_ENTER, PAY_SERVE, PAY_TO_COUNTER, PH, SUB_WALK, shopperById, staffById, type CheckoutSim, type Shopper,
  type World,
} from './world'

const clear: Pt = [0, 0]

/** Customers face the counter, which is to the east. */
const FACE_COUNTER = Math.PI / 2

export function createCheckout(): CheckoutSim {
  return {
    counters: COUNTERS.map(() => ({ state: 'closed' as const, staffId: null, shopperId: 0 })),
    queue: [],
    layout: 'line',
    waits: [],
    recentWaits: [],
    maxQueue: 0,
    joins: 0,
    balked: 0,
  }
}

/** Chance that a shopper with this patience walks away on seeing a queue of this length. */
export function balkChance(queueLength: number): number {
  if (queueLength < CHECKOUT.balkFrom) return 0
  return Math.min(CHECKOUT.balkCap, (queueLength - CHECKOUT.balkFrom + 1) * CHECKOUT.balkSlope)
}

/**
 * A shopper has walked up to the end of the line: join it, or leave without
 * buying if it is too long. Someone sent round by a re-lay was in the queue
 * already: they take a place again without a second thought, and their wait
 * goes on counting from when they first joined.
 */
export function arriveAtCheckout(w: World, s: Shopper): void {
  const c = w.checkout
  if (!s.rejoining && s.patienceU < balkChance(c.queue.length)) {
    c.balked++
    beginExit(w, s)
    return
  }
  c.queue.push(s.id)
  if (c.queue.length > c.maxQueue) c.maxQueue = c.queue.length
  s.phase = PH.payQueue
  s.path = []
  if (s.rejoining) {
    s.rejoining = false
    return
  }
  c.joins++
  s.waitFromS = w.timeS
}

/** True when the counter can take the next customer: open, cashier in place, nobody at it. */
function counterReady(w: World, index: number): boolean {
  const c = w.checkout.counters[index]
  if (c.state !== 'open' || c.shopperId !== 0) return false
  const cashier = staffById(w, c.staffId)
  return cashier !== null && cashier.duty === 'post'
}

/** Calls the head of the queue to every counter that is ready. */
export function stepCheckout(w: World): void {
  const c = w.checkout
  for (let i = 0; i < c.counters.length && c.queue.length > 0; i++) {
    if (!counterReady(w, i)) continue
    const head = shopperById(w, c.queue[0])
    // Someone is squeezing past the front of the line this moment: the call waits until they are by.
    if (head !== null && !floorClearAt(w, head, head.x, head.z)) break
    c.queue.shift()
    if (head === null) continue
    const waitS = w.timeS - head.waitFromS
    c.waits.push(waitS)
    c.recentWaits = [...c.recentWaits.slice(-(CHECKOUT.recentWaits - 1)), waitS]
    c.counters[i].shopperId = head.id
    head.phase = PH.paying
    head.sub = PAY_TO_COUNTER
    head.counter = i
    head.path = navFor(c.layout).detour([head.x, head.z], COUNTERS[i].serve)
  }
}

/**
 * Whoever has been called out of the line and is still walking to a counter, the one nearest the front place;
 * null when nobody is. The new front of the line keeps off their heels.
 */
export function calledToCounter(w: World): Shopper | null {
  const front = paySlots(w.checkout.layout)[0]
  let found: Shopper | null = null
  let nearest = Infinity
  for (const c of w.checkout.counters) {
    const s = shopperById(w, c.shopperId)
    if (s === null || s.phase !== PH.paying || s.sub !== PAY_TO_COUNTER) continue
    const d = Math.hypot(s.x - front[0], s.z - front[1])
    if (d < nearest) { nearest = d; found = s }
  }
  return found
}

/** The customer has reached the counter: service starts. */
export function beginService(s: Shopper): void {
  s.sub = PAY_SERVE
  s.timerS = s.payS
  s.face = FACE_COUNTER
}

/** Payment done: the counter is free and the shopper heads for the exit. */
export function finishPaying(w: World, s: Shopper): void {
  const c = w.checkout
  if (s.counter >= 0 && c.counters[s.counter].shopperId === s.id) c.counters[s.counter].shopperId = 0
  s.counter = -1
  w.tally.served++
  beginExit(w, s)
}

/**
 * Re-lays the queue. The front of it stands where it stood: both layouts
 * share their first places. From the first person who cannot step to their
 * new place without crossing a rope, everyone behind is outside the new
 * ropes. They are sent round to where the new layout is joined and take
 * places again as they get there, so nobody walks through a belt or through
 * the people already standing in the lanes.
 */
export function setQueueLayout(w: World, layout: QueueLayout): void {
  const c = w.checkout
  if (c.layout === layout) return
  c.layout = layout
  const nav = navFor(layout)
  const slots = paySlots(layout)
  let kept = c.queue.length
  for (let k = 0; k < c.queue.length; k++) {
    const s = shopperById(w, c.queue[k])
    if (s === null) continue
    const slot = slotAt(slots, k)
    if (nav.crossesRope(s.x, s.z, slot[0], slot[1])) {
      kept = k
      break
    }
  }
  for (let k = kept; k < c.queue.length; k++) {
    const s = shopperById(w, c.queue[k])
    if (s === null) continue
    s.phase = PH.toCheckout
    s.sub = SUB_WALK
    s.rejoining = true
    // One after another, front first: they go round as a line, not as a bunch (see stepShopper).
    s.timerS = (k - kept) * QUEUE.relayStaggerS + DT_S
    s.vx = 0
    s.vz = 0
    // No route yet: the walk to the join point is planned on their first step.
    s.path = []
  }
  c.queue.length = kept
  // A belt goes up where somebody is standing or passing: they step clear of it, a body radius at most.
  for (const s of w.shoppers) {
    if (s.noclip || (s.phase === PH.fitting && s.sub >= FIT_ENTER)) continue
    nav.resolveFixtures(s.x, s.z, clear)
    s.x = clear[0]
    s.z = clear[1]
  }
  for (const s of w.staff) {
    nav.resolveFixtures(s.x, s.z, clear)
    s.x = clear[0]
    s.z = clear[1]
  }
}

/**
 * How many people are queueing to pay: those standing in the line, and those a re-lay has sent round to the way
 * in, who are still waiting and have not left. This is the queue length that is sensed, shown and forecast, so the
 * queue does not read shorter for half a minute just because it was re-laid.
 */
export function payQueueCount(w: World): number {
  let n = w.checkout.queue.length
  for (const s of w.shoppers) if (s.rejoining) n++
  return n
}

export function openCounterCount(w: World): number {
  let n = 0
  for (const c of w.checkout.counters) if (c.state === 'open') n++
  return n
}

export function averagePayWait(c: CheckoutSim): number {
  if (c.waits.length === 0) return 0
  let sum = 0
  for (const v of c.waits) sum += v
  return sum / c.waits.length
}

/** 90th percentile of completed queue waits (nearest rank), seconds. */
export function p90PayWait(c: CheckoutSim): number {
  if (c.waits.length === 0) return 0
  const sorted = [...c.waits].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.9) - 1)]
}
