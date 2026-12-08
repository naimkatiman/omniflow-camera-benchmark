/**
 * The fitting area: eight rooms and one queue.
 *
 * The point of this module is the hidden capacity from the deck. A room
 * that a shopper leaves is not usable again until a member of staff has
 * checked it ('reset'). With nobody posted here, rooms wait for a floor
 * member's next round and the queue grows beside rooms that are empty.
 * With an attendant on post, a room is checked at once and the next
 * shopper is waved straight in. No camera is modelled inside this zone:
 * the engine knows room states because staff set them.
 */
import { FITTING_ROOM_COUNT, fittingRoomCentre, fittingRoomDoor, type Pt } from './layout'
import { navFor } from './nav'
import { decideToBuy } from './journey'
import { floorClearAt } from './crowd'
import { DT_S, FITTING } from './params'
import { FIT_SLOTS, slotAt } from './queues'
import { STREAM, randRange } from './rng'
import {
  FIT_ENTER, FIT_IN_ROOM, FIT_LEAVE, FIT_TO_DOOR, PH, shopperById, type FittingSim, type Shopper, type World,
} from './world'

/**
 * The row of doors: where someone called to a room walks. A step north of the queue's line and just clear of the
 * room fronts, so the walk to a room at the far end goes along the doors and not down the line of people waiting.
 */
const DOOR_ROW_Z = fittingRoomDoor(0)[1] + 0.1
/** A room this close to the front of the queue is stepped to directly, metres along the row. */
const DIRECT_WITHIN_M = 1.1
/** How far along the row the step out of the line ends, metres. */
const STEP_OUT_M = 0.5

/**
 * The first leg of the walk from the queue to a room: straight to the door of a room beside the front place, and
 * otherwise a step out of the line onto the row of doors, toward the room. `onFittingArrive` adds the rest.
 */
function stepOutOfLine(x: number, room: number): Pt {
  const door = fittingRoomDoor(room)
  const along = door[0] - x
  if (Math.abs(along) <= DIRECT_WITHIN_M) return door
  return [x + Math.sign(along) * STEP_OUT_M, DOOR_ROW_Z]
}

export function createFitting(): FittingSim {
  return {
    rooms: Array.from({ length: FITTING_ROOM_COUNT }, () => ({ state: 'free' as const, sinceS: 0, shopperId: 0, claimedBy: null })),
    queue: [],
    noticeS: -1,
    nextRoundS: FITTING.floorRoundEveryS * 0.5,
    waitSumS: 0,
    waitCount: 0,
    recentWaits: [],
    balked: 0,
  }
}

/** True while a fitting-trained member of staff is posted here and has arrived. */
export function attendantOnDuty(w: World): boolean {
  for (const s of w.staff) if (s.task === 'fitting' && s.taskState === 'working' && s.duty !== 'setup') return true
  return false
}

export function freeRoomCount(w: World): number {
  let n = 0
  for (const r of w.fitting.rooms) if (r.state === 'free') n++
  return n
}

/** The vacated room that has waited longest and that nobody is already heading for, or -1. */
export function oldestUnclaimedReset(w: World): number {
  let best = -1
  let since = Infinity
  w.fitting.rooms.forEach((r, i) => {
    if (r.state === 'reset' && r.claimedBy === null && r.sinceS < since) { since = r.sinceS; best = i }
  })
  return best
}

/** A member of staff has checked the room: it can be used again. */
export function markRoomReady(w: World, room: number): void {
  const r = w.fitting.rooms[room]
  if (r.state !== 'reset') return
  r.state = 'free'
  r.sinceS = w.timeS
  r.claimedBy = null
}

/** How long a queue this shopper will still join, from their patience. */
function balkLength(s: Shopper): number {
  return FITTING.balkMin + Math.floor(s.patienceU * (FITTING.balkMax - FITTING.balkMin + 1))
}

/** A shopper has walked up to the fitting queue: join it, or give up on trying on if it is too long. */
export function arriveAtFitting(w: World, s: Shopper): void {
  const f = w.fitting
  if (f.queue.length >= balkLength(s)) {
    f.balked++
    s.tried = false
    decideToBuy(w, s)
    return
  }
  f.queue.push(s.id)
  s.phase = PH.fitQueue
  s.path = []
  s.waitFromS = w.timeS
}

