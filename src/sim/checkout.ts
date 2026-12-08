/**
 * Checkout: three counters fed by one pooled queue.
 *
 * The queue stands on the straight line from layout.ts, which leaves zone D
 * and crosses the main walkway once it is longer than eight people. It can
 * be re-laid as a serpentine that stays inside zone D, and a third counter
 * can be opened by a cashier-trained member of staff.
 */
import { COUNTERS } from './layout'
import { detour } from './nav'
import { beginExit } from './journey'
import { CHECKOUT } from './params'
import type { QueueLayout } from './types'
import {
  PAY_SERVE, PAY_TO_COUNTER, PH, shopperById, staffById, type CheckoutSim, type Shopper, type World,
} from './world'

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
    joinTimes: [],
    doneTimes: [],
    balked: 0,
  }
}

/** Chance that a shopper with this patience walks away on seeing a queue of this length. */
export function balkChance(queueLength: number): number {
  if (queueLength < CHECKOUT.balkFrom) return 0
  return Math.min(CHECKOUT.balkCap, (queueLength - CHECKOUT.balkFrom + 1) * CHECKOUT.balkSlope)
}

/** A shopper has walked up to the end of the line: join it, or leave without buying if it is too long. */
export function arriveAtCheckout(w: World, s: Shopper): void {
  const c = w.checkout
  if (s.patienceU < balkChance(c.queue.length)) {
    c.balked++
    beginExit(w, s)
    return
  }
  c.queue.push(s.id)
  c.joinTimes.push(w.timeS)
  if (c.queue.length > c.maxQueue) c.maxQueue = c.queue.length
  s.phase = PH.payQueue
  s.path = []
  s.waitFromS = w.timeS
}

/** True when the counter can take the next customer: open, cashier in place, nobody at it. */
function counterReady(w: World, index: number): boolean {
  const c = w.checkout.counters[index]
  if (c.state !== 'open' || c.shopperId !== 0) return false
  const cashier = staffById(w, c.staffId)
  return cashier !== null && cashier.duty === 'post'
}

function prune(times: number[], beforeS: number): void {
  let drop = 0
  while (drop < times.length && times[drop] < beforeS) drop++
  if (drop > 0) times.splice(0, drop)
}

/** Calls the head of the queue to every counter that is ready. */
export function stepCheckout(w: World): void {
  const c = w.checkout
  for (let i = 0; i < c.counters.length && c.queue.length > 0; i++) {
    if (!counterReady(w, i)) continue
    const head = shopperById(w, c.queue[0])
    c.queue.shift()
    if (head === null) continue
    const waitS = w.timeS - head.waitFromS
    c.waits.push(waitS)
    c.recentWaits = [...c.recentWaits.slice(-(CHECKOUT.recentWaits - 1)), waitS]
    c.counters[i].shopperId = head.id
    head.phase = PH.paying
    head.sub = PAY_TO_COUNTER
    head.counter = i
    head.path = detour([head.x, head.z], COUNTERS[i].serve)
  }
  prune(c.joinTimes, w.timeS - CHECKOUT.rateWindowS)
  prune(c.doneTimes, w.timeS - CHECKOUT.rateWindowS)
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
  c.doneTimes.push(w.timeS)
  w.tally.served++
  beginExit(w, s)
}

/** Re-lays the queue. Members keep their order and walk to their new places. */
export function setQueueLayout(w: World, layout: QueueLayout): void {
  w.checkout.layout = layout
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
