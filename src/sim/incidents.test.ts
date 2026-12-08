import { describe, expect, it } from 'vitest'
import type { RuleKey } from './controlState'
import { decideIncident, replyFromStaff } from './incidents'
import { CHECKOUT, POLICY, RULES, SIGN, STAFF } from './params'
import { RULE_INFO } from './rules'
import { createStoreSim } from './sim'
import { onSite } from './staff'
import { CALM, SYMPTOM, incidentsOf, openIncident, quietWorld, second, seconds, type Observe } from './testKit'
import type { Incident, SimEvent } from './types'
import { staffById, type StaffMember, type World } from './world'

function ill(rule: RuleKey): Observe {
  return (obs, fc) => {
    CALM(obs, fc)
    SYMPTOM[rule](obs, fc)
  }
}

/** A world with the rule's incident just raised and waiting for the manager. */
function raised(rule: RuleKey, w: World = quietWorld()): { w: World; inc: Incident } {
  seconds(w, RULE_INFO[rule].onS + 2, ill(rule))
  const inc = openIncident(w, rule)
  if (inc === undefined) throw new Error(`no ${rule} incident`)
  return { w, inc }
}

function until(w: World, observe: Observe, done: () => boolean, limitS = 240): void {
  for (let i = 0; i < limitS && !done(); i++) second(w, observe)
  if (!done()) throw new Error(`not reached within ${limitS} s`)
}

function carrier(w: World, inc: Incident): StaffMember {
  const s = staffById(w, inc.staffId)
  if (s === null) throw new Error('nobody was sent')
  return s
}

function eventsOf(w: World, type: string): SimEvent[] {
  return w.control.events.filter((e) => e.type === type)
}

describe('raising', () => {
  it('comes with scored options, exactly one recommended, and evidence in plain counts', () => {
    const { w, inc } = raised('pay')
    expect(inc).toMatchObject({ status: 'new', stage: 'pay', area: 'W', withheld: false, chosen: null, staffId: null })
    expect(inc.options.map((o) => o.id)).toEqual(['open_counter_3', 'reorganise_queue', 'no_action'])
    expect(inc.options.filter((o) => o.recommended).length).toBe(1)
    expect(inc.evidence).toMatchObject({ waiting: 11, blockedPct: 60 })
    expect(w.control.alertsRaised).toBe(1)
    expect(w.control.onsetToAlertS.length).toBe(1)
    expect(eventsOf(w, 'alert_raised').length).toBe(1)
    expect(eventsOf(w, 'obstruction_onset')[0].captureS).toBe(inc.raisedAtS - inc.onsetToAlertS)
  })

  it('one open incident per rule: a symptom that lasts updates it instead of raising another', () => {
    const { w, inc } = raised('pay')
    seconds(w, 90, ill('pay'))
    expect(incidentsOf(w).length).toBe(1)
    expect(inc.evidence.sustainedS).toBeGreaterThanOrEqual(90)
    expect(inc.confidence).toBe('high')
  })
})

