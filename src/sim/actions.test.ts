import { describe, expect, it } from 'vitest'
import { CANDIDATES, applyAction, planAction, planResend, withdrawTask } from './actions'
import { cloneStore } from './cloneStore'
import { RULE_KEYS } from './controlState'
import { decideIncident, replyFromStaff } from './incidents'
import { ZONES } from './layout'
import { RELEASE, RULES, SIGN } from './params'
import { CALM, SYMPTOM, openIncident, quietWorld, second, seconds, type Observe } from './testKit'
import { ZONE_B, staffById, type StaffMember, type World } from './world'

// The roster: S1 and S4 are cashier-trained floor staff, S2 and S3 fitting-trained floor staff, S5 and S6 run counters 1 and 2.
const CASHIERS = ['S1', 'S4']
const FITTERS = ['S2', 'S3']

function member(w: World, id: string): StaffMember {
  const s = staffById(w, id)
  if (s === null) throw new Error(`no staff ${id}`)
  return s
}

/** Marks people as already carrying another task, so they cannot be sent. */
function busy(w: World, ids: string[]): void {
  for (const id of ids) member(w, id).incidentId = 'inc-other'
}

/** Takes people off the floor altogether. */
function onBreak(w: World, ids: string[]): void {
  for (const id of ids) member(w, id).task = 'break'
}

function until(w: World, observe: Observe, done: () => boolean, limitS = 240): void {
  for (let i = 0; i < limitS && !done(); i++) second(w, observe)
  if (!done()) throw new Error(`not reached within ${limitS} s`)
}

describe('candidates', () => {
  it('every rule offers at least one action and always ends with doing nothing', () => {
    for (const key of RULE_KEYS) {
      const list = CANDIDATES[key]
      expect(list.length).toBeGreaterThanOrEqual(2)
      expect(list[list.length - 1]).toBe('no_action')
      expect(list).not.toContain('verify_on_floor')
    }
  })

  it('doing nothing is always possible and moves nobody', () => {
    expect(planAction(quietWorld(), 'no_action', 'pay')).toEqual({ feasible: true, blocker: null, staffMoves: 0, staff: [] })
  })
})

describe('open_counter_3', () => {
  it('sends one cashier-trained floor member', () => {
    const plan = planAction(quietWorld(), 'open_counter_3', 'pay')
    expect(plan.feasible).toBe(true)
    expect(plan.staffMoves).toBe(1)
    expect(CASHIERS).toContain(plan.staff[0])
  })

  it('no_cashier_available when both floor cashiers are taken', () => {
    const w = quietWorld()
    busy(w, CASHIERS)
    expect(planAction(w, 'open_counter_3', 'pay')).toMatchObject({ feasible: false, blocker: 'no_cashier_available' })
  })

  it('min_coverage when the only cashier left is the last person on the floor', () => {
    const w = quietWorld()
    onBreak(w, ['S2', 'S3', 'S4'])
    expect(planAction(w, 'open_counter_3', 'pay')).toMatchObject({ feasible: false, blocker: 'min_coverage' })
  })

  it('already_open once someone has been sent to it', () => {
    const w = quietWorld()
    expect(applyAction(w, 'open_counter_3', 'pay', null, false).length).toBe(1)
    expect(planAction(w, 'open_counter_3', 'pay')).toMatchObject({ feasible: false, blocker: 'already_open' })
  })
})

