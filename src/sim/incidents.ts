/**
 * Incidents: raised by a rule on a sustained symptom with scored options
 * attached, decided by the manager, carried out by staff, checked against
 * what was predicted, and closed once the symptom has stayed away.
 *
 *   new -> watching -> new            (watch 60 s, still true)
 *   new -> dispatched -> accepted -> actioned -> verified -> cleared
 *   new -> dismissed                  (not a problem; the rule stays quiet a while)
 *
 * One open incident per rule, updated in place (raise.ts raises them).
 * Under the 'omniflow' policy a stand-in manager takes the recommendation
 * after a short think, and a stand-in phone accepts a little later; under
 * 'manual' both wait for decide() and staffReply(). Under 'baseline' none
 * of this runs.
 */
import { applyAction, planAction, stepReleases } from './actions'
import { ruleIndex, type IncidentSim, type RuleKey, type RuleSim } from './controlState'
import { decideEscalation, escalate, followEscalation } from './escalation'
import { logEvent } from './events'
import {
  backToNew, closeIncident, findIncident, isOpen, noteDecision, releaseStaff, ruleKeyOf, ruleOf, showScore, touch,
  withheldOptions,
} from './incidentStore'
import { growReceipt, outcomeOf, receiptAt, recordHistory } from './outcome'
import { OPTIMISER, POLICY, RULES, SERIES } from './params'
import { maybeRaise } from './raise'
import { STREAM, randRange } from './rng'
import { cancelScore, requestScore, scoringPending } from './rollout'
import {
  RULE_INFO, clearForS, confidenceOf, needsFloorVerify, ruleNameOf, seenOnFloor, tickRule, type Symptom,
} from './rules'
import { acceptTask, markReady, onSite, setupLeftS, taskInEffect } from './staff'
import type { ActionId, Decision, Policy, StaffReply } from './types'
import { staffById, type World } from './world'

function evidenceOf(inc: IncidentSim, sym: Symptom, now: number): IncidentSim['pub']['evidence'] {
  // Once the symptom is below its clear level the time it lasted stops counting.
  const sustainedS = sym.still ? now - inc.onsetS : inc.pub.evidence.sustainedS
  return { waiting: sym.waiting, blockedPct: sym.blockedPct, sustainedS }
}

/**
 * Between scorings the store moves on: an option that has stopped being
 * possible says so at once. If it was the recommendation, doing nothing
 * stands in until the options have been scored again.
 */
function recheckFeasible(w: World, inc: IncidentSim, key: RuleKey): void {
  for (const o of inc.pub.options) {
    if (!o.feasible || o.id === 'no_action') continue
    const plan = planAction(w, o.id, key)
    if (plan.feasible) continue
    o.feasible = false
    o.blocker = plan.blocker
    if (!o.recommended) continue
    o.recommended = false
    const none = inc.pub.options.find((n) => n.id === 'no_action')
    if (none !== undefined) none.recommended = true
    if (!scoringPending(w, key)) requestScore(w, key, true, 0)
  }
}

/** Keeps the options of an incident waiting for the manager current: withheld while blind, re-scored while not. */
function refreshOptions(w: World, inc: IncidentSim, rule: RuleSim, sym: Symptom): void {
  const p = inc.pub
  const now = w.timeS
  const info = RULE_INFO[rule.key]
  if (needsFloorVerify(w, rule.key) && now >= inc.confirmedUntilS) {
    if (!p.withheld) {
      p.withheld = true
      inc.score = null
      cancelScore(w, rule.key)
    }
    inc.lastScoredS = now
    p.options = withheldOptions(w, rule.key)
    p.confidence = 'uncertain'
    return
  }
  const latest = w.control.scores[ruleIndex(rule.key)]
  if (latest !== null && latest.atS > inc.lastScoredS + 1e-9) {
    inc.score = latest
    inc.lastScoredS = latest.atS
    showScore(inc, latest, rule.key)
  }
  if (inc.score === null) {
    // Data is back (or someone confirmed it on the floor) and there is no scoring yet: ask, and stay withheld until it lands.
    if (!scoringPending(w, rule.key)) requestScore(w, rule.key, true, 0)
    return
  }
  p.withheld = false
  recheckFeasible(w, inc, rule.key)
  // A verdict from the floor stands in for the data the console could not see: never more than 'likely'.
  const confirmed = now < inc.confirmedUntilS
  p.confidence = confirmed ? 'likely' : confidenceOf(sym, p.evidence.sustainedS, info.onS, false)
  // Re-scoring keeps the options current for a person who is still thinking. The stand-in decides before one could land.
  if (w.control.policy === 'omniflow') return
  const idleS = now - inc.newSinceS
  const every = idleS >= OPTIMISER.rescoreSlowAfterS ? OPTIMISER.rescoreSlowEveryS : OPTIMISER.rescoreEveryS
  if (now - inc.lastScoredS >= every && !scoringPending(w, rule.key)) requestScore(w, rule.key, false, 0)
}