describe('the checkout: one incident from forecast to walkway', () => {
  /** The queue is forecast to reach the walkway, and then it does. */
  const forecast = ill('lane')
  const inWalkway: Observe = (obs, fc) => {
    CALM(obs, fc)
    SYMPTOM.lane(obs, fc)
    SYMPTOM.pay(obs, fc)
  }

  it('the forecast offers a lane, and re-laying the line only once the line is in the walkway', () => {
    const { inc } = raised('lane')
    expect(inc).toMatchObject({ stage: 'pay', area: 'D', rule: 'queue_spill_forecast', status: 'new' })
    expect(inc.options.map((o) => o.id)).toEqual(['open_counter_3', 'reorganise_queue', 'no_action'])
    expect(inc.options[0].feasible).toBe(true)
    expect(inc.options[1]).toMatchObject({ feasible: false, blocker: 'not_in_walkway', recommended: false })
  })

  it('an unanswered forecast becomes the walkway incident in place', () => {
    const { w, inc } = raised('lane')
    const { id, raisedAtS } = inc
    seconds(w, RULES.pay.onS - 1, inWalkway)
    expect(inc.rule).toBe('queue_spill_forecast')
    seconds(w, 3, inWalkway)
    expect(incidentsOf(w).length).toBe(1)
    expect(inc).toMatchObject({ id, raisedAtS, stage: 'pay', area: 'W', rule: 'queue_in_walkway_10s', status: 'new', withheld: false })
    expect(inc.onsetToAlertS).toBeGreaterThanOrEqual(RULES.pay.onS)
    expect(inc.onsetToAlertS).toBeLessThanOrEqual(RULES.pay.onS + 2)
    expect(inc.evidence).toMatchObject({ waiting: 11, blockedPct: 60 })
    // Options are those of the walkway rule, scored with the line where it now is.
    expect(inc.options.map((o) => o.id)).toEqual(['open_counter_3', 'reorganise_queue', 'no_action'])
    expect(inc.options[1].feasible).toBe(true)
    expect(inc.options.filter((o) => o.recommended).length).toBe(1)
    // One alert, one obstruction, and the hand-over on the record.
    expect(w.control.alertsRaised).toBe(1)
    expect(w.control.onsetToAlertS.length).toBe(1)
    expect(eventsOf(w, 'alert_raised').length).toBe(1)
    expect(eventsOf(w, 'obstruction_onset').length).toBe(1)
    expect(eventsOf(w, 'alert_escalated')[0].payload).toMatchObject({ incident: id, rule: 'queue_in_walkway_10s', from: 'queue_spill_forecast' })
    expect(openIncident(w, 'pay')?.id).toBe(id)
    expect(openIncident(w, 'lane')).toBeUndefined()
  })

  it('a forecast on watch comes back to the manager when the queue reaches the walkway', () => {
    const { w, inc } = raised('lane')
    decideIncident(w, inc.id, 'watch', null, 'console')
    seconds(w, RULES.pay.onS + 2, inWalkway)
    expect(inc).toMatchObject({ status: 'new', rule: 'queue_in_walkway_10s', decidedAtS: null })
    // It then runs as any walkway incident does.
    decideIncident(w, inc.id, 'dispatch', 'reorganise_queue', 'console')
    replyFromStaff(w, inc.id, 'accept')
    until(w, inWalkway, () => inc.status === 'actioned')
    expect(w.checkout.layout).toBe('serpentine')
  })

  it('while the walkway incident waits, the forecast does not raise a second card', () => {
    const { w } = raised('lane')
    seconds(w, RULES.pay.onS + 2, inWalkway)
    // The queue drops back inside zone D with the forecast still high: long enough for the forecast rule's
    // on-delay, not yet long enough for the walkway incident to clear.
    expect(RULES.lane.onS + 3).toBeLessThan(RULES.pay.offS)
    seconds(w, RULES.lane.onS + 3, forecast)
    expect(incidentsOf(w).length).toBe(1)
    expect(openIncident(w, 'pay')?.status).toBe('new')
    // Once the walkway incident has cleared, a forecast that is still high is a new warning.
    seconds(w, RULES.pay.offS + RULES.lane.onS, forecast)
    expect(incidentsOf(w).map((i) => i.rule)).toEqual(['queue_in_walkway_10s', 'queue_spill_forecast'])
    expect(incidentsOf(w)[0].status).toBe('cleared')
  })

  it('a forecast already acted on keeps its incident: the walkway then raises its own', () => {
    const { w, inc } = raised('lane')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'accept')
    seconds(w, RULES.pay.onS + 2, inWalkway)
    expect(inc).toMatchObject({ rule: 'queue_spill_forecast', area: 'D', chosen: 'open_counter_3' })
    const walkway = openIncident(w, 'pay')
    expect(walkway).toMatchObject({ stage: 'pay', area: 'W', rule: 'queue_in_walkway_10s', status: 'new' })
    expect(walkway?.id).not.toBe(inc.id)
    expect(walkway?.options.find((o) => o.id === 'open_counter_3')).toMatchObject({ feasible: false, blocker: 'already_open' })
    expect(eventsOf(w, 'alert_escalated').length).toBe(0)
  })

  it('with counter 3 open and the line inside zone D there is nothing to raise', () => {
    const w = quietWorld()
    w.checkout.counters[2].state = 'open'
    w.checkout.counters[2].staffId = 'S1'
    seconds(w, RULES.lane.onS + 20, forecast)
    expect(incidentsOf(w).length).toBe(0)
  })
})

describe('watch and dismiss', () => {
  it('watch comes back to the manager after 60 s if the symptom is still there', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'watch', null, 'console')
    expect(inc.status).toBe('watching')
    expect(inc.decidedAtS).toBe(w.timeS)
    seconds(w, RULES.watchS - 1, ill('pay'))
    expect(inc.status).toBe('watching')
    seconds(w, 2, ill('pay'))
    expect(inc.status).toBe('new')
    expect(inc.decidedAtS).toBeNull()
  })

  it('watch closes the incident if the symptom went away meanwhile', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'watch', null, 'console')
    seconds(w, RULES.watchS + 1, CALM)
    expect(inc.status).toBe('cleared')
  })

  it('choosing to do nothing is a watch', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'no_action', 'console')
    expect(inc.status).toBe('watching')
    expect(w.tally.staffMoves).toBe(0)
  })

  it('dismiss ends it and keeps the rule quiet for three minutes', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dismiss', null, 'console')
    expect(inc.status).toBe('dismissed')
    seconds(w, RULES.dismissQuietS - 1, ill('pay'))
    expect(incidentsOf(w).length).toBe(1)
    seconds(w, 3, ill('pay'))
    expect(incidentsOf(w).length).toBe(2)
    expect(openIncident(w, 'pay')?.status).toBe('new')
  })

  it('records how long each first decision took', () => {
    const { w, inc } = raised('pay')
    seconds(w, 7, ill('pay'))
    decideIncident(w, inc.id, 'watch', null, 'console')
    expect(w.control.decisionS).toEqual([w.timeS - inc.raisedAtS])
    expect(w.control.decisionS[0]).toBeGreaterThanOrEqual(7)
    // Only the first decision on an incident counts.
    seconds(w, RULES.watchS + 1, ill('pay'))
    decideIncident(w, inc.id, 'dismiss', null, 'console')
    expect(w.control.decisionS.length).toBe(1)
  })
})