describe('reorganise_queue', () => {
  /** A store whose checkout line has been seen standing in the walkway. */
  function spilling(): World {
    const w = quietWorld()
    w.control.obs.spill = 2
    return w
  }

  it('sends anyone from the floor once the line has reached the walkway', () => {
    expect(planAction(spilling(), 'reorganise_queue', 'pay')).toMatchObject({ feasible: true, staffMoves: 1 })
  })

  it('not_in_walkway while the line is still inside zone D', () => {
    const w = quietWorld()
    expect(planAction(w, 'reorganise_queue', 'lane')).toMatchObject({ feasible: false, blocker: 'not_in_walkway' })
    expect(applyAction(w, 'reorganise_queue', 'lane', null, false)).toEqual([])
    // One person there is enough, and so is a walkway episode the rule is still following.
    w.control.obs.spill = 1
    expect(planAction(w, 'reorganise_queue', 'lane').feasible).toBe(true)
    w.control.obs.spill = 0
    w.control.rules[0].onsetS = 12
    expect(w.control.rules[0].key).toBe('pay')
    expect(planAction(w, 'reorganise_queue', 'pay').feasible).toBe(true)
  })

  it('a what-if copy does not ask again whether the line is in the walkway', () => {
    const copy = cloneStore(quietWorld())
    expect(planAction(copy, 'reorganise_queue', 'pay').feasible).toBe(true)
  })

  it('already_active when the line is already laid out or someone is laying it', () => {
    const laid = spilling()
    laid.checkout.layout = 'serpentine'
    expect(planAction(laid, 'reorganise_queue', 'pay').blocker).toBe('already_active')
    const sent = spilling()
    applyAction(sent, 'reorganise_queue', 'pay', null, false)
    expect(planAction(sent, 'reorganise_queue', 'pay').blocker).toBe('already_active')
  })

  it('no_staff_available when everyone on the floor is taken', () => {
    const w = spilling()
    busy(w, [...CASHIERS, ...FITTERS])
    expect(planAction(w, 'reorganise_queue', 'pay')).toMatchObject({ feasible: false, blocker: 'no_staff_available' })
  })
})

describe('redirect_to_b', () => {
  it('sends the floor member nearest the sign', () => {
    expect(planAction(quietWorld(), 'redirect_to_b', 'browse')).toMatchObject({ feasible: true, staffMoves: 1 })
  })

  it('no_stock_in_b when the promotion stock in zone B has run low', () => {
    const w = quietWorld()
    w.sign.stockB = SIGN.minStock
    expect(planAction(w, 'redirect_to_b', 'browse')).toMatchObject({ feasible: false, blocker: 'no_stock_in_b' })
  })

  it('zone_b_full when the console sees zone B near its limit', () => {
    const w = quietWorld()
    w.control.obs.count[ZONE_B] = ZONES.B.capacity
    expect(planAction(w, 'redirect_to_b', 'browse')).toMatchObject({ feasible: false, blocker: 'zone_b_full' })
  })

  it('already_active when the sign is on or someone is on the way to it', () => {
    const on = quietWorld()
    on.sign.armed = true
    expect(planAction(on, 'redirect_to_b', 'browse').blocker).toBe('already_active')
    const sent = quietWorld()
    applyAction(sent, 'redirect_to_b', 'browse', null, false)
    expect(planAction(sent, 'redirect_to_b', 'browse').blocker).toBe('already_active')
  })

  it('no_staff_available when nobody on the floor is free to walk there', () => {
    const w = quietWorld()
    busy(w, [...CASHIERS, ...FITTERS])
    expect(planAction(w, 'redirect_to_b', 'browse')).toMatchObject({ feasible: false, blocker: 'no_staff_available' })
  })
})

describe('assign_fitting_attendant', () => {
  it('sends one fitting-trained floor member', () => {
    const plan = planAction(quietWorld(), 'assign_fitting_attendant', 'fit')
    expect(plan.feasible).toBe(true)
    expect(FITTERS).toContain(plan.staff[0])
  })

  it('no_attendant_available when both fitting-trained people are taken', () => {
    const w = quietWorld()
    busy(w, FITTERS)
    expect(planAction(w, 'assign_fitting_attendant', 'fit')).toMatchObject({ feasible: false, blocker: 'no_attendant_available' })
  })

  it('min_coverage when the only one left is the last person on the floor', () => {
    const w = quietWorld()
    onBreak(w, ['S1', 'S3', 'S4'])
    expect(planAction(w, 'assign_fitting_attendant', 'fit')).toMatchObject({ feasible: false, blocker: 'min_coverage' })
  })

  it('already_active once an attendant has been sent', () => {
    const w = quietWorld()
    applyAction(w, 'assign_fitting_attendant', 'fit', null, false)
    expect(planAction(w, 'assign_fitting_attendant', 'fit').blocker).toBe('already_active')
  })
})