/** The stand-in manager of the 'omniflow' policy: takes the recommendation after a short, seeded think. */
function standInDecides(w: World, inc: IncidentSim): void {
  const p = inc.pub
  const now = w.timeS
  // Counted from the moment the alert reached the manager, not from the first reading after it.
  if (inc.autoDecideAtS < 0) {
    inc.autoDecideAtS = inc.newSinceS + w.control.decideDelayS + randRange(w.rng, STREAM.policy, POLICY.decideMinS, POLICY.decideMaxS)
  }
  if (now < inc.autoDecideAtS) return
  // Once data returned or a floor check confirmed the alert, wait for the fresh rollout scoring instead of re-sending verify_on_floor.
  if (inc.score === null && inc.rule !== 'staff' && (now < inc.confirmedUntilS || !needsFloorVerify(w, inc.rule)) && scoringPending(w, inc.rule)) return
  const recommended = p.options.find((o) => o.recommended)
  if (recommended === undefined) {
    // Nothing to take yet: wait for the scoring if one is coming, otherwise keep an eye on it.
    if (inc.rule !== 'staff' && scoringPending(w, inc.rule)) return
    decideIncident(w, p.id, 'watch', null, 'policy')
    return
  }
  if (recommended.id === 'no_action') decideIncident(w, p.id, 'watch', null, 'policy')
  else decideIncident(w, p.id, 'dispatch', recommended.id, 'policy')
}

/** The stand-in phone: marks the task ready a moment after everyone is on site and set up. */
function standInMarksReady(w: World, inc: IncidentSim): void {
  const p = inc.pub
  const now = w.timeS
  let setupS = 0
  for (const id of inc.staffIds) {
    const s = staffById(w, id)
    if (s === null || s.incidentId !== p.id) continue
    if (!onSite(s)) return
    setupS = Math.max(setupS, setupLeftS(s))
  }
  if (inc.autoReadyAtS < 0) {
    inc.autoReadyAtS = now + setupS + randRange(w.rng, STREAM.policy, POLICY.readyMinS, POLICY.readyMaxS)
  } else if (now >= inc.autoReadyAtS) replyFromStaff(w, p.id, 'ready')
}

/** True once everyone sent has arrived and what they were sent to do is in effect. */
function inEffect(w: World, inc: IncidentSim): boolean {
  const p = inc.pub
  for (const id of inc.staffIds) {
    const s = staffById(w, id)
    if (s === null) continue
    if (p.chosen === 'redirect_to_b') {
      // An errand is done when the person has let go of it.
      if (s.incidentId === p.id) return false
    } else if (s.incidentId !== p.id || !taskInEffect(w, s)) return false
  }
  return true
}

function markActioned(w: World, inc: IncidentSim): void {
  const p = inc.pub
  p.status = 'actioned'
  p.actionedAtS = w.timeS
  inc.verifyAtS = w.timeS + RULES.verifyAfterS
  // They are no longer on their way to anything: they are doing the job.
  for (const id of inc.staffIds) {
    const s = staffById(w, id)
    if (s !== null && s.incidentId === p.id) s.incidentId = null
  }
  logEvent(w, 'console', 'actioned', p.area, { incident: p.id, action: p.chosen ?? 'no_action' })
}

function markVerified(w: World, inc: IncidentSim, rule: RuleSim): void {
  const p = inc.pub
  const out = outcomeOf(w, rule.key, p.actionedAtS ?? w.timeS)
  p.outcome = out
  p.status = 'verified'
  // The rule is free again: if the symptom is still there it may raise a fresh incident after a pause.
  rule.incidentId = null
  rule.onsetS = -1
  rule.quietUntilS = w.timeS + RULES.rearmS
  logEvent(w, 'console', 'verified', p.area, {
    incident: p.id, blockedBeforeS: out.blockedSBefore, blockedAfterS: out.blockedSAfter,
    peakBefore: out.peakBefore, peakAfter: out.peakAfter, improved: out.improved,
  })
}

