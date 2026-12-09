/**
 * Raising an alert. A rule with no open incident has its options scored
 * while its on-delay runs out, and raises once the delay is over, the
 * symptom is showing and the scoring has landed. When the console cannot
 * see the area the alert still goes out, with the recommendation withheld.
 *
 * The checkout has two rules for one trouble: the queue forecast to reach
 * the walkway, and the queue standing in it. They share one incident while
 * nobody has answered: a forecast still waiting for the manager becomes the
 * walkway incident in place instead of a second card being raised.
 */
import { CANDIDATES, planAction } from './actions'
import { ruleIndex, type IncidentSim, type RuleKey, type RuleSim, type ScoreSet } from './controlState'
import { appendEvent, logEvent } from './events'
import { addIncident, findIncident, optionsFromScore, ruleOf, showScore, touch, withheldOptions } from './incidentStore'
import { OPTIMISER } from './params'
import { cancelScore, requestScore, scoringPending } from './rollout'
import { RULE_INFO, confidenceOf, needsFloorVerify, ruleNameOf, type Symptom } from './rules'
import type { World } from './world'

/** Blockers that mean the response is already in place or does not apply yet, as opposed to nobody being free. */
const NOTHING_TO_DO: readonly string[] = ['already_open', 'already_active', 'not_in_walkway']

/** False when none of a rule's actions has anything left to do (counter open, sign on, attendant posted). */
function somethingToOffer(w: World, key: RuleKey): boolean {
  for (const action of CANDIDATES[key]) {
    if (action === 'no_action') continue
    const blocker = planAction(w, action, key).blocker
    if (blocker === null || !NOTHING_TO_DO.includes(blocker)) return true
  }
  return false
}

/** A rule's open incident, if it is still waiting for the manager. */
function waitingOn(w: World, key: RuleKey): IncidentSim | null {
  const inc = findIncident(w, ruleOf(w, key).incidentId)
  if (inc === null) return null
  return inc.pub.status === 'new' || inc.pub.status === 'watching' ? inc : null
}

/** The walkway alert also records when the obstruction began, for the obstruction-to-alert time. */
function noteObstruction(w: World, rule: RuleSim, incidentId: string, sym: Symptom): void {
  const ctl = w.control
  ctl.onsetToAlertS.push(w.timeS - rule.onsetS)
  appendEvent(w, {
    seq: ctl.net.seq++, captureS: rule.onsetS, arriveS: w.timeS, source: 'console', type: 'obstruction_onset',
    area: RULE_INFO[rule.key].area, payload: { incident: incidentId, waiting: sym.waiting }, simulated: true,
  })
}

/**
 * The queue now stands in the walkway and the warning that it would is
 * still unanswered: the same incident carries on as the walkway incident.
 * It keeps its id and the time it was first raised; rule, area, evidence
 * and options are those of the walkway rule from here on.
 */
function becomeWalkway(w: World, inc: IncidentSim, rule: RuleSim, sym: Symptom, score: ScoreSet | null): void {
  const info = RULE_INFO[rule.key]
  const p = inc.pub
  const now = w.timeS
  const from = p.rule
  const forecast = ruleOf(w, 'lane')
  forecast.incidentId = null
  forecast.onsetS = -1
  cancelScore(w, 'lane')
  const sustainedS = now - rule.onsetS
  inc.rule = rule.key
  inc.onsetS = rule.onsetS
  inc.score = score
  inc.lastScoredS = score === null ? now : score.atS
  // Back with the manager as a fresh question: a watch that was running no longer applies.
  inc.newSinceS = now
  inc.autoDecideAtS = -1
  p.status = 'new'
  p.decidedAtS = null
  p.rule = info.name
  p.area = info.area
  p.confidence = confidenceOf(sym, sustainedS, info.onS, score === null)
  p.evidence = { waiting: sym.waiting, blockedPct: sym.blockedPct, sustainedS }
  if (score === null) p.options = withheldOptions(w, rule.key)
  else showScore(inc, score, rule.key)
  p.withheld = score === null
  p.onsetToAlertS = sustainedS
  rule.incidentId = p.id
  noteObstruction(w, rule, p.id, sym)
  logEvent(w, 'console', 'alert_escalated', info.area, {
    incident: p.id, rule: info.name, from, waiting: sym.waiting, sustainedS, withheld: p.withheld,
  })
  touch(inc)
}