describe('dispatch to cleared', () => {
  it('walks the whole ladder: dispatched, accepted, actioned, verified with an outcome, cleared', () => {
    const { w, inc } = raised('fit')
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    expect(inc).toMatchObject({ status: 'dispatched', chosen: 'assign_fitting_attendant' })
    expect(inc.decidedAtS).toBe(w.timeS)
    const s = carrier(w, inc)
    expect(s).toMatchObject({ taskState: 'assigned', incidentId: inc.id, task: 'fitting' })
    expect(s.path.length).toBeGreaterThan(0)
    // The receipt is frozen at the decision: both predicted curves and the first observed sample.
    expect(inc.receipt?.predicted.length).toBeGreaterThan(20)
    expect(inc.receipt?.noAction.length).toBe(inc.receipt?.predicted.length)
    expect(inc.receipt?.actual.length).toBe(1)

    replyFromStaff(w, inc.id, 'accept')
    expect(inc.status).toBe('accepted')
    expect(s.taskState).toBe('accepted')
    until(w, ill('fit'), () => inc.status === 'actioned')
    const actionedAtS = inc.actionedAtS ?? -1
    expect(actionedAtS).toBe(w.timeS)
    expect(s.incidentId).toBeNull()
    expect(s).toMatchObject({ task: 'fitting', taskState: 'working' })

    seconds(w, RULES.verifyAfterS - 1, CALM)
    expect(inc.status).toBe('actioned')
    expect(inc.outcome).toBeNull()
    seconds(w, 2, CALM)
    // Calm for two minutes already: verified and cleared arrive on the same reading.
    expect(inc.status).toBe('cleared')
    expect(inc.clearedAtS).toBe(actionedAtS + RULES.verifyAfterS)
    expect(inc.outcome).not.toBeNull()
    // Before: the queue was at four or more for at least the on-delay. After: never.
    expect(inc.outcome?.blockedSBefore).toBeGreaterThanOrEqual(RULES.fit.onS)
    expect(inc.outcome?.blockedSAfter).toBe(0)
    expect(inc.receipt?.actual.length).toBeGreaterThan(10)
    expect(eventsOf(w, 'verified').length).toBe(1)
    expect(openIncident(w, 'fit')).toBeUndefined()
  })

  it('a verified incident stays open until the symptom has stayed away for the off-delay', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'accept')
    until(w, ill('pay'), () => inc.status === 'actioned')
    seconds(w, RULES.verifyAfterS + 1, ill('pay'))
    expect(inc.status).toBe('verified')
    expect(inc.outcome?.blockedSAfter).toBeGreaterThan(0)
    seconds(w, RULES.pay.offS - 1, CALM)
    expect(inc.status).toBe('verified')
    seconds(w, 2, CALM)
    expect(inc.status).toBe('cleared')
  })

  it('after verification the rule may raise again, but not within the re-arm pause', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'reorganise_queue', 'console')
    replyFromStaff(w, inc.id, 'accept')
    until(w, ill('pay'), () => inc.status === 'actioned')
    until(w, ill('pay'), () => inc.status === 'verified')
    seconds(w, RULES.rearmS - 2, ill('pay'))
    expect(incidentsOf(w).length).toBe(1)
    seconds(w, RULES.pay.onS + 4, ill('pay'))
    expect(incidentsOf(w).length).toBe(2)
  })

  it('an option that is not possible cannot be dispatched', () => {
    const { w, inc } = raised('pay')
    for (const s of w.staff) if (s.cashier && s.task === 'floor') s.incidentId = 'inc-other'
    seconds(w, 1, ill('pay'))
    expect(inc.options.find((o) => o.id === 'open_counter_3')).toMatchObject({ feasible: false, blocker: 'no_cashier_available' })
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    expect(inc.status).toBe('new')
    expect(inc.chosen).toBeNull()
  })

  it('ignores an unknown incident, a second decision, and replies that do not fit', () => {
    const { w, inc } = raised('fit')
    decideIncident(w, 'inc-nope-9', 'dispatch', null, 'console')
    replyFromStaff(w, 'inc-nope-9', 'accept')
    replyFromStaff(w, inc.id, 'accept')
    replyFromStaff(w, inc.id, 'confirm')
    expect(inc.status).toBe('new')
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    decideIncident(w, inc.id, 'dismiss', null, 'console')
    expect(inc.status).toBe('dispatched')
    replyFromStaff(w, inc.id, 'accept')
    // A floor verdict belongs to a floor check: on any other task it changes nothing.
    for (const reply of ['confirm', 'not_there', 'cant_tell'] as const) replyFromStaff(w, inc.id, reply)
    expect(inc.status).toBe('accepted')
    expect(w.control.falseAlerts).toBe(0)
    expect(w.control.decisionS.length).toBe(1)
  })
})