/** One sensor tick in the life of a rule's open incident. */
function follow(w: World, inc: IncidentSim, rule: RuleSim, sym: Symptom): void {
  const p = inc.pub
  const now = w.timeS
  const info = RULE_INFO[rule.key]
  const omniflow = w.control.policy === 'omniflow'
  /** Whether simulated staff answer their own phones: always under omniflow, under manual only when handed to them. */
  const phones = omniflow || w.control.standInPhones
  p.evidence = evidenceOf(inc, sym, now)
  touch(inc)
  switch (p.status) {
    case 'new':
      if (clearForS(w, rule) >= info.offS) {
        closeIncident(w, inc, 'cleared')
        return
      }
      // The early checkout alert is named for what it warns of now: the walkway, or the wait.
      p.rule = ruleNameOf(w, rule.key, p.rule)
      refreshOptions(w, inc, rule, sym)
      if (omniflow) standInDecides(w, inc)
      return
    case 'watching':
      if (now < inc.watchUntilS) return
      if (rule.clearSinceS < 0) backToNew(w, inc)
      else closeIncident(w, inc, 'cleared')
      return
    case 'dispatched':
      if (phones && !p.declined) {
        // Under manual the delay is drawn when the stand-in first holds the phone, which may be after the dispatch.
        if (inc.autoAcceptAtS < 0) inc.autoAcceptAtS = now + randRange(w.rng, STREAM.policy, POLICY.acceptMinS, POLICY.acceptMaxS)
        else if (now >= inc.autoAcceptAtS) replyFromStaff(w, p.id, 'accept')
      } else if (!inc.escalated && now - inc.dispatchedAtS >= RULES.staff.acceptWithinS) escalate(w, inc)
      return
    case 'accepted':
      if (p.chosen === 'verify_on_floor') {
        // The stand-in phone answers with what is really there once the look is over.
        const looked = inc.staffIds.every((id) => staffById(w, id)?.incidentId !== p.id)
        if (phones && looked) replyFromStaff(w, p.id, seenOnFloor(w, rule.key) ? 'confirm' : 'not_there')
      } else if (inEffect(w, inc)) markActioned(w, inc)
      else if (phones) standInMarksReady(w, inc)
      return
    case 'actioned':
      if (now >= inc.verifyAtS) markVerified(w, inc, rule)
      return
    default:
      return
  }
}

/** Incidents the rules no longer own: verified ones waiting to clear, staff escalations, and growing receipts. */
function followOthers(w: World): void {
  const now = w.timeS
  for (const inc of w.control.incidents) {
    const p = inc.pub
    if (inc.rule === 'staff') {
      if (isOpen(inc)) followEscalation(w, inc)
      continue
    }
    if (p.status === 'verified' && clearForS(w, ruleOf(w, inc.rule)) >= RULE_INFO[inc.rule].offS) {
      p.status = 'cleared'
      p.clearedAtS = now
      logEvent(w, 'console', 'cleared', p.area, { incident: p.id })
      touch(inc)
    }
    if (p.receipt !== null && p.status !== 'cleared' && p.status !== 'dismissed' && now >= inc.nextActualS - 1e-9) {
      inc.nextActualS += SERIES.everyS
      if (growReceipt(w, inc.rule, p.receipt)) touch(inc)
    }
  }
}

/** Rules, incidents, the stand-ins and the return of staff to the floor. Once per sensor tick, after the forecasts. */
export function tickIncidents(w: World): void {
  recordHistory(w)
  for (const rule of w.control.rules) {
    const sym = tickRule(w, rule)
    const inc = findIncident(w, rule.incidentId)
    if (inc === null) {
      rule.incidentId = null
      maybeRaise(w, rule, sym)
    } else follow(w, inc, rule, sym)
  }
  followOthers(w)
  stepReleases(w)
}

/** The manager's decision on an incident that is waiting for one. Anything else is ignored. */
export function decideIncident(
  w: World, incidentId: string, decision: Decision, action: ActionId | null, source: 'console' | 'policy',
): void {
  const inc = findIncident(w, incidentId)
  if (inc === null) return
  const p = inc.pub
  if (p.status !== 'new' && p.status !== 'watching') return
  if (inc.rule === 'staff') {
    decideEscalation(w, inc, decision)
    return
  }
  const rule = ruleOf(w, inc.rule)
  const now = w.timeS
  if (decision === 'dismiss') {
    noteDecision(w, inc)
    logEvent(w, 'console', 'decided', p.area, { incident: p.id, decision, by: source })
    closeIncident(w, inc, 'dismissed')
    rule.quietUntilS = now + RULES.dismissQuietS
    return
  }
  const chosen = action ?? p.options.find((o) => o.recommended)?.id ?? null
  if (decision === 'watch' || chosen === 'no_action') {
    noteDecision(w, inc)
    p.status = 'watching'
    p.decidedAtS = now
    inc.watchUntilS = now + RULES.watchS
    logEvent(w, 'console', 'decided', p.area, { incident: p.id, decision: 'watch', by: source })
    touch(inc)
    return
  }
  const option = p.options.find((o) => o.id === chosen)
  if (chosen === null || option === undefined || !option.feasible) return
  const sent = applyAction(w, chosen, inc.rule, p.id, false)
  if (sent.length === 0) {
    // The store moved on since the options were scored: say why, and score again.
    option.feasible = false
    option.blocker = planAction(w, chosen, inc.rule).blocker ?? 'no_staff_available'
    option.recommended = false
    if (!p.withheld) requestScore(w, inc.rule, true, 0)
    touch(inc)
    return
  }
  noteDecision(w, inc)
  p.status = 'dispatched'
  p.chosen = chosen
  p.decidedAtS = now
  p.staffId = sent[0]
  inc.staffIds = sent
  inc.dispatchedAtS = now
  inc.escalated = false
  p.declined = false
  inc.autoReadyAtS = -1
  p.receipt = chosen === 'verify_on_floor' ? null : receiptAt(w, inc.rule, inc.score, chosen)
  inc.nextActualS = now + SERIES.everyS
  inc.autoAcceptAtS = w.control.policy === 'omniflow'
    ? now + randRange(w.rng, STREAM.policy, POLICY.acceptMinS, POLICY.acceptMaxS)
    : -1
  cancelScore(w, inc.rule)
  logEvent(w, 'console', 'decided', p.area, { incident: p.id, decision: 'dispatch', action: chosen, role: sent[0], by: source })
  touch(inc)
}

