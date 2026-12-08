/**
 * The shared staff pool: six people, role ids S1 to S6, never named.
 *
 * Head count never changes during a run. What changes is where people are:
 * a task is assigned to a named role id, accepted, walked to, and worked,
 * and the person returns to the floor when demand falls. At least
 * MIN_FLOOR_COVERAGE people always keep the floor task.
 */
import {
  COUNTERS, FITTING_ATTENDANT_POST, MIN_FLOOR_COVERAGE, NAV_NODES, STAFF_BREAK_POINT, STAFF_COUNT, STAFF_POSTS,
  fittingRoomDoor, type Pt,
} from './layout'
import { setQueueLayout } from './checkout'
import { attendantOnDuty, markRoomReady, oldestUnclaimedReset } from './fitting'
import { turnToward, walk } from './movement'
import { route } from './nav'
import { CHECKOUT, DT_S, FITTING, STAFF } from './params'
import { STREAM, randRange } from './rng'
import type { StaffTask } from './types'
import { staffById, type StaffMember, type World } from './world'

export type AssignResult = { ok: true } | { ok: false; reason: string }

/** Skills from the deck: counter 3 needs a cashier-trained person. Four are, two are fitting-trained (synthetic split). */
const ROSTER: { cashier: boolean; fitting: boolean; task: StaffTask }[] = [
  { cashier: true, fitting: false, task: 'floor' },
  { cashier: false, fitting: true, task: 'floor' },
  { cashier: false, fitting: true, task: 'floor' },
  { cashier: true, fitting: false, task: 'floor' },
  { cashier: true, fitting: false, task: 'counter1' },
  { cashier: true, fitting: false, task: 'counter2' },
]

/** Cashiers face the customer side (west); the attendant faces along the queue (east). */
const FACE_WEST = -Math.PI / 2
const FACE_EAST = Math.PI / 2
const FACE_SOUTH = 0
/** Where the marshal stands to re-lay the stanchions: the corner of zone D by the queue tail. */
const MARSHAL_POINT: Pt = [NAV_NODES.dQueueTail[0] - 2, NAV_NODES.dQueueTail[1] + 0.2]
/** Two people sharing a floor post stand this far apart. */
const SHARED_POST_OFFSET: Pt = [0.9, 0.5]

function counterIndexOf(task: StaffTask): number {
  return task === 'counter1' ? 0 : task === 'counter2' ? 1 : task === 'counter3' ? 2 : -1
}

export function createStaff(): StaffMember[] {
  if (ROSTER.length !== STAFF_COUNT) throw new Error('staff roster does not match STAFF_COUNT')
  return ROSTER.map((r, i) => {
    const counter = counterIndexOf(r.task)
    const at: Pt = counter >= 0 ? COUNTERS[counter].cashier : STAFF_POSTS[i % STAFF_POSTS.length]
    const face = counter >= 0 ? FACE_WEST : FACE_SOUTH
    return {
      id: `S${i + 1}`,
      x: at[0], z: at[1], vx: 0, vz: 0, heading: face, path: [], freeSpeed: STAFF.speed, stuckS: 0, slipS: 0, noclip: false,
      cashier: r.cashier, fitting: r.fitting, task: r.task, taskState: 'working', incidentId: null,
      duty: 'post', timerS: 0, post: counter >= 0 ? -1 : i, room: -1, face,
    }
  })
}

export function floorCount(w: World): number {
  let n = 0
  for (const s of w.staff) if (s.task === 'floor') n++
  return n
}

/** Why this person cannot take this task, as a short machine reason, or null when they can. */
export function assignBlocker(w: World, s: StaffMember, task: StaffTask): string | null {
  if (s.task === task) return 'already_on_task'
  const counter = counterIndexOf(task)
  if (counter >= 0) {
    if (!s.cashier) return 'no_cashier_available'
    const holder = w.checkout.counters[counter].staffId
    if (holder !== null && holder !== s.id) return 'counter_staffed'
  }
  if (task === 'fitting') {
    if (!s.fitting) return 'not_fitting_trained'
    if (w.staff.some((o) => o !== s && o.task === 'fitting')) return 'attendant_present'
  }
  if (s.task === 'floor' && task !== 'floor' && floorCount(w) - 1 < MIN_FLOOR_COVERAGE) return 'min_coverage'
  return null
}