describe('stand-in phones under the manual policy', () => {
  it('by default nobody answers: the task waits for a reply and is escalated', () => {
    const { w, inc } = raised('fit')
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    seconds(w, POLICY.acceptMaxS + 2, ill('fit'))
    expect(inc.status).toBe('dispatched')
    expect(carrier(w, inc).taskState).toBe('assigned')
  })

  it('with stand-in phones the staff member accepts within the stand-in delay and sets off', () => {
    const { w, inc } = raised('fit')
    w.control.standInPhones = true
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    const sentAtS = w.timeS
    seconds(w, POLICY.acceptMinS - 2, ill('fit'))
    expect(inc.status).toBe('dispatched')
    until(w, ill('fit'), () => inc.status === 'accepted', POLICY.acceptMaxS + 2)
    expect(w.timeS - sentAtS).toBeGreaterThanOrEqual(POLICY.acceptMinS)
    expect(carrier(w, inc).taskState).toBe('accepted')
    // And the task is marked ready by the same stand-in, so the incident goes on to take effect.
    until(w, ill('fit'), () => inc.status === 'actioned', 180)
  })

  it('a phone taken back before the stand-in answers waits for the reply again', () => {
    const { w, inc } = raised('fit')
    w.control.standInPhones = true
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    seconds(w, 2, ill('fit'))
    w.control.standInPhones = false
    seconds(w, POLICY.acceptMaxS + 2, ill('fit'))
    expect(inc.status).toBe('dispatched')
    replyFromStaff(w, inc.id, 'accept')
    expect(inc.status).toBe('accepted')
  })
})

