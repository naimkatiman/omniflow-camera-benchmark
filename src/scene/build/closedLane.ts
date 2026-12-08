/**
 * What a shut checkout counter has that an open one has not: a belt barrier across the side the shopper would stand
 * on, and a dust cover over the till. One geometry, with its origin on the floor at the counter's centre, drawn once
 * per closed counter by StoreModel and put away when the counter opens. No word on it: the screen by the queue and
 * the lane lamp say which counters serve.
 */
import type { BufferGeometry } from 'three'
import { COUNTER_SIZE } from '../../sim/layout'
import { COUNTER } from '../dims'
import { tone } from '../materials'
import { GeoBatch } from './GeoBatch'

/** Sized like the queue stanchions a step down, so the barrier belongs to them and is not mistaken for the line. */
const POST = { height: 0.9, pole: 0.024, base: 0.14, baseHeight: 0.03, ball: 0.04 }
const BELT = { y: 0.8, height: 0.05, width: 0.03 }
/** How far the barrier stands off the counter front, past the bag ledge. */
const STAND_OFF = 0.3

let built: BufferGeometry | null = null

export function closedLaneGeometry(): BufferGeometry {
  if (built) return built
  const b = new GeoBatch()
  const { w, d } = COUNTER_SIZE
  const x = -w / 2 - STAND_OFF
  const half = d / 2 - 0.04
  for (const side of [-1, 1]) {
    const z = side * half
    b.cyl(POST.base - 0.015, POST.base, POST.baseHeight, x, POST.baseHeight / 2, z, tone.ink, undefined, 20)
    b.cyl(POST.pole, POST.pole, POST.height - POST.baseHeight, x, (POST.height + POST.baseHeight) / 2, z, tone.ink, undefined, 10)
    b.ball(POST.ball, x, POST.height, z, tone.ink)
  }
  b.box(BELT.width, BELT.height, half * 2, x, BELT.y, 0, tone.ink)
  // The cover: a soft stone hood over the till and its screen, on the cashier's side of the top.
  b.rbox(0.36, 0.46, 0.46, 0.05, w / 2 - 0.2, COUNTER.topY + 0.23, -0.12, tone.stone, undefined, 3)
  built = b.build()
  return built
}