/**
 * The floor member best placed to take a task: eligible, and nearest to
 * where the task is done. Null when nobody can take it.
 */
export function nearestFreeStaff(w: World, task: StaffTask): StaffMember | null {
  const at = stationOf(w, null, task)
  let best: StaffMember | null = null
  let bestD = Infinity
  for (const s of w.staff) {
    if (s.task !== 'floor' || s.taskState !== 'working' || assignBlocker(w, s, task) !== null) continue
    const d = Math.hypot(s.x - at[0], s.z - at[1])
    if (d < bestD) { bestD = d; best = s }
  }
  return best
}

function freePost(w: World, s: StaffMember): Pt {
  if (s.post >= 0) return STAFF_POSTS[s.post]
  for (let p = 0; p < STAFF_POSTS.length; p++) {
    if (!w.staff.some((o) => o !== s && o.task === 'floor' && o.post === p)) return STAFF_POSTS[p]
  }
  // Every post has someone: share the last one, a step to the side.
  const last = STAFF_POSTS[STAFF_POSTS.length - 1]
  return [last[0] + SHARED_POST_OFFSET[0], last[1] + SHARED_POST_OFFSET[1]]
}

/** Where a task is done. */
function stationOf(w: World, s: StaffMember | null, task: StaffTask): Pt {
  const counter = counterIndexOf(task)
  if (counter >= 0) return COUNTERS[counter].cashier
  if (task === 'fitting') return FITTING_ATTENDANT_POST
  if (task === 'queue_marshal') return MARSHAL_POINT
  if (task === 'break') return STAFF_BREAK_POINT
  return s !== null ? freePost(w, s) : STAFF_POSTS[0]
}

function faceAt(task: StaffTask): number {
  if (counterIndexOf(task) >= 0) return FACE_WEST
  if (task === 'fitting') return FACE_EAST
  return FACE_SOUTH
}

/** Lets go of whatever the person was doing, so the old task ends cleanly. Returns true if they must first finish a customer. */
function leaveCurrentWork(w: World, s: StaffMember): boolean {
  if (s.room >= 0) {
    const r = w.fitting.rooms[s.room]
    if (r.claimedBy === s.id) r.claimedBy = null
    s.room = -1
  }
  const counter = counterIndexOf(s.task)
  if (counter < 0) return false
  const c = w.checkout.counters[counter]
  if (c.staffId !== s.id) return false
  c.state = 'closed'
  if (c.shopperId !== 0) return true
  c.staffId = null
  return false
}

/**
 * Sends a task to a named member of staff. The task shows as 'assigned'
 * until they accept (acceptTask), unless autoAccept is set. Counts as one
 * staff move. Refuses with a reason when skills, coverage or the target
 * rule it out.
 */
export function assignStaff(
  w: World, staffId: string, task: StaffTask, incidentId: string | null = null, autoAccept = false,
): AssignResult {
  const s = staffById(w, staffId)
  if (s === null) return { ok: false, reason: 'unknown_staff' }
  if (task === 'floor') return returnToFloor(w, staffId)
  const blocker = assignBlocker(w, s, task)
  if (blocker !== null) return { ok: false, reason: blocker }
  const mustFinish = leaveCurrentWork(w, s)
  s.task = task
  s.taskState = 'assigned'
  s.incidentId = incidentId
  s.duty = mustFinish ? 'closing' : 'post'
  s.path = []
  s.vx = 0
  s.vz = 0
  const counter = counterIndexOf(task)
  // Reserve the counter now so a second cashier is not sent to the same one.
  if (counter >= 0) w.checkout.counters[counter].staffId = s.id
  w.tally.staffMoves++
  if (autoAccept) acceptTask(w, staffId)
  return { ok: true }
}