describe('ready', () => {
  it('a tap after arrival puts the action into effect at once', () => {
    const { w, inc } = raised('fit')
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    replyFromStaff(w, inc.id, 'accept')
    const s = carrier(w, inc)
    until(w, ill('fit'), () => onSite(s))
    expect(inc.status).toBe('accepted')
    // What the phone sees while it waits for the tap: there, still carrying the incident, no route left.
    expect(s).toMatchObject({ taskState: 'working', incidentId: inc.id, duty: 'setup' })
    replyFromStaff(w, inc.id, 'ready')
    expect(inc.status).toBe('actioned')
    expect(inc.actionedAtS).toBe(w.timeS)
    expect(s.incidentId).toBeNull()
    expect(eventsOf(w, 'ready').length).toBe(1)
  })

  it('a tap opens the counter without waiting for the rest of the log-in', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'accept')
    const s = carrier(w, inc)
    until(w, ill('pay'), () => onSite(s))
    expect(w.checkout.counters[2].state).toBe('opening')
    replyFromStaff(w, inc.id, 'ready')
    expect(w.checkout.counters[2]).toMatchObject({ state: 'open', staffId: s.id })
    expect(inc.status).toBe('actioned')
  })

  it('with no tap the action takes effect by itself after the grace period', () => {
    const { w, inc } = raised('fit')
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    replyFromStaff(w, inc.id, 'accept')
    const s = carrier(w, inc)
    until(w, ill('fit'), () => onSite(s))
    const arrivedS = w.timeS
    seconds(w, STAFF.readyGraceS - 2, ill('fit'))
    expect(inc.status).toBe('accepted')
    until(w, ill('fit'), () => inc.status === 'actioned', 10)
    // Arrival is seen on a whole second and the step is a quarter of one.
    const waitedS = (inc.actionedAtS ?? 0) - arrivedS
    expect(waitedS).toBeGreaterThanOrEqual(STAFF.readyGraceS - 1)
    expect(waitedS).toBeLessThanOrEqual(STAFF.readyGraceS + 1)
    expect(eventsOf(w, 'ready').length).toBe(0)
  })

  it('with no tap a counter opens after the log-in plus the grace period', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'accept')
    const s = carrier(w, inc)
    until(w, ill('pay'), () => onSite(s))
    const arrivedS = w.timeS
    until(w, ill('pay'), () => inc.status === 'actioned', 60)
    const waitedS = (inc.actionedAtS ?? 0) - arrivedS
    expect(waitedS).toBeGreaterThanOrEqual(CHECKOUT.loginS * 0.85 + STAFF.readyGraceS - 1)
    expect(waitedS).toBeLessThanOrEqual(CHECKOUT.loginS * 1.15 + STAFF.readyGraceS + 1)
  })

  it('a tap before arrival is ignored', () => {
    const { w, inc } = raised('fit')
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    replyFromStaff(w, inc.id, 'ready')
    expect(inc.status).toBe('dispatched')
    replyFromStaff(w, inc.id, 'accept')
    replyFromStaff(w, inc.id, 'ready')
    seconds(w, 2, ill('fit'))
    replyFromStaff(w, inc.id, 'ready')
    expect(inc.status).toBe('accepted')
    expect(inc.actionedAtS).toBeNull()
    expect(carrier(w, inc).taskState).not.toBe('working')
    expect(eventsOf(w, 'ready').length).toBe(0)
  })

  it('a second tap changes nothing', () => {
    const { w, inc } = raised('fit')
    decideIncident(w, inc.id, 'dispatch', 'assign_fitting_attendant', 'console')
    replyFromStaff(w, inc.id, 'accept')
    until(w, ill('fit'), () => onSite(carrier(w, inc)))
    replyFromStaff(w, inc.id, 'ready')
    const at = inc.actionedAtS
    seconds(w, 3, ill('fit'))
    replyFromStaff(w, inc.id, 'ready')
    expect(inc.actionedAtS).toBe(at)
    expect(eventsOf(w, 'ready').length).toBe(1)
  })

  it('the sign errand works the same way: on with a tap, or by itself after the grace period', () => {
    const tapped = raised('browse')
    decideIncident(tapped.w, tapped.inc.id, 'dispatch', 'redirect_to_b', 'console')
    replyFromStaff(tapped.w, tapped.inc.id, 'accept')
    const s = carrier(tapped.w, tapped.inc)
    until(tapped.w, ill('browse'), () => onSite(s))
    expect(tapped.w.sign.armed).toBe(false)
    replyFromStaff(tapped.w, tapped.inc.id, 'ready')
    expect(tapped.w.sign.armed).toBe(true)
    expect(tapped.inc.status).toBe('actioned')

    const left = raised('browse')
    decideIncident(left.w, left.inc.id, 'dispatch', 'redirect_to_b', 'console')
    replyFromStaff(left.w, left.inc.id, 'accept')
    until(left.w, ill('browse'), () => left.inc.status === 'actioned')
    expect(left.w.sign.armed).toBe(true)
    expect(eventsOf(left.w, 'ready').length).toBe(0)
  })
})

