/**
 * The actions the console can offer: which ones belong to each stage,
 * whether each is possible right now and why not, and how one is carried
 * out. Carrying out an action uses the same staff mechanics everywhere, so a
 * what-if roll-out and the real store apply it in exactly the same way.
 *
 * Nothing here adds people: every action moves one of the six staff, or
 * sends one on a short errand.
 */
import { ruleIndex, type RuleKey } from './controlState'
import { logEvent } from './events'
import { MIN_FLOOR_COVERAGE, SALE_SIGN } from './layout'
import { setQueueLayout } from './checkout'
import { RELEASE, SIGN } from './params'
import { RULE_INFO } from './rules'
import {
  acceptTask, assignBlocker, assignErrand, assignStaff, cancelErrand, floorCount, nearestFloorStaff, nearestFreeStaff,
  returnToFloor,
} from './staff'
import type { ActionId, StaffTask } from './types'
import { ZONE_B, type StaffMember, type World } from './world'
import { SIGN_OFF_AT_B } from './zones'

/** Candidate actions per rule, in the order they are listed on an incident. no_action is always last. */
export const CANDIDATES: Record<RuleKey, readonly ActionId[]> = {
  pay: ['open_counter_3', 'reorganise_queue', 'no_action'],
  lane: ['open_counter_3', 'reorganise_queue', 'no_action'],
  browse: ['redirect_to_b', 'no_action'],
  fit: ['assign_fitting_attendant', 'no_action'],
  enter: ['prepare_peak', 'no_action'],
}

const COUNTER_3 = 2

export interface Plan {
  feasible: boolean
  /** Short machine reason when not feasible. */
  blocker: string | null
  /** Tasks this action sends to staff. */
  staffMoves: number
  /** Who would be sent, in order. */
  staff: string[]
}

const NOTHING_NEEDED: Plan = { feasible: true, blocker: null, staffMoves: 0, staff: [] }

function refuse(blocker: string): Plan {
  return { feasible: false, blocker, staffMoves: 0, staff: [] }
}

function send(s: StaffMember): Plan {
  return { feasible: true, blocker: null, staffMoves: 1, staff: [s.id] }
}

/** Why nobody can be posted to a task: coverage if a suitable person exists but cannot be spared, otherwise the missing skill. */
function nobodyFor(w: World, task: StaffTask, missing: string, exclude: string | null): string {
  for (const s of w.staff) {
    if (s.task !== 'floor' || s.taskState !== 'working' || s.incidentId !== null || s.id === exclude) continue
    if (assignBlocker(w, s, task) === 'min_coverage') return 'min_coverage'
  }
  return missing
}

function planPosting(w: World, task: StaffTask, missing: string, exclude: string | null): Plan {
  const s = nearestFreeStaff(w, task, exclude)
  return s === null ? refuse(nobodyFor(w, task, missing, exclude)) : send(s)
}

function planCounter3(w: World, exclude: string | null): Plan {
  const c = w.checkout.counters[COUNTER_3]
  if (c.state !== 'closed' || c.staffId !== null) return refuse('already_open')
  return planPosting(w, 'counter3', 'no_cashier_available', exclude)
}

function planAttendant(w: World, exclude: string | null): Plan {
  if (w.staff.some((s) => s.task === 'fitting')) return refuse('already_active')
  return planPosting(w, 'fitting', 'no_attendant_available', exclude)
}

/**
 * Re-laying the line is the answer to a line that has reached the walkway
 * (design). Offered earlier it always wins on obstructed seconds, the queue
 * then never shows in the walkway, and the lane the checkout is short of is
 * never opened. A roll-out copy does not ask again: the question was settled
 * in the store when its scoring began.
 */
function lineInWalkway(w: World): boolean {
  const ctl = w.control
  if (ctl.mode !== 'live') return true
  return ctl.obs.spill >= 1 || ctl.rules[ruleIndex('pay')].onsetS >= 0
}

function planMarshal(w: World, exclude: string | null): Plan {
  if (w.checkout.layout === 'serpentine' || w.staff.some((s) => s.task === 'queue_marshal')) return refuse('already_active')
  if (!lineInWalkway(w)) return refuse('not_in_walkway')
  return planPosting(w, 'queue_marshal', 'no_staff_available', exclude)
}

