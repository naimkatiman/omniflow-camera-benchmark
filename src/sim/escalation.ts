/**
 * The staff stage: a task that was sent and not accepted within the limit
 * escalates to the manager as its own incident, with one action attached:
 * send the same task to the next suitable person. It closes by itself as
 * soon as someone accepts the task it is about.
 */
import { applyAction, planResend } from './actions'
import type { IncidentSim } from './controlState'
import { logEvent } from './events'
import {
  addIncident, backToNew, closeIncident, findIncident, isOpen, noteDecision, releaseStaff, touch,
} from './incidentStore'
import { RULES } from './params'
import { STAFF_RULE_NAME } from './rules'
import type { ActionId, ActionOption, Decision } from './types'
import type { World } from './world'

const NO_PREDICTION = { blockedS: 0, waitS: 0, peak: 0 }

function resendOptions(w: World, parent: IncidentSim): ActionOption[] {
  const action: ActionId = parent.pub.chosen ?? 'no_action'
  const plan = planResend(w, action, parent.pub.staffId)
  return [
    {
      id: action, feasible: plan.feasible, blocker: plan.blocker, predicted: { ...NO_PREDICTION }, staffMoves: 1,
      recommended: plan.feasible, noGain: null,
    },
    {
      id: 'no_action', feasible: true, blocker: null, predicted: { ...NO_PREDICTION }, staffMoves: 0,
      recommended: !plan.feasible, noGain: null,
    },
  ]
}

function openEscalationFor(w: World, parent: IncidentSim): IncidentSim | null {
  for (const inc of w.control.incidents) {
    if (inc.rule === 'staff' && isOpen(inc) && inc.pub.area === parent.pub.area) return inc
  }
  return null
}

/** Raises (or re-raises in place) the staff incident for a task still waiting on a phone. */
export function escalate(w: World, parent: IncidentSim): void {
  const waitedS = w.timeS - parent.dispatchedAtS
  const existing = openEscalationFor(w, parent)
  if (existing !== null) {
    // One open staff incident per area: the same record goes back to the manager.
    if (existing.parentId !== parent.pub.id || existing.pub.status !== 'dispatched') return
    existing.pub.status = 'new'
    existing.pub.chosen = null
    existing.pub.decidedAtS = null
    existing.newSinceS = w.timeS
    parent.escalated = true
    touch(existing)
    return
  }
  parent.escalated = true
  const inc = addIncident(w, {
    stage: 'staff', area: parent.pub.area, rule: 'staff', ruleName: STAFF_RULE_NAME, onsetS: parent.dispatchedAtS,
    confidence: 'high',
    evidence: { waiting: parent.staffIds.length, blockedPct: parent.pub.evidence.blockedPct, sustainedS: waitedS },
    options: resendOptions(w, parent), compare: 'blockedS', withheld: false, score: null, parentId: parent.pub.id,
  })
  logEvent(w, 'console', 'escalated', parent.pub.area, {
    incident: inc.pub.id, task: parent.pub.id, rule: STAFF_RULE_NAME, sustainedS: waitedS,
  })
}

/** Keeps a staff incident in step with the task it is about. Once per sensor tick. */
export function followEscalation(w: World, inc: IncidentSim): void {
  const parent = findIncident(w, inc.parentId)
  if (parent === null || parent.pub.status !== 'dispatched') {
    // Accepted, or the incident it belonged to has ended: nothing left to chase.
    closeIncident(w, inc, 'cleared')
    return
  }
  const p = inc.pub
  p.evidence = { ...p.evidence, sustainedS: w.timeS - inc.onsetS }
  if (p.status === 'new') {
    p.options = resendOptions(w, parent)
    // The stand-in manager re-sends at once: the delay has already been 60 s.
    if (w.control.policy === 'omniflow') decideEscalation(w, inc, 'dispatch')
  } else if (p.status === 'watching' && w.timeS >= inc.watchUntilS) {
    p.status = 'new'
    p.decidedAtS = null
    inc.newSinceS = w.timeS
  }
  touch(inc)
}

/** The manager's answer to a staff incident. Dispatch takes the task back and sends it to the next suitable person. */
export function decideEscalation(w: World, inc: IncidentSim, decision: Decision): void {
  const p = inc.pub
  const parent = findIncident(w, inc.parentId)
  if (decision === 'dismiss') {
    noteDecision(w, inc)
    closeIncident(w, inc, 'dismissed')
    // Refused and not sent on: the task comes back to the manager, and the person who refused it is let go.
    if (parent !== null && parent.pub.declined && parent.pub.status === 'dispatched') {
      releaseStaff(w, parent)
      backToNew(w, parent)
    }
    return
  }
  if (parent === null || parent.rule === 'staff' || parent.pub.chosen === null) return
  const resend = p.options.find((o) => o.id === parent.pub.chosen)
  if (decision === 'watch' || resend === undefined || !resend.feasible) {
    noteDecision(w, inc)
    p.status = 'watching'
    p.decidedAtS = w.timeS
    inc.watchUntilS = w.timeS + RULES.watchS
    logEvent(w, 'console', 'decided', p.area, { incident: p.id, decision: 'watch' })
    touch(inc)
    return
  }
  const previous = parent.pub.staffId
  releaseStaff(w, parent)
  let sent = applyAction(w, parent.pub.chosen, parent.rule, parent.pub.id, false, previous)
  // The other person may have been taken in the meantime: the task then goes back to whoever can take it.
  if (sent.length === 0) sent = applyAction(w, parent.pub.chosen, parent.rule, parent.pub.id, false)
  if (sent.length === 0) {
    backToNew(w, parent)
    closeIncident(w, inc, 'cleared')
    return
  }
  noteDecision(w, inc)
  parent.staffIds = sent
  parent.pub.staffId = sent[0]
  parent.dispatchedAtS = w.timeS
  parent.escalated = false
  parent.pub.declined = false
  parent.autoAcceptAtS = -1
  touch(parent)
  p.status = 'dispatched'
  p.chosen = parent.pub.chosen
  p.staffId = sent[0]
  p.decidedAtS = w.timeS
  logEvent(w, 'console', 'decided', p.area, {
    incident: p.id, decision: 'dispatch', action: parent.pub.chosen, role: sent[0],
  })
  touch(inc)
}