describe('prepare_peak', () => {
  it('opens counter 3 and posts an attendant: two moves, cashier first', () => {
    const w = quietWorld()
    const plan = planAction(w, 'prepare_peak', 'enter')
    expect(plan.staffMoves).toBe(2)
    expect(CASHIERS).toContain(plan.staff[0])
    expect(FITTERS).toContain(plan.staff[1])
    const sent = applyAction(w, 'prepare_peak', 'enter', 'inc-enter-1', false)
    expect(sent).toEqual(plan.staff)
    expect(member(w, sent[0]).task).toBe('counter3')
    expect(member(w, sent[1]).task).toBe('fitting')
    expect(w.tally.staffMoves).toBe(2)
  })

  it('does whichever half is still possible', () => {
    const w = quietWorld()
    applyAction(w, 'open_counter_3', 'pay', null, false)
    const plan = planAction(w, 'prepare_peak', 'enter')
    expect(plan.staffMoves).toBe(1)
    expect(FITTERS).toContain(plan.staff[0])
  })

  it('never empties the floor: with two people left only the counter is opened', () => {
    const w = quietWorld()
    onBreak(w, ['S3', 'S4'])
    const plan = planAction(w, 'prepare_peak', 'enter')
    expect(plan).toMatchObject({ feasible: true, staffMoves: 1, staff: ['S1'] })
    expect(applyAction(w, 'prepare_peak', 'enter', null, false)).toEqual(['S1'])
    expect(member(w, 'S2').task).toBe('floor')
  })

  it('already_active when both halves are in place', () => {
    const w = quietWorld()
    applyAction(w, 'prepare_peak', 'enter', null, false)
    expect(planAction(w, 'prepare_peak', 'enter')).toMatchObject({ feasible: false, blocker: 'already_active' })
  })
})

describe('verify_on_floor', () => {
  it('sends a floor member to look, and has nobody to send when all are taken', () => {
    const w = quietWorld()
    expect(planAction(w, 'verify_on_floor', 'pay')).toMatchObject({ feasible: true, staffMoves: 1 })
    busy(w, [...CASHIERS, ...FITTERS])
    expect(planAction(w, 'verify_on_floor', 'pay')).toMatchObject({ feasible: false, blocker: 'no_staff_available' })
  })
})

describe('carrying an action out', () => {
  it('puts the task on a phone with its route, and counts one staff move', () => {
    const w = quietWorld()
    const [id] = applyAction(w, 'open_counter_3', 'pay', 'inc-pay-1', false)
    const s = member(w, id)
    expect(s.taskState).toBe('assigned')
    expect(s.task).toBe('counter3')
    expect(s.incidentId).toBe('inc-pay-1')
    expect(s.path.length).toBeGreaterThan(0)
    expect(w.tally.staffMoves).toBe(1)
    // Nobody has accepted: the counter is reserved, not opening.
    expect(w.checkout.counters[2]).toMatchObject({ state: 'closed', staffId: id })
  })

  it('a what-if copy takes the task as accepted at once', () => {
    const w = quietWorld()
    const [id] = applyAction(w, 'assign_fitting_attendant', 'fit', null, true)
    expect(member(w, id).taskState).toBe('accepted')
  })

  it('sends nothing when the action is not possible', () => {
    const w = quietWorld()
    w.sign.stockB = 0
    expect(applyAction(w, 'redirect_to_b', 'browse', null, false)).toEqual([])
    expect(w.tally.staffMoves).toBe(0)
  })

  it('passes over an excluded person', () => {
    const w = quietWorld()
    const first = planAction(w, 'open_counter_3', 'pay').staff[0]
    const other = planAction(w, 'open_counter_3', 'pay', first).staff[0]
    expect(CASHIERS).toContain(other)
    expect(other).not.toBe(first)
  })

  it('taking a task back returns the person to the floor and frees the counter', () => {
    const w = quietWorld()
    const [id] = applyAction(w, 'open_counter_3', 'pay', 'inc-pay-1', false)
    withdrawTask(w, id)
    const s = member(w, id)
    expect(s.task).toBe('floor')
    expect(s.incidentId).toBeNull()
    expect(w.checkout.counters[2]).toMatchObject({ state: 'closed', staffId: null })
    expect(planAction(w, 'open_counter_3', 'pay').feasible).toBe(true)
  })
})

