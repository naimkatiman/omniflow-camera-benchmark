/**
 * One fixed step of the simulated store. The order matters and is part of
 * the model: people arrive, staff act, facilities call the next person,
 * everyone moves, then the store is measured.
 */
import { drawNextArrival } from './arrivals'
import { arriveAtCheckout, beginService, finishPaying, stepCheckout } from './checkout'
import { arriveAtFitting, leaveRoom, onFittingArrive, stepFitting } from './fitting'
import { aimAtExit, aimAtJoinPoint, beginDwell, beginStop, createShopper, endDwell } from './journey'
import { ZONES, type Pt } from './layout'
import { rebuildCrowd, turnToward, walk } from './movement'
import { DT_S, MOVE, QUEUE, SIGN } from './params'
import { FIT_SLOTS, fitJoinPoint, payJoinPoint, paySlots, slotAt, stepQueue } from './queues'
import { stepStaff } from './staff'
import { measureWalkway, notePass } from './walkway'
import {
  FIT_IN_ROOM, PAY_SERVE, PH, SUB_DWELL, ZONE_B, indexShoppers, type Shopper, type World,
} from './world'
import { measureZones } from './zones'

const join: Pt = [0, 0]
const SPEED_AVG_GAIN = DT_S / MOVE.stationaryTauS

function admitArrivals(w: World): void {
  while (w.nextArrivalS <= w.timeS) {
    const s = createShopper(w)
    w.shoppers.push(s)
    w.tally.entered++
    beginStop(w, s)
    drawNextArrival(w)
  }
}

/** Walks a shopper toward the place to join a queue. Returns true once they are close enough to join. */
function approachQueue(s: Shopper, self: number, slot: Pt): boolean {
  aimAtJoinPoint(s, join)
  const arrived = walk(s, self)
  return arrived || Math.hypot(s.x - slot[0], s.z - slot[1]) <= QUEUE.joinRadiusM
}

function stepShopper(w: World, s: Shopper, self: number): void {
  switch (s.phase) {
    case PH.entering:
      if (walk(s, self)) beginDwell(s)
      break
    case PH.browsing:
      if (s.sub === SUB_DWELL) {
        turnToward(s, s.face)
        s.timerS -= DT_S
        if (s.timerS <= 0) endDwell(w, s)
      } else if (walk(s, self)) beginDwell(s)
      break
    case PH.toFitting:
      fitJoinPoint(w, join)
      if (approachQueue(s, self, slotAt(FIT_SLOTS, w.fitting.queue.length))) arriveAtFitting(w, s)
      break
    case PH.fitting:
      if (s.sub === FIT_IN_ROOM) {
        turnToward(s, s.face)
        s.timerS -= DT_S
        if (s.timerS <= 0) leaveRoom(s)
      } else if (walk(s, self)) onFittingArrive(w, s)
      break
    case PH.toCheckout:
      payJoinPoint(w, join)
      if (approachQueue(s, self, slotAt(paySlots(w.checkout.layout), w.checkout.queue.length))) arriveAtCheckout(w, s)
      break
    case PH.paying:
      if (s.sub === PAY_SERVE) {
        turnToward(s, s.face)
        s.timerS -= DT_S
        if (s.timerS <= 0) finishPaying(w, s)
      } else if (walk(s, self)) beginService(s)
      break
    case PH.exiting:
      aimAtExit(w, s)
      if (walk(s, self)) s.gone = true
      break
    default:
      // fitQueue and payQueue members are moved by the queue shuffle.
      break
  }
}

/** Zone B head count at which the sign stops sending people there. */
export const SIGN_OFF_AT_B = Math.floor(ZONES.B.capacity * SIGN.offAtShareB)

/**
 * The customer sign switches itself off once zone B is nearly full or the
 * promotion stock there is nearly gone. It reads the zone B count on the
 * store's own network, so this works with the uplink away.
 */
function stepSign(w: World): void {
  const sign = w.sign
  if (!sign.active) return
  if (w.zones.counts[ZONE_B] >= SIGN_OFF_AT_B || sign.stockB <= SIGN.minStock) sign.active = false
}

function removeGone(w: World): void {
  const list = w.shoppers
  let kept = 0
  for (let i = 0; i < list.length; i++) {
    const s = list[i]
    if (s.gone) {
      w.tally.left++
      if (s.zn >= 0) w.zones.departures[s.zn]++
      continue
    }
    list[kept++] = s
  }
  list.length = kept
}

/**
 * Advances the store itself by exactly one fixed step of DT_S seconds:
 * people, staff, queues and the measurements taken of them. The console on
 * top of it (sensing, uplink, forecasts, incidents) is stepped by
 * control.ts, and a what-if roll-out runs this function alone.
 */
export function stepStore(w: World): void {
  admitArrivals(w)
  indexShoppers(w)
  rebuildCrowd(w)
  const n = w.shoppers.length
  stepStaff(w, n)
  stepFitting(w)
  stepCheckout(w)
  for (let i = 0; i < n; i++) stepShopper(w, w.shoppers[i], i)
  stepQueue(w, w.fitting.queue, FIT_SLOTS)
  stepQueue(w, w.checkout.queue, paySlots(w.checkout.layout))

  w.tick++
  w.timeS = w.tick * DT_S

  for (let i = 0; i < n; i++) {
    const s = w.shoppers[i]
    s.speedAvg += (Math.hypot(s.vx, s.vz) - s.speedAvg) * SPEED_AVG_GAIN
    if (s.phase !== PH.payQueue) notePass(w, s.prevX, s.x, s.z)
    s.prevX = s.x
  }
  removeGone(w)
  measureZones(w)
  measureWalkway(w)
  stepSign(w)
}