/** The member of staff accepts the task on their phone and sets off a moment later. */
export function acceptTask(w: World, staffId: string): AssignResult {
  const s = staffById(w, staffId)
  if (s === null) return { ok: false, reason: 'unknown_staff' }
  if (s.taskState !== 'assigned') return { ok: false, reason: 'nothing_to_accept' }
  s.taskState = 'accepted'
  s.timerS = STAFF.acceptToMoveS
  const counter = counterIndexOf(s.task)
  if (counter >= 0) w.checkout.counters[counter].state = 'opening'
  return { ok: true }
}

/**
 * Returns a member of staff to the floor (demand has fallen, or a task was
 * withdrawn). A cashier finishes the customer in front of them first. Not
 * counted as a staff move: it completes the move that sent them out.
 */
export function returnToFloor(w: World, staffId: string): AssignResult {
  const s = staffById(w, staffId)
  if (s === null) return { ok: false, reason: 'unknown_staff' }
  if (s.task === 'floor') return { ok: true }
  const counter = counterIndexOf(s.task)
  // A counter that was reserved but never reached goes back to closed.
  if (counter >= 0 && w.checkout.counters[counter].staffId === s.id && w.checkout.counters[counter].state === 'opening') {
    w.checkout.counters[counter].state = 'closed'
  }
  const mustFinish = leaveCurrentWork(w, s)
  s.task = 'floor'
  s.incidentId = null
  if (mustFinish) {
    s.taskState = 'working'
    s.duty = 'closing'
  } else startTravel(w, s)
  return { ok: true }
}

/**
 * Sends a floor member to look at a place in person and come back. They
 * keep the floor task, so coverage is unaffected.
 */
export function sendToInspect(w: World, staffId: string, target: Pt, incidentId: string | null = null): AssignResult {
  const s = staffById(w, staffId)
  if (s === null) return { ok: false, reason: 'unknown_staff' }
  if (s.task !== 'floor' || s.taskState !== 'working') return { ok: false, reason: 'not_on_floor' }
  leaveCurrentWork(w, s)
  s.incidentId = incidentId
  s.duty = 'inspect'
  s.timerS = STAFF.inspectS
  s.path = route([s.x, s.z], target)
  return { ok: true }
}

function startTravel(w: World, s: StaffMember): void {
  const at = stationOf(w, s, s.task)
  s.path = route([s.x, s.z], at)
  s.duty = 'travel'
  s.taskState = 'moving'
}

function jitter(w: World, base: number): number {
  return base * randRange(w.rng, STREAM.ops, 0.85, 1.15)
}

function arriveAtStation(w: World, s: StaffMember): void {
  s.taskState = 'working'
  s.face = faceAt(s.task)
  if (counterIndexOf(s.task) >= 0) {
    s.duty = 'setup'
    s.timerS = jitter(w, CHECKOUT.loginS)
  } else if (s.task === 'queue_marshal' && w.checkout.layout !== 'serpentine') {
    s.duty = 'setup'
    s.timerS = jitter(w, CHECKOUT.queueSetupS)
  } else s.duty = 'post'
}

function finishSetup(w: World, s: StaffMember): void {
  s.duty = 'post'
  const counter = counterIndexOf(s.task)
  if (counter >= 0) {
    const c = w.checkout.counters[counter]
    c.state = 'open'
    c.staffId = s.id
  } else if (s.task === 'queue_marshal') setQueueLayout(w, 'serpentine')
}

function goToRoom(w: World, s: StaffMember, room: number): void {
  w.fitting.rooms[room].claimedBy = s.id
  s.room = room
  s.duty = 'toRoom'
  s.path = route([s.x, s.z], fittingRoomDoor(room))
}

/** The fitting-trained floor member nearest the rooms and free to walk a round, or null. One round at a time. */
function roundWalker(w: World): StaffMember | null {
  let best: StaffMember | null = null
  let bestD = Infinity
  for (const s of w.staff) {
    if (!s.fitting || s.task !== 'floor' || s.taskState !== 'working') continue
    if (s.duty === 'toRoom' || s.duty === 'verify') return null
    if (s.duty !== 'post') continue
    const d = Math.hypot(s.x - FITTING_ATTENDANT_POST[0], s.z - FITTING_ATTENDANT_POST[1])
    if (d < bestD) { bestD = d; best = s }
  }
  return best
}