/** A floor verdict on a verify_on_floor request. */
function floorVerdict(w: World, inc: IncidentSim, reply: 'confirm' | 'not_there' | 'cant_tell'): void {
  const p = inc.pub
  const key = ruleKeyOf(w, inc)
  if (key === null) return
  const now = w.timeS
  releaseStaff(w, inc)
  logEvent(w, 'staff-app', 'floor_verdict', p.area, { incident: p.id, verdict: reply, role: p.staffId ?? '' })
  if (reply === 'not_there') {
    inc.notThere++
    if (inc.notThere >= 2) {
      // Two people looked and saw nothing: the alert was false.
      w.control.falseAlerts++
      logEvent(w, 'console', 'false_alert', p.area, { incident: p.id, rule: p.rule })
      closeIncident(w, inc, 'dismissed')
      ruleOf(w, key).quietUntilS = now + RULES.dismissQuietS
      return
    }
  } else if (reply === 'confirm') {
    inc.confirmedUntilS = now + RULES.floorConfirmHoldsS
    inc.lastScoredS = now - 1e-3
  }
  backToNew(w, inc)
}

/**
 * A reply from a staff phone. 'accept' takes a dispatched task and the
 * person sets off; 'ready', once they are there, puts it into effect at
 * once (without it the task takes effect by itself after a short grace);
 * the three floor verdicts answer a verify_on_floor request. A reply that
 * does not fit the incident's state is ignored.
 */
export function replyFromStaff(w: World, incidentId: string, reply: StaffReply): void {
  const inc = findIncident(w, incidentId)
  if (inc === null) return
  const p = inc.pub
  if (reply === 'decline') {
    // Only a task still waiting on the phone can be declined. It goes back to the manager now, not after the limit.
    if (p.status !== 'dispatched' || inc.rule === 'staff' || p.declined) return
    p.declined = true
    logEvent(w, 'staff-app', 'declined', p.area, { incident: p.id, role: p.staffId ?? '' })
    escalate(w, inc)
    touch(inc)
    return
  }
  if (reply === 'accept') {
    if (p.status !== 'dispatched' || inc.rule === 'staff' || p.declined) return
    for (const id of inc.staffIds) acceptTask(w, id)
    p.status = 'accepted'
    logEvent(w, 'staff-app', 'accepted', p.area, { incident: p.id, role: p.staffId ?? '' })
    touch(inc)
    return
  }
  if (reply === 'ready') {
    if (p.status !== 'accepted' || p.chosen === 'verify_on_floor' || inc.rule === 'staff') return
    let marked = false
    for (const id of inc.staffIds) {
      const s = staffById(w, id)
      if (s !== null && s.incidentId === p.id && markReady(w, id)) marked = true
    }
    // Before anyone has arrived there is nothing to mark.
    if (!marked) return
    logEvent(w, 'staff-app', 'ready', p.area, { incident: p.id, role: p.staffId ?? '' })
    if (inEffect(w, inc)) markActioned(w, inc)
    touch(inc)
    return
  }
  if (p.chosen !== 'verify_on_floor' || (p.status !== 'dispatched' && p.status !== 'accepted')) return
  floorVerdict(w, inc, reply)
}

/** Changes the policy mid-run. Open incidents stay as they are; under 'baseline' nothing follows them any more. */
export function switchPolicy(w: World, policy: Policy): void {
  const ctl = w.control
  if (ctl.policy === policy) return
  ctl.policy = policy
  if (policy === 'baseline') {
    ctl.job = null
    ctl.want.fill(null)
  }
  logEvent(w, 'console', 'policy', 'store', { policy })
}