function planSign(w: World, exclude: string | null): Plan {
  if (w.sign.armed || w.staff.some((s) => s.duty === 'sign')) return refuse('already_active')
  if (w.sign.stockB <= SIGN.minStock) return refuse('no_stock_in_b')
  // In the watched store the console only knows zone B from its camera; a roll-out copy has no console and reads the floor.
  const inB = w.control.mode === 'live' ? w.control.obs.count[ZONE_B] : w.zones.counts[ZONE_B]
  if (inB >= SIGN_OFF_AT_B) return refuse('zone_b_full')
  const s = nearestFloorStaff(w, SALE_SIGN, exclude)
  return s === null ? refuse('no_staff_available') : send(s)
}

/** Open counter 3 and post a fitting attendant ahead of the peak: whichever of the two is possible. */
function planPeak(w: World, exclude: string | null): Plan {
  const lane = planCounter3(w, exclude)
  let attendant = planAttendant(w, exclude)
  // The second posting must still leave the floor covered once the first has gone.
  if (lane.feasible && attendant.feasible && floorCount(w) - 2 < MIN_FLOOR_COVERAGE) attendant = refuse('min_coverage')
  if (!lane.feasible && !attendant.feasible) {
    const done = lane.blocker === 'already_open' && attendant.blocker === 'already_active'
    return refuse(done ? 'already_active' : lane.blocker ?? 'no_staff_available')
  }
  const staff = [...lane.staff, ...attendant.staff]
  return { feasible: true, blocker: null, staffMoves: staff.length, staff }
}

/** Whether an action is possible in this store right now, who would carry it out, and the blocker if not. */
export function planAction(w: World, action: ActionId, rule: RuleKey, exclude: string | null = null): Plan {
  switch (action) {
    case 'open_counter_3': return planCounter3(w, exclude)
    case 'reorganise_queue': return planMarshal(w, exclude)
    case 'redirect_to_b': return planSign(w, exclude)
    case 'assign_fitting_attendant': return planAttendant(w, exclude)
    case 'prepare_peak': return planPeak(w, exclude)
    case 'verify_on_floor': {
      const s = nearestFloorStaff(w, RULE_INFO[rule].lookFrom, exclude)
      return s === null ? refuse('no_staff_available') : send(s)
    }
    case 'no_action': return NOTHING_NEEDED
  }
}

/**
 * Whether a task that nobody accepted could go to someone else instead of
 * `current`. Taking the task back returns that person to the floor, so
 * coverage is unchanged and only skill and availability matter.
 */
export function planResend(w: World, action: ActionId, current: string | null): Plan {
  const errand = action === 'redirect_to_b' || action === 'verify_on_floor'
  const cashier = action === 'open_counter_3' || action === 'prepare_peak'
  const fitting = action === 'assign_fitting_attendant'
  for (const s of w.staff) {
    if (s.id === current || s.task !== 'floor' || s.taskState !== 'working' || s.incidentId !== null) continue
    if (errand && s.duty !== 'post' && s.duty !== 'back') continue
    if ((cashier && !s.cashier) || (fitting && !s.fitting)) continue
    return send(s)
  }
  return refuse(cashier ? 'no_cashier_available' : fitting ? 'no_attendant_available' : 'no_staff_available')
}

/**
 * Carries an action out: sends the task to the people the plan names. The
 * task waits on their phone until accepted unless autoAccept is set.
 * Returns the role ids it was sent to, empty when it could not be sent.
 */
export function applyAction(
  w: World, action: ActionId, rule: RuleKey, incidentId: string | null, autoAccept: boolean, exclude: string | null = null,
): string[] {
  const plan = planAction(w, action, rule, exclude)
  if (!plan.feasible) return []
  const sent: string[] = []
  const post = (id: string, task: StaffTask): void => {
    if (assignStaff(w, id, task, incidentId, autoAccept).ok) sent.push(id)
  }
  switch (action) {
    case 'open_counter_3': post(plan.staff[0], 'counter3'); break
    case 'reorganise_queue': post(plan.staff[0], 'queue_marshal'); break
    case 'assign_fitting_attendant': post(plan.staff[0], 'fitting'); break
    case 'prepare_peak': {
      // The plan lists the cashier first when both postings are possible.
      const lane = planCounter3(w, exclude)
      if (lane.feasible) post(lane.staff[0], 'counter3')
      const attendant = planAttendant(w, exclude)
      if (attendant.feasible) post(attendant.staff[0], 'fitting')
      break
    }
    case 'redirect_to_b':
      if (assignErrand(w, plan.staff[0], 'sign', SALE_SIGN, incidentId, autoAccept).ok) sent.push(plan.staff[0])
      break
    case 'verify_on_floor':
      if (assignErrand(w, plan.staff[0], 'inspect', RULE_INFO[rule].lookFrom, incidentId, autoAccept).ok) sent.push(plan.staff[0])
      break
    case 'no_action':
      break
  }
  return sent
}