describe('stale data', () => {
  /** The symptom was seen, then the uplink went: readings age while the rule's on-delay runs out. */
  function blind(rule: RuleKey): { w: World; inc: Incident } {
    const w = quietWorld()
    seconds(w, 3, ill(rule))
    seconds(w, RULE_INFO[rule].onS, ill(rule), false)
    const inc = openIncident(w, rule)
    if (inc === undefined) throw new Error(`no ${rule} incident`)
    return { w, inc }
  }

  it('raises with the recommendation withheld: the one thing recommended is to send someone to look', () => {
    const { inc } = blind('pay')
    expect(inc.withheld).toBe(true)
    expect(inc.confidence).toBe('uncertain')
    expect(inc.options.map((o) => o.id)).toEqual(['verify_on_floor', 'open_counter_3', 'reorganise_queue', 'no_action'])
    expect(inc.options.filter((o) => o.recommended).map((o) => o.id)).toEqual(['verify_on_floor'])
    for (const o of inc.options.slice(1, 3)) expect(o).toMatchObject({ feasible: false, blocker: 'stale_data' })
    expect(inc.options[3]).toMatchObject({ id: 'no_action', feasible: true, recommended: false })
  })

  it('will not dispatch a withheld action', () => {
    const { w, inc } = blind('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    expect(inc.status).toBe('new')
  })

  it('an incident raised with data becomes withheld when the data goes, and scored again when it returns', () => {
    const { w, inc } = raised('pay')
    expect(inc.withheld).toBe(false)
    seconds(w, 5, ill('pay'), false)
    expect(inc.withheld).toBe(true)
    expect(inc.options[0].id).toBe('verify_on_floor')
    seconds(w, 3, ill('pay'))
    expect(inc.withheld).toBe(false)
    expect(inc.options.map((o) => o.id)).toEqual(['open_counter_3', 'reorganise_queue', 'no_action'])
  })

  it('confirm from the floor brings the scored options back, at no more than likely', () => {
    const { w, inc } = blind('pay')
    decideIncident(w, inc.id, 'dispatch', 'verify_on_floor', 'console')
    expect(inc).toMatchObject({ status: 'dispatched', chosen: 'verify_on_floor', receipt: null })
    const s = carrier(w, inc)
    expect(s.task).toBe('floor')
    replyFromStaff(w, inc.id, 'accept')
    seconds(w, 20, ill('pay'), false)
    replyFromStaff(w, inc.id, 'confirm')
    expect(inc).toMatchObject({ status: 'new', chosen: null, staffId: null })
    expect(s.incidentId).toBeNull()
    seconds(w, 2, ill('pay'), false)
    expect(inc.withheld).toBe(false)
    expect(inc.confidence).toBe('likely')
    expect(inc.options.map((o) => o.id)).toEqual(['open_counter_3', 'reorganise_queue', 'no_action'])
    // The confirmation does not last for ever: still blind three minutes on, the recommendation is withheld again.
    seconds(w, RULES.floorConfirmHoldsS, ill('pay'), false)
    expect(inc.withheld).toBe(true)
  })

  it('cannot tell leaves it withheld and back with the manager', () => {
    const { w, inc } = blind('pay')
    decideIncident(w, inc.id, 'dispatch', 'verify_on_floor', 'console')
    replyFromStaff(w, inc.id, 'accept')
    replyFromStaff(w, inc.id, 'cant_tell')
    seconds(w, 2, ill('pay'), false)
    expect(inc).toMatchObject({ status: 'new', withheld: true })
    expect(w.control.falseAlerts).toBe(0)
  })

  it('not there twice dismisses it as a false alert and quiets the rule', () => {
    const { w, inc } = blind('pay')
    for (let look = 0; look < 2; look++) {
      decideIncident(w, inc.id, 'dispatch', 'verify_on_floor', 'console')
      expect(inc.status).toBe('dispatched')
      replyFromStaff(w, inc.id, 'accept')
      replyFromStaff(w, inc.id, 'not_there')
      if (look === 0) {
        expect(inc.status).toBe('new')
        seconds(w, 15, ill('pay'), false)
      }
    }
    expect(inc.status).toBe('dismissed')
    expect(w.control.falseAlerts).toBe(1)
    expect(eventsOf(w, 'false_alert').length).toBe(1)
    seconds(w, 60, ill('pay'), false)
    expect(incidentsOf(w).length).toBe(1)
  })
})

describe('a task that is declined on the phone', () => {
  const STAFF_RULE = `task_not_accepted_${RULES.staff.acceptWithinS}s`

  it('goes straight back to the manager as the staff alert, without waiting out the limit', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    const first = inc.staffId
    seconds(w, 3, ill('pay'))
    replyFromStaff(w, inc.id, 'decline')
    const esc = incidentsOf(w).find((i) => i.stage === 'staff')
    if (esc === undefined) throw new Error('no staff alert')
    expect(esc).toMatchObject({ rule: STAFF_RULE, status: 'new', area: inc.area })
    expect(esc.options.map((o) => o.id)).toEqual(['open_counter_3', 'no_action'])
    // The task itself is still out, with the same person, until the manager decides.
    expect(inc).toMatchObject({ status: 'dispatched', staffId: first })
    expect(eventsOf(w, 'declined')[0].payload).toMatchObject({ incident: inc.id, role: first })
    // The manager sends it on: the next suitable person has it, the first is back on the floor.
    decideIncident(w, esc.id, 'dispatch', null, 'console')
    expect(inc.status).toBe('dispatched')
    expect(inc.staffId).not.toBe(first)
    expect(staffById(w, first)?.task).toBe('floor')
    replyFromStaff(w, inc.id, 'accept')
    expect(inc.status).toBe('accepted')
  })

  it('cannot be accepted afterwards by the person who declined it, nor by a stand-in answering for them', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'decline')
    replyFromStaff(w, inc.id, 'accept')
    expect(inc.status).toBe('dispatched')
    w.control.standInPhones = true
    seconds(w, 30, ill('pay'))
    expect(inc.status).toBe('dispatched')
    // Sent on to someone else, the stand-in answers for them as usual.
    const esc = incidentsOf(w).find((i) => i.stage === 'staff')
    if (esc === undefined) throw new Error('no staff alert')
    decideIncident(w, esc.id, 'dispatch', null, 'console')
    until(w, ill('pay'), () => inc.status !== 'dispatched', 30)
    expect(inc.status).toBe('accepted')
  })

  it('is ignored for anything but a task waiting on a phone', () => {
    const { w, inc } = raised('pay')
    replyFromStaff(w, inc.id, 'decline')
    expect(inc.status).toBe('new')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'accept')
    replyFromStaff(w, inc.id, 'decline')
    expect(inc.status).toBe('accepted')
    expect(incidentsOf(w).some((i) => i.stage === 'staff')).toBe(false)
    expect(eventsOf(w, 'declined').length).toBe(0)
  })

  it('declined twice is one staff alert, and the staff alert itself cannot be declined', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'decline')
    replyFromStaff(w, inc.id, 'decline')
    const staffAlerts = incidentsOf(w).filter((i) => i.stage === 'staff')
    expect(staffAlerts.length).toBe(1)
    expect(eventsOf(w, 'declined').length).toBe(1)
    replyFromStaff(w, staffAlerts[0].id, 'decline')
    expect(staffAlerts[0].status).toBe('new')
  })

  it('comes back to the manager as a new alert when the staff alert is dismissed: nobody is left holding a task they refused', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    const first = inc.staffId
    replyFromStaff(w, inc.id, 'decline')
    const esc = incidentsOf(w).find((i) => i.stage === 'staff')
    if (esc === undefined) throw new Error('no staff alert')
    decideIncident(w, esc.id, 'dismiss', null, 'console')
    expect(esc.status).toBe('dismissed')
    expect(inc).toMatchObject({ status: 'new', chosen: null, staffId: null })
    expect(staffById(w, first)).toMatchObject({ task: 'floor', incidentId: null })
  })

  it('says so on the task itself, from the refusal until the manager sends it on or takes it back, and at no other time', () => {
    // The phone reads this: a refused task is still 'dispatched' with the same person, and so is one merely unanswered.
    const sentOn = raised('pay')
    expect(sentOn.inc.declined).toBe(false)
    decideIncident(sentOn.w, sentOn.inc.id, 'dispatch', 'open_counter_3', 'console')
    expect(sentOn.inc.declined).toBe(false)
    replyFromStaff(sentOn.w, sentOn.inc.id, 'decline')
    expect(sentOn.inc).toMatchObject({ status: 'dispatched', declined: true })
    seconds(sentOn.w, 5, ill('pay'))
    expect(sentOn.inc.declined).toBe(true)
    const esc = incidentsOf(sentOn.w).find((i) => i.stage === 'staff')
    if (esc === undefined) throw new Error('no staff alert')
    // The staff alert is about a refusal; it is not itself refused.
    expect(esc.declined).toBe(false)
    decideIncident(sentOn.w, esc.id, 'dispatch', null, 'console')
    expect(sentOn.inc).toMatchObject({ status: 'dispatched', declined: false })
    replyFromStaff(sentOn.w, sentOn.inc.id, 'accept')
    expect(sentOn.inc).toMatchObject({ status: 'accepted', declined: false })

    const takenBack = raised('pay')
    decideIncident(takenBack.w, takenBack.inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(takenBack.w, takenBack.inc.id, 'decline')
    const alert = incidentsOf(takenBack.w).find((i) => i.stage === 'staff')
    if (alert === undefined) throw new Error('no staff alert')
    decideIncident(takenBack.w, alert.id, 'dismiss', null, 'console')
    expect(takenBack.inc).toMatchObject({ status: 'new', declined: false })

    // Not accepted in time is not refused: the same staff alert, and the task can still be accepted.
    const late = raised('pay')
    decideIncident(late.w, late.inc.id, 'dispatch', 'open_counter_3', 'console')
    seconds(late.w, RULES.staff.acceptWithinS + 1, ill('pay'))
    expect(incidentsOf(late.w).some((i) => i.stage === 'staff')).toBe(true)
    expect(late.inc).toMatchObject({ status: 'dispatched', declined: false })
  })

  it('is never still marked refused once the task is no longer out with anyone', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    replyFromStaff(w, inc.id, 'decline')
    // The queue clears by itself while the manager has not answered.
    until(w, CALM, () => inc.status !== 'dispatched' || w.timeS > 900, 900)
    for (const i of incidentsOf(w)) if (i.status !== 'dispatched') expect(i.declined).toBe(false)
  })
})