function raise(w: World, rule: RuleSim, sym: Symptom, stale: boolean): void {
  const info = RULE_INFO[rule.key]
  const score = stale ? null : w.control.scores[ruleIndex(rule.key)]
  const forecast = rule.key === 'pay' ? waitingOn(w, 'lane') : null
  if (forecast !== null) {
    becomeWalkway(w, forecast, rule, sym, score)
    return
  }
  const sustainedS = w.timeS - rule.onsetS
  const inc = addIncident(w, {
    stage: info.stage, area: info.area, rule: rule.key, ruleName: ruleNameOf(w, rule.key), onsetS: rule.onsetS,
    confidence: confidenceOf(sym, sustainedS, info.onS, score === null),
    evidence: { waiting: sym.waiting, blockedPct: sym.blockedPct, sustainedS },
    options: score === null ? withheldOptions(w, rule.key) : optionsFromScore(score, rule.key),
    compare: score === null ? 'blockedS' : score.compare, withheld: score === null, score, parentId: null,
  })
  rule.incidentId = inc.pub.id
  if (rule.key === 'pay') noteObstruction(w, rule, inc.pub.id, sym)
  logEvent(w, 'console', 'alert_raised', info.area, {
    incident: inc.pub.id, rule: inc.pub.rule, waiting: sym.waiting, sustainedS, withheld: inc.pub.withheld,
  })
}

/** A rule with no open incident: score the options as the on-delay runs out, then raise. Once per sensor tick. */
export function maybeRaise(w: World, rule: RuleSim, sym: Symptom): void {
  const now = w.timeS
  // A scoring already under way is left to finish when the symptom drops out: it is usually back within seconds.
  if (rule.onsetS < 0 || now < rule.quietUntilS) return
  // While the walkway incident waits for the manager the forecast has nothing to add: it is the same trouble.
  if (rule.key === 'lane' && waitingOn(w, 'pay') !== null) return
  const info = RULE_INFO[rule.key]
  const sustainedS = now - rule.onsetS
  if (needsFloorVerify(w, rule.key)) {
    // Blind or no uplink room for live verification video: raise with recommendation withheld until checked on the floor.
    if (sustainedS >= info.onS && sym.on) raise(w, rule, sym, true)
    return
  }
  // An alert comes with an action attached: when every response is already in place there is nothing to raise.
  if (!somethingToOffer(w, rule.key)) return
  const score = w.control.scores[ruleIndex(rule.key)]
  const fresh = score !== null && now - score.atS <= OPTIMISER.freshForS
  if (!fresh) {
    if (sustainedS >= info.onS - OPTIMISER.leadS && !scoringPending(w, rule.key)) {
      requestScore(w, rule.key, true, Math.max(0, info.onS - sustainedS))
    }
    return
  }
  // An alert goes out with an action that is predicted to help. When nothing beats doing nothing there is nothing to
  // raise: the options are scored again once this scoring has aged, for as long as the symptom lasts.
  if (score.recommended === 'no_action') return
  // The grace period bridges a drop-out, but an alert only goes out on a reading that shows the symptom.
  if (sustainedS < info.onS || !sym.on) return
  if (!planAction(w, score.recommended, rule.key).feasible) {
    // The store moved on while the options were scored and the recommendation can no longer be taken: score again.
    if (!scoringPending(w, rule.key)) requestScore(w, rule.key, true, 0)
    return
  }
  raise(w, rule, sym, false)
}