/** Takes a task back from someone who has not started it (or is on the way): they return to the floor. */
export function withdrawTask(w: World, staffId: string): void {
  const s = w.staff.find((m) => m.id === staffId)
  if (s === undefined) return
  if (s.duty === 'inspect' || s.duty === 'sign') cancelErrand(w, staffId)
  else if (s.task !== 'floor') returnToFloor(w, staffId)
  s.incidentId = null
}

/** In a what-if copy nobody is holding a phone: every task still waiting is taken as accepted. */
export function acceptAllWaiting(w: World): void {
  for (const s of w.staff) if (s.taskState === 'assigned') acceptTask(w, s.id)
}

function heldByOpenIncident(w: World, staffId: string): boolean {
  for (const inc of w.control.incidents) {
    const st = inc.pub.status
    if ((st === 'dispatched' || st === 'accepted' || st === 'actioned') && inc.staffIds.includes(staffId)) return true
  }
  return false
}

function lowFor(since: number, now: number, low: boolean): number {
  if (!low) return -1
  return since < 0 ? now : since
}

/**
 * When demand has fallen, people go back to the floor (deck): counter 3
 * closes once the queue has stayed short, the marshal leaves and the line
 * goes back to its plain form once it fits inside zone D again, and the
 * attendant leaves an empty fitting lane. Judged on observed values, once
 * per sensor tick. Someone still carrying an open incident is left alone.
 */
export function stepReleases(w: World): void {
  const ctl = w.control
  const { obs, release } = ctl
  const now = w.timeS

  const cashier = w.staff.find((s) => s.task === 'counter3' && s.taskState === 'working')
  release.counterSinceS = lowFor(release.counterSinceS, now, cashier !== undefined && obs.payQueue <= RELEASE.counterQueueAtMost)
  if (cashier !== undefined && release.counterSinceS >= 0 && now - release.counterSinceS >= RELEASE.counterForS
    && !heldByOpenIncident(w, cashier.id)) {
    returnToFloor(w, cashier.id)
    release.counterSinceS = -1
    logEvent(w, 'console', 'released', 'D', { task: 'counter3', role: cashier.id })
  }

  const marshal = w.staff.find((s) => s.task === 'queue_marshal' && s.taskState === 'working')
  release.marshalSinceS = lowFor(release.marshalSinceS, now, marshal !== undefined && obs.payQueue <= RELEASE.marshalQueueAtMost)
  if (marshal !== undefined && release.marshalSinceS >= 0 && now - release.marshalSinceS >= RELEASE.marshalForS
    && !heldByOpenIncident(w, marshal.id)) {
    setQueueLayout(w, 'line')
    returnToFloor(w, marshal.id)
    release.marshalSinceS = -1
    logEvent(w, 'console', 'released', 'D', { task: 'queue_marshal', role: marshal.id })
  }

  const attendant = w.staff.find((s) => s.task === 'fitting' && s.taskState === 'working')
  const laneEmpty = obs.fitQueue <= RELEASE.attendantQueueAtMost && !obs.rooms.includes('r')
  release.attendantSinceS = lowFor(release.attendantSinceS, now, attendant !== undefined && laneEmpty)
  if (attendant !== undefined && release.attendantSinceS >= 0 && now - release.attendantSinceS >= RELEASE.attendantForS
    && !heldByOpenIncident(w, attendant.id)) {
    returnToFloor(w, attendant.id)
    release.attendantSinceS = -1
    logEvent(w, 'console', 'released', 'C', { task: 'fitting', role: attendant.id })
  }

  // The sign is stood down from the console once zone A has stayed calm: nobody has to walk there again.
  const browse = ctl.rules[ruleIndex('browse')]
  if (w.sign.armed && browse.incidentId === null && browse.clearSinceS >= 0 && now - browse.clearSinceS >= RELEASE.signForS) {
    w.sign.armed = false
    w.sign.active = false
    logEvent(w, 'console', 'released', 'A', { task: 'sign' })
  }
}