describe('a task nobody accepts', () => {
  it('escalates after the limit; dispatching the escalation sends it to the next person', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    const first = inc.staffId
    seconds(w, RULES.staff.acceptWithinS + 1, ill('pay'))
    const esc = incidentsOf(w).find((i) => i.stage === 'staff')
    if (esc === undefined) throw new Error('no escalation')
    expect(esc.rule).toBe(`task_not_accepted_${RULES.staff.acceptWithinS}s`)
    expect(esc.options.map((o) => o.id)).toEqual(['open_counter_3', 'no_action'])
    decideIncident(w, esc.id, 'dispatch', null, 'console')
    expect(esc.status).toBe('dispatched')
    expect(inc.status).toBe('dispatched')
    expect(inc.staffId).not.toBe(first)
    expect(staffById(w, first)?.task).toBe('floor')
    expect(staffById(w, inc.staffId)).toMatchObject({ task: 'counter3', taskState: 'assigned', incidentId: inc.id })
    replyFromStaff(w, inc.id, 'accept')
    seconds(w, 1, ill('pay'))
    expect(esc.status).toBe('cleared')
    expect(inc.status).toBe('accepted')
  })

  it('escalates again if the second person does not answer either, in the same record', () => {
    const { w, inc } = raised('pay')
    decideIncident(w, inc.id, 'dispatch', 'open_counter_3', 'console')
    seconds(w, RULES.staff.acceptWithinS + 1, ill('pay'))
    const esc = incidentsOf(w).find((i) => i.stage === 'staff')
    if (esc === undefined) throw new Error('no escalation')
    decideIncident(w, esc.id, 'dispatch', null, 'console')
    seconds(w, RULES.staff.acceptWithinS + 1, ill('pay'))
    expect(esc.status).toBe('new')
    expect(incidentsOf(w).filter((i) => i.stage === 'staff').length).toBe(1)
  })
})