describe('re-sending a task nobody accepted', () => {
  it('goes to the next suitable person, never the one who did not answer', () => {
    const w = quietWorld()
    expect(planResend(w, 'open_counter_3', 'S1')).toMatchObject({ feasible: true, staff: ['S4'] })
    expect(FITTERS).toContain(planResend(w, 'assign_fitting_attendant', 'S2').staff[0])
    expect(planResend(w, 'assign_fitting_attendant', 'S2').staff[0]).toBe('S3')
  })

  it('names the missing skill when nobody else can take it', () => {
    const w = quietWorld()
    busy(w, ['S4'])
    expect(planResend(w, 'open_counter_3', 'S1')).toMatchObject({ feasible: false, blocker: 'no_cashier_available' })
    busy(w, ['S3'])
    expect(planResend(w, 'assign_fitting_attendant', 'S2')).toMatchObject({ feasible: false, blocker: 'no_attendant_available' })
    busy(w, ['S1', 'S2'])
    expect(planResend(w, 'reorganise_queue', null)).toMatchObject({ feasible: false, blocker: 'no_staff_available' })
  })
})

describe('sending people back when demand falls', () => {
  it('counter 3 closes after the queue has stayed short', () => {
    const w = quietWorld()
    const [id] = applyAction(w, 'open_counter_3', 'pay', null, true)
    const s = member(w, id)
    until(w, CALM, () => s.task === 'counter3' && s.taskState === 'working')
    seconds(w, RELEASE.counterForS - 2, CALM)
    expect(s.task).toBe('counter3')
    seconds(w, 3, CALM)
    expect(s.task).toBe('floor')
    const released = w.control.events.find((e) => e.type === 'released')
    expect(released?.payload).toEqual({ task: 'counter3', role: id })
  })

  it('counter 3 stays open while the queue is not short', () => {
    const w = quietWorld()
    const [id] = applyAction(w, 'open_counter_3', 'pay', null, true)
    const s = member(w, id)
    const queued: Observe = (obs, fc) => { CALM(obs, fc); obs.payQueue = RELEASE.counterQueueAtMost + 1 }
    until(w, queued, () => s.taskState === 'working')
    seconds(w, RELEASE.counterForS + 30, queued)
    expect(s.task).toBe('counter3')
  })

  it('the marshal leaves and the line goes back to its plain form', () => {
    const w = quietWorld()
    w.control.obs.spill = 2
    const [id] = applyAction(w, 'reorganise_queue', 'pay', null, true)
    const s = member(w, id)
    until(w, CALM, () => w.checkout.layout === 'serpentine')
    seconds(w, RELEASE.marshalForS + 2, CALM)
    expect(w.checkout.layout).toBe('line')
    expect(s.task).toBe('floor')
  })

  it('the attendant leaves an empty fitting lane', () => {
    const w = quietWorld()
    const [id] = applyAction(w, 'assign_fitting_attendant', 'fit', null, true)
    const s = member(w, id)
    until(w, CALM, () => s.taskState === 'working')
    seconds(w, RELEASE.attendantForS - 2, CALM)
    expect(s.task).toBe('fitting')
    seconds(w, 3, CALM)
    expect(s.task).toBe('floor')
  })

  it('the sign is stood down once zone A has stayed calm', () => {
    const w = quietWorld()
    w.sign.armed = true
    w.sign.active = true
    seconds(w, RELEASE.signForS - 1, CALM)
    expect(w.sign.armed).toBe(true)
    seconds(w, 3, CALM)
    expect(w.sign).toMatchObject({ armed: false, active: false })
  })

  it('nobody is taken off a task whose incident is still being checked', () => {
    const w = quietWorld()
    const ill: Observe = (obs, fc) => { CALM(obs, fc); SYMPTOM.pay(obs, fc) }
    seconds(w, RULES.pay.onS + 2, ill)
    const inc = openIncident(w, 'pay')
    if (!inc) throw new Error('no pay incident')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'accept')
    until(w, ill, () => inc.status === 'actioned')
    const s = member(w, inc.staffId ?? '')
    // The queue is short for far longer than the release needs, but the outcome has not been verified yet.
    seconds(w, RULES.verifyAfterS - 5, CALM)
    expect(inc.status).toBe('actioned')
    expect(s.task).toBe('counter3')
    seconds(w, 8, CALM)
    expect(inc.status).not.toBe('actioned')
    expect(s.task).toBe('floor')
  })
})
