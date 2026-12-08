/**
 * One fixed step of the simulated store. The order matters and is part of
 * the model: people arrive, staff act, facilities call the next person,
 * everyone moves, then the store is measured.
 */
import { drawNextArrival } from './arrivals'
import { arriveAtCheckout, beginService, calledToCounter, finishPaying, stepCheckout } from './checkout'
import { arriveAtFitting, calledToRoom, leaveRoom, onFittingArrive, stepFitting } from './fitting'
import { aimAtExit, aimAtJoinPoint, beginDwell, beginStop, createShopper, endDwell, walkRound } from './journey'
import { ENTRANCE, STORE_CAPACITY, type Pt } from './layout'
import { rebuildCrowd } from './crowd'
import { turnToward, walk } from './movement'
import { DT_S, ENTRY, MOVE, QUEUE, SIGN } from './params'
import { FIT_SLOTS, fitJoinPoint, payJoinPoint, payJoinReached, payPath, paySlots, slotAt, stepQueue } from './queues'
import { doorHosted, stepStaff } from './staff'
import { measureWalkway, notePass } from './walkway'
import {
  FIT_IN_ROOM, PAY_SERVE, PH, SUB_DWELL, ZONE_B, indexShoppers, type Shopper, type World,
} from './world'
import { SIGN_OFF_AT_B, SIGN_ON_AGAIN_AT_B, measureZones } from './zones'

const join: Pt = [0, 0]
const SPEED_AVG_GAIN = DT_S / MOVE.stationaryTauS

/** Sideways steps tried when the place a newcomer would appear in is taken, metres. */
const DOOR_SHIFT_M = 0.12
const DOOR_SHIFTS = 48

/** Two bodies never share a place: the least room a newcomer is ever given, metres. */
const DOOR_BODY_M = MOVE.keepApartM + 0.02

function standsClear(w: World, self: Shopper, x: number, z: number, gap: number): boolean {
  for (const o of w.shoppers) if (o !== self && Math.hypot(o.x - x, o.z - z) < gap) return false
  for (const o of w.staff) if (Math.hypot(o.x - x, o.z - z) < DOOR_BODY_M) return false
  return true
}

/** Moves a newcomer to the nearest place along the opening with `gap` to everyone else. False when there is none. */
function stepIn(w: World, s: Shopper, gap: number): boolean {
  if (standsClear(w, s, s.x, s.z, gap)) return true
  for (let n = 1; n <= DOOR_SHIFTS; n++) {
    const x = s.x + Math.ceil(n / 2) * DOOR_SHIFT_M * (n % 2 === 1 ? 1 : -1)
    if (x < ENTRANCE.x0 + MOVE.bodyRadiusM || x > ENTRANCE.x1 - MOVE.bodyRadiusM || !standsClear(w, s, x, s.z, gap)) continue
    s.x = x
    s.prevX = x
    return true
  }
  return false
}

/**
 * People come through the door a pace apart (ENTRY.spacingM), not shoulder
 * to shoulder: a newcomer whose place is taken steps in beside it, at the
 * nearest place along the opening that leaves a pace to everyone already
 * there. Only when the whole opening is that busy do they come in closer,
 * and never in a place someone else is standing in.
 */
export function placeInDoorway(w: World, s: Shopper): void {
  if (!stepIn(w, s, ENTRY.spacingM)) stepIn(w, s, DOOR_BODY_M)
}

function comeIn(w: World, s: Shopper): void {
  w.shoppers.push(s)
  w.tally.entered++
  beginStop(w, s)
}

/**
 * Arrivals. Normally everyone walks straight in. While a member of staff
 * holds the door (prepare_peak) and the store is at its limit, newcomers
 * wait outside in the order they arrived and come in one for each person
 * who leaves (ENTRY in params.ts). Whoever is outside when the host goes
 * comes in next, a pace apart, ahead of anyone arriving after them.
 */
function admitArrivals(w: World): void {
  const held = doorHosted(w)
  const limit = STORE_CAPACITY * ENTRY.holdAtShare
  while (w.nextArrivalS <= w.timeS) {
    // Drawn on arrival whether or not they get in at once, so the random streams do not depend on the door.
    const s = createShopper(w)
    if (w.outside.length > 0 || (held && w.shoppers.length >= limit)) w.outside.push(s)
    else {
      placeInDoorway(w, s)
      comeIn(w, s)
    }
    drawNextArrival(w)
  }
  while (w.outside.length > 0 && (!held || w.shoppers.length < limit)) {
    const s = w.outside[0]
    if (!stepIn(w, s, ENTRY.spacingM)) break
    w.outside.shift()
    comeIn(w, s)
  }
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
    case PH.toFitting: {
      fitJoinPoint(w, join)
      aimAtJoinPoint(w, s, join)
      const slot = slotAt(FIT_SLOTS, w.fitting.queue.length)
      if (walk(s, self) || Math.hypot(s.x - slot[0], s.z - slot[1]) <= QUEUE.joinRadiusM) arriveAtFitting(w, s)
      break
    }
    case PH.fitting:
      if (s.sub === FIT_IN_ROOM) {
        turnToward(s, s.face)
        s.timerS -= DT_S
        if (s.timerS <= 0) leaveRoom(s)
      } else if (walk(s, self)) onFittingArrive(w, s)
      break
    case PH.toCheckout:
      if (s.rejoining && s.timerS > 0) {
        // Sent round by a re-lay: waits where they stood for the people ahead of them to set off.
        s.timerS -= DT_S
        s.vx = 0
        s.vz = 0
        if (s.timerS > 0) break
        payJoinPoint(w, join)
        walkRound(w, s, join)
      }
      payJoinPoint(w, join)
      aimAtJoinPoint(w, s, join)
      // Walking there is not joining: only the place itself counts, so nobody joins through the rope.
      // People sent round keep one pace, so the file does not close up on its slowest walker.
      walk(s, self, s.rejoining ? QUEUE.reformSpeed : Infinity)
      if (payJoinReached(w, s.x, s.z)) arriveAtCheckout(w, s)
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

/**
 * The customer sign looks after itself once a member of staff has switched
 * it on: it stops pointing people to zone B when B is nearly full, starts
 * again when B has room, and goes off for good when the promotion stock
 * there is nearly gone. It reads the zone B count on the store's own
 * network, so this works with the uplink away.
 */
function stepSign(w: World): void {
  const sign = w.sign
  if (!sign.armed) return
  if (sign.stockB <= SIGN.minStock) {
    sign.armed = false
    sign.active = false
  } else if (sign.active) {
    if (w.zones.counts[ZONE_B] >= SIGN_OFF_AT_B) sign.active = false
  } else if (w.zones.counts[ZONE_B] <= SIGN_ON_AGAIN_AT_B) sign.active = true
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
  // The queues shuffle before anyone walks, so someone who joins on this step is not moved twice in it.
  stepQueue(w, w.fitting.queue, FIT_SLOTS, null, calledToRoom(w))
  const layout = w.checkout.layout
  stepQueue(w, w.checkout.queue, paySlots(layout), payPath(layout), calledToCounter(w))
  // Again, for the shoppers: staff have moved, people have been called out of the queues, the ropes may have changed.
  rebuildCrowd(w)
  for (let i = 0; i < n; i++) stepShopper(w, w.shoppers[i], i)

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