describe('the stand-in manager and phone on a real run', () => {
  // Seed 7 under the 'omniflow' policy: the engine raises, decides, accepts and marks ready by itself.
  const sim = createStoreSim({ seed: 7, policy: 'omniflow' })
  const log: SimEvent[] = []
  let lastSeq = -1
  const arrivedS = new Map<string, number>()
  for (let t = 1; t <= 1000; t++) {
    sim.runTo(t)
    for (const e of sim.world.control.events) {
      if (e.seq <= lastSeq || (e.source !== 'console' && e.source !== 'staff-app')) continue
      log.push(e)
    }
    const events = sim.world.control.events
    if (events.length > 0) lastSeq = Math.max(lastSeq, events[events.length - 1].seq)
    for (const s of sim.world.staff) {
      if (s.incidentId !== null && onSite(s) && !arrivedS.has(s.incidentId)) arrivedS.set(s.incidentId, t)
    }
  }
  const dispatched = sim.world.control.incidents.map((i) => i.pub).filter((p) => p.chosen !== null)
  const eventFor = (type: string, id: string): SimEvent | undefined =>
    log.find((e) => e.type === type && e.payload.incident === id)

  it('acts on at least two incidents in the first 1000 s', () => {
    expect(dispatched.length).toBeGreaterThanOrEqual(2)
  })

  it('decides a few seconds after the alert, from its seeded stream', () => {
    for (const p of dispatched) {
      const tookS = (p.decidedAtS ?? 0) - p.raisedAtS
      expect(tookS).toBeGreaterThanOrEqual(POLICY.decideMinS)
      // Decisions happen on the one-second reading after the think ends.
      expect(tookS).toBeLessThanOrEqual(POLICY.decideMaxS + 1)
    }
  })

  it('accepts a little later, and marks ready about 3 s after the set-up is done', () => {
    let marked = 0
    for (const p of dispatched) {
      const accepted = eventFor('accepted', p.id)
      if (accepted === undefined) continue
      const waitedS = accepted.captureS - (p.decidedAtS ?? 0)
      expect(waitedS).toBeGreaterThanOrEqual(POLICY.acceptMinS)
      expect(waitedS).toBeLessThanOrEqual(POLICY.acceptMaxS + 1)
      const ready = eventFor('ready', p.id)
      const arrived = arrivedS.get(p.id)
      if (ready === undefined || arrived === undefined) continue
      marked++
      expect(p.actionedAtS).toBe(ready.captureS)
      // Preparing for the peak can open counter 3 as well, so it carries the cashier's log-in.
      const setupMaxS = p.chosen === 'open_counter_3' || p.chosen === 'prepare_peak' ? CHECKOUT.loginS * 1.15
        : p.chosen === 'reorganise_queue' ? CHECKOUT.queueSetupS * 1.15
          : p.chosen === 'redirect_to_b' ? SIGN.switchS : 0
      expect(ready.captureS - arrived).toBeGreaterThanOrEqual(POLICY.readyMinS - 1)
      expect(ready.captureS - arrived).toBeLessThanOrEqual(setupMaxS + POLICY.readyMaxS + 2)
    }
    expect(marked).toBeGreaterThanOrEqual(1)
  })

  it('logs nothing about any one shopper', () => {
    const text = JSON.stringify(log).toLowerCase()
    for (const banned of ['shopperid', 'personid', 'trackid', 'face', 'mac', 'gender', 'age"']) {
      expect(text).not.toContain(banned)
    }
    const types = new Set(log.map((e) => e.type))
    for (const type of ['alert_raised', 'decided', 'accepted', 'ready', 'actioned']) expect(types.has(type)).toBe(true)
  })
})