function recordWait(f: FittingSim, waitS: number): void {
  f.waitSumS += waitS
  f.waitCount++
  f.recentWaits = [...f.recentWaits.slice(-(FITTING.recentWaits - 1)), waitS]
}

/** Sends the head of the queue to a free room once they have noticed it (or been waved in). */
export function stepFitting(w: World): void {
  const f = w.fitting
  if (f.queue.length === 0 || freeRoomCount(w) === 0) {
    f.noticeS = -1
    return
  }
  const head = shopperById(w, f.queue[0])
  if (head === null) {
    f.queue.shift()
    return
  }
  // Only the person actually standing at the front can be called.
  const front = slotAt(FIT_SLOTS, 0)
  if (Math.hypot(head.x - front[0], head.z - front[1]) > 1.6) return
  // Not while someone is squeezing past the front of the queue: stepping out then would be stepping into them.
  if (!floorClearAt(w, head, head.x, head.z)) return
  if (f.noticeS < 0) {
    f.noticeS = attendantOnDuty(w)
      ? FITTING.attendantNoticeS
      : randRange(w.rng, STREAM.movement, FITTING.noticeMinS, FITTING.noticeMaxS)
  }
  f.noticeS -= DT_S
  if (f.noticeS > 1e-9) return
  f.noticeS = -1
  let room = -1
  let nearest = Infinity
  f.rooms.forEach((r, i) => {
    const d = Math.abs(fittingRoomDoor(i)[0] - head.x)
    if (r.state === 'free' && d < nearest) { nearest = d; room = i }
  })
  if (room < 0) return
  f.queue.shift()
  const r = f.rooms[room]
  r.state = 'occupied'
  r.sinceS = w.timeS
  r.shopperId = head.id
  recordWait(f, w.timeS - head.waitFromS)
  head.phase = PH.fitting
  head.sub = FIT_TO_DOOR
  head.room = room
  const first = stepOutOfLine(head.x, room)
  head.path = navFor(w.checkout.layout).detour([head.x, head.z], first)
  // Where this leg ends: onFittingArrive tells the step out of the line from the arrival at the door by it.
  head.goalX = first[0]
  head.goalZ = first[1]
}

/**
 * Whoever has been sent from the queue to a room and is still walking to its door, the one nearest the front
 * place; null when nobody is. The new front of the queue keeps off their heels.
 */
export function calledToRoom(w: World): Shopper | null {
  const front = FIT_SLOTS[0]
  let found: Shopper | null = null
  let nearest = Infinity
  for (const r of w.fitting.rooms) {
    const s = shopperById(w, r.shopperId)
    if (s === null || s.phase !== PH.fitting || s.sub !== FIT_TO_DOOR) continue
    const d = Math.hypot(s.x - front[0], s.z - front[1])
    if (d < nearest) { nearest = d; found = s }
  }
  return found
}

/** Handles the end of each walking leg of the fitting phase. */
export function onFittingArrive(w: World, s: Shopper): void {
  const door: Pt = fittingRoomDoor(s.room)
  if (s.sub === FIT_TO_DOOR) {
    if (s.goalX !== door[0] || s.goalZ !== door[1]) {
      // Out of the line and on the row of doors: now along it to the room.
      s.path = [door]
      s.goalX = door[0]
      s.goalZ = door[1]
      return
    }
    s.sub = FIT_ENTER
    s.noclip = true
    s.path = [fittingRoomCentre(s.room)]
  } else if (s.sub === FIT_ENTER) {
    s.sub = FIT_IN_ROOM
    s.timerS = s.fitS
    s.face = 0
  } else if (s.sub === FIT_LEAVE) {
    const r = w.fitting.rooms[s.room]
    r.state = 'reset'
    r.sinceS = w.timeS
    r.shopperId = 0
    r.claimedBy = null
    s.noclip = false
    s.room = -1
    s.tried = true
    s.x = door[0]
    s.z = door[1]
    decideToBuy(w, s)
  }
}

/** Time in the room is up: walk back out through the door. */
export function leaveRoom(s: Shopper): void {
  s.sub = FIT_LEAVE
  s.path = [fittingRoomDoor(s.room)]
}

/** Average wait of everyone who has been given a room so far, seconds. */
export function averageFitWait(f: FittingSim): number {
  return f.waitCount > 0 ? f.waitSumS / f.waitCount : 0
}