/**
 * Without an attendant, vacated rooms wait for the next round. The round
 * is periodic: a room that empties just after one has to wait for the next.
 */
function maybeStartRound(w: World): void {
  const f = w.fitting
  if (w.timeS < f.nextRoundS) return
  if (attendantOnDuty(w)) {
    f.nextRoundS = w.timeS + FITTING.floorRoundEveryS
    return
  }
  const room = oldestUnclaimedReset(w)
  const walker = room >= 0 ? roundWalker(w) : null
  if (walker === null) {
    // Nothing to reset, or nobody free: look again in a while.
    f.nextRoundS = w.timeS + FITTING.floorRoundEveryS * 0.25
    return
  }
  f.nextRoundS = w.timeS + FITTING.floorRoundEveryS * randRange(
    w.rng, STREAM.ops, 1 - FITTING.floorRoundJitter, 1 + FITTING.floorRoundJitter,
  )
  goToRoom(w, walker, room)
}

function stepOne(w: World, s: StaffMember, self: number): void {
  if (s.taskState === 'assigned') {
    turnToward(s, s.face)
    return
  }
  if (s.duty === 'closing') {
    // Finish the customer at the counter before leaving it.
    const busy = w.checkout.counters.some((c) => c.staffId === s.id && c.shopperId !== 0)
    if (busy) return
    for (const c of w.checkout.counters) if (c.staffId === s.id && c.state === 'closed') c.staffId = null
    if (s.taskState === 'accepted') s.duty = 'post'
    else startTravel(w, s)
    return
  }
  if (s.taskState === 'accepted') {
    s.timerS -= DT_S
    if (s.timerS <= 0) startTravel(w, s)
    return
  }
  switch (s.duty) {
    case 'travel':
      if (walk(s, self)) arriveAtStation(w, s)
      break
    case 'setup':
      turnToward(s, s.face)
      s.timerS -= DT_S
      if (s.timerS <= 0) finishSetup(w, s)
      break
    case 'toRoom':
      if (walk(s, self)) {
        s.duty = 'verify'
        s.timerS = jitter(w, FITTING.verifyS)
        s.face = Math.PI
      }
      break
    case 'verify': {
      turnToward(s, s.face)
      s.timerS -= DT_S
      if (s.timerS > 0) break
      markRoomReady(w, s.room)
      s.room = -1
      const next = oldestUnclaimedReset(w)
      if (next >= 0) goToRoom(w, s, next)
      else {
        s.duty = 'back'
        s.path = route([s.x, s.z], stationOf(w, s, s.task))
      }
      break
    }
    case 'inspect':
      if (s.path.length > 0) walk(s, self)
      else {
        s.timerS -= DT_S
        if (s.timerS <= 0) {
          s.incidentId = null
          s.duty = 'back'
          s.path = route([s.x, s.z], stationOf(w, s, s.task))
        }
      }
      break
    case 'back':
    case 'post': {
      // The attendant resets a vacated room straight away, also when already walking back.
      const room = s.task === 'fitting' ? oldestUnclaimedReset(w) : -1
      if (room >= 0) goToRoom(w, s, room)
      else if (s.duty === 'post') turnToward(s, s.face)
      else if (walk(s, self)) {
        s.duty = 'post'
        s.face = faceAt(s.task)
      }
      break
    }
    default:
      break
  }
}

/** One fixed step for the whole pool. `firstIndex` is the pool's first index in the neighbour grid. */
export function stepStaff(w: World, firstIndex: number): void {
  maybeStartRound(w)
  for (let i = 0; i < w.staff.length; i++) stepOne(w, w.staff[i], firstIndex + i)
}

/** Remaining walking route of a dispatched member of staff, for drawing the dispatch path. */
export function dispatchRoute(s: StaffMember): [number, number][] {
  if (s.taskState !== 'moving') return []
  return s.path.map((p) => [p[0], p[1]] as [number, number])
}
