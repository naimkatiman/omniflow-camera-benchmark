/**
 * The incident records and the small operations every part of the incident
 * logic shares: creating one, finding one, turning a scoring into the
 * options shown, and closing one. The public record (`pub`) is what the
 * snapshot hands out; `rev` is bumped on every change so the snapshot can
 * tell when its last copy is out of date.
 */
import { CANDIDATES, planAction, withdrawTask } from './actions'
import { ruleIndex, type IncidentSim, type RuleKey, type RuleSim, type ScoreSet } from './controlState'
import { logEvent } from './events'
import { cancelScore } from './rollout'
import type { ActionOption, AreaId, Confidence, Incident, IncidentStatus, StageId } from './types'
import { staffById, type World } from './world'

const OPEN: readonly IncidentStatus[] = ['new', 'watching', 'dispatched', 'accepted', 'actioned']
const NO_PREDICTION = { blockedS: 0, waitS: 0, peak: 0 }

export function isOpen(inc: IncidentSim): boolean {
  return OPEN.includes(inc.pub.status)
}

export function touch(inc: IncidentSim): void {
  inc.rev++
}

export function findIncident(w: World, id: string | null): IncidentSim | null {
  if (id === null) return null
  for (const inc of w.control.incidents) if (inc.pub.id === id) return inc
  return null
}

/** The rule an incident follows: its own, or for a staff escalation the rule of the incident it belongs to. */
export function ruleKeyOf(w: World, inc: IncidentSim): RuleKey | null {
  if (inc.rule !== 'staff') return inc.rule
  const parent = findIncident(w, inc.parentId)
  return parent === null || parent.rule === 'staff' ? null : parent.rule
}

export function ruleOf(w: World, key: RuleKey): RuleSim {
  return w.control.rules[ruleIndex(key)]
}

/** The options of an incident as scored by the roll-outs, in listing order, with the one recommendation marked. */
export function optionsFromScore(score: ScoreSet): ActionOption[] {
  return score.options.map((o) => ({
    id: o.id, feasible: o.feasible, blocker: o.blocker,
    predicted: { blockedS: o.blockedS, waitS: o.waitS, peak: o.peak },
    staffMoves: o.staffMoves, recommended: o.id === score.recommended,
  }))
}

/**
 * The options while the console cannot see the area: it will not recommend
 * moving anyone on data it does not trust. The one thing it recommends is
 * to send someone to look.
 */
export function withheldOptions(w: World, rule: RuleKey): ActionOption[] {
  const look = planAction(w, 'verify_on_floor', rule)
  const options: ActionOption[] = [{
    id: 'verify_on_floor', feasible: look.feasible, blocker: look.blocker, predicted: { ...NO_PREDICTION },
    staffMoves: 1, recommended: look.feasible,
  }]
  for (const id of CANDIDATES[rule]) {
    const none = id === 'no_action'
    options.push({
      id, feasible: none, blocker: none ? null : 'stale_data', predicted: { ...NO_PREDICTION }, staffMoves: none ? 0 : 1,
      recommended: false,
    })
  }
  return options
}

export interface NewIncident {
  stage: StageId
  area: AreaId
  rule: RuleKey | 'staff'
  ruleName: string
  onsetS: number
  confidence: Confidence
  evidence: Incident['evidence']
  options: ActionOption[]
  withheld: boolean
  score: ScoreSet | null
  parentId: string | null
}

/** Adds a new incident in status 'new' and counts it as an alert raised. */
export function addIncident(w: World, init: NewIncident): IncidentSim {
  const ctl = w.control
  const now = w.timeS
  const pub: Incident = {
    id: `inc-${init.stage}-${ctl.nextIncident++}`, stage: init.stage, area: init.area, status: 'new',
    confidence: init.confidence, rule: init.ruleName, raisedAtS: now, decidedAtS: null, actionedAtS: null,
    clearedAtS: null, onsetToAlertS: Math.max(0, now - init.onsetS), evidence: init.evidence, options: init.options,
    chosen: null, staffId: null, withheld: init.withheld, receipt: null, outcome: null,
  }
  const inc: IncidentSim = {
    pub, rule: init.rule, rev: 0, onsetS: init.onsetS, score: init.score,
    // Only a scoring started after this moment may replace what the incident was raised with.
    lastScoredS: init.score === null ? now : init.score.atS,
    autoDecideAtS: -1, autoAcceptAtS: -1, autoReadyAtS: -1, dispatchedAtS: -1, watchUntilS: -1, verifyAtS: -1, staffIds: [], notThere: 0,
    confirmedUntilS: -1, decisionLogged: false, parentId: init.parentId, escalated: false, newSinceS: now, nextActualS: -1,
  }
  ctl.incidents.push(inc)
  ctl.alertsRaised++
  return inc
}

/** Records the first explicit decision on an incident, for the decision-time median. */
export function noteDecision(w: World, inc: IncidentSim): void {
  if (inc.decisionLogged) return
  inc.decisionLogged = true
  w.control.decisionS.push(w.timeS - inc.pub.raisedAtS)
}

/** Takes the incident's task back from anyone still carrying it. */
export function releaseStaff(w: World, inc: IncidentSim): void {
  for (const id of inc.staffIds) {
    const s = staffById(w, id)
    // Someone who has since been given other work is left alone.
    if (s !== null && s.incidentId === inc.pub.id) withdrawTask(w, id)
  }
}

/** Returns an incident to the manager: nothing chosen, nobody sent. */
export function backToNew(w: World, inc: IncidentSim): void {
  const p = inc.pub
  p.status = 'new'
  p.chosen = null
  p.staffId = null
  p.decidedAtS = null
  p.receipt = null
  inc.staffIds = []
  inc.autoDecideAtS = -1
  inc.autoReadyAtS = -1
  inc.newSinceS = w.timeS
  inc.escalated = false
  touch(inc)
}

/** Ends an incident as cleared or dismissed and frees the rule that owned it. */
export function closeIncident(w: World, inc: IncidentSim, status: 'cleared' | 'dismissed'): void {
  const p = inc.pub
  releaseStaff(w, inc)
  p.status = status
  if (status === 'cleared') p.clearedAtS = w.timeS
  if (inc.rule !== 'staff') {
    const rule = ruleOf(w, inc.rule)
    if (rule.incidentId === p.id) {
      rule.incidentId = null
      rule.onsetS = -1
      cancelScore(w, inc.rule)
    }
  }
  logEvent(w, 'console', status, p.area, { incident: p.id })
  touch(inc)
}
