/**
 * The optimiser's what-if runs. To score an incident's options the store is
 * copied and the copies are run five minutes ahead: one with nothing done
 * (the trunk), and one per feasible action, branched off the trunk at the
 * moment the action would be decided and accepted, with the staff walking
 * there and setting up exactly as they would in the store. The copies keep
 * the store's random streams, so all of them meet the same shoppers and
 * differ only in the action taken.
 *
 * A roll-out is about 1,200 store steps per copy, far too much for one
 * frame. The work is therefore cut into slices: every live step advances
 * the copies by a fixed number of steps, and the result is published when
 * the last copy reaches the horizon.
 */
import { acceptAllWaiting, applyAction, CANDIDATES, planAction } from './actions'
import { cloneStore } from './cloneStore'
import {
  RULE_KEYS, ruleIndex, type Fork, type Job, type JobRule, type Probe, type RuleKey, type Scored, type ScoreSet,
} from './controlState'
import { stepStore } from './engine'
import { DT_S, OPTIMISER, RULES, SERIES } from './params'
import { storeMetric } from './rules'
import type { ActionId, Measure } from './types'
import { ZONE_A, type World } from './world'

/** The rule's running symptom counter in a store, where the store keeps one. */
function symptomCounter(w: World, rule: RuleKey): number {
  if (rule === 'browse') return w.zones.overCapS[ZONE_A]
  if (rule === 'fit') return 0
  return w.walkway.blockedS
}

function peakMetric(w: World, rule: RuleKey): number {
  return rule === 'fit' ? w.fitting.queue.length : storeMetric(w, rule)
}

export function startProbe(w: World, rule: RuleKey): Probe {
  return {
    baseS: symptomCounter(w, rule), symptomS: 0, peak: peakMetric(w, rule),
    paidFrom: w.checkout.waits.length, fitSumFrom: w.fitting.waitSumS, fitCountFrom: w.fitting.waitCount,
    curve: [storeMetric(w, rule)], nextSampleS: w.timeS + SERIES.everyS,
  }
}

/** Reads one step of a roll-out world into a probe. */
export function probeStep(w: World, p: Probe, rule: RuleKey): void {
  if (rule === 'fit' && w.fitting.queue.length >= RULES.fit.queueAt) p.symptomS += DT_S
  const m = peakMetric(w, rule)
  if (m > p.peak) p.peak = m
  if (w.timeS >= p.nextSampleS - 1e-9) {
    p.curve.push(storeMetric(w, rule))
    p.nextSampleS += SERIES.everyS
  }
}

/** Average wait over the roll-out: everyone who got through, plus how long those still queueing have stood so far. */
function averageWait(w: World, p: Probe, rule: RuleKey): number {
  if (rule === 'browse') return 0
  let sum = 0
  let n = 0
  if (rule === 'fit') {
    sum = w.fitting.waitSumS - p.fitSumFrom
    n = w.fitting.waitCount - p.fitCountFrom
  } else {
    const waits = w.checkout.waits
    for (let i = p.paidFrom; i < waits.length; i++) sum += waits[i]
    n = waits.length - p.paidFrom
  }
  const queue = rule === 'fit' ? w.fitting.queue : w.checkout.queue
  for (const id of queue) {
    const s = w.shoppers.find((m) => m.id === id)
    if (s === undefined) continue
    sum += w.timeS - s.waitFromS
    n++
  }
  return n > 0 ? sum / n : 0
}

function outcome(w: World, p: Probe, rule: RuleKey, fork: Pick<Fork, 'action' | 'feasible' | 'blocker' | 'staffMoves'>): Scored {
  const blockedS = rule === 'fit' ? p.symptomS : symptomCounter(w, rule) - p.baseS
  return {
    id: fork.action, feasible: fork.feasible, blocker: fork.blocker, staffMoves: fork.staffMoves,
    blockedS: Math.round(blockedS), waitS: Math.round(averageWait(w, p, rule)), peak: p.peak, curve: p.curve.slice(),
  }
}

/** One number for how bad an outcome is: obstructed seconds, plus weighted average wait and peak. */
export function costOf(s: Pick<Scored, 'blockedS' | 'waitS' | 'peak'>): number {
  return s.blockedS + OPTIMISER.waitWeight * s.waitS + OPTIMISER.peakWeight * s.peak
}

/**
 * Picks the one recommendation: the feasible action with the largest gain
 * over doing nothing per staff move. Doing nothing is recommended only when
 * no feasible action beats it by a real margin.
 */
export function recommend(options: readonly Scored[]): ActionId {
  const none = options.find((o) => o.id === 'no_action')
  if (none === undefined) return 'no_action'
  const base = costOf(none)
  let best: ActionId = 'no_action'
  let bestValue = 0
  for (const o of options) {
    if (!o.feasible || o.id === 'no_action') continue
    const gain = base - costOf(o)
    if (gain < OPTIMISER.minGain) continue
    const value = gain / Math.max(1, o.staffMoves)
    if (value > bestValue) {
      bestValue = value
      best = o.id
    }
  }
  return best
}

const MEASURES: readonly Measure[] = ['blockedS', 'waitS', 'peak']
/** What a unit of each number costs: the weights of costOf. */
const WEIGHT: Record<Measure, number> = { blockedS: 1, waitS: OPTIMISER.waitWeight, peak: OPTIMISER.peakWeight }

/**
 * The number an alert's options are listed by: the one that carries most of
 * the recommendation's gain over doing nothing, at the optimiser's own
 * weights. A queue that stays long with or without an attendant is no way
 * to compare the two; the wait is. With nothing recommended it is the
 * symptom time.
 */
export function compareBy(options: readonly Scored[], recommended: ActionId): Measure {
  const none = options.find((o) => o.id === 'no_action')
  const best = options.find((o) => o.id === recommended)
  let by: Measure = 'blockedS'
  if (none === undefined || best === undefined || recommended === 'no_action') return by
  let most = 0
  for (const m of MEASURES) {
    const gain = (none[m] - best[m]) * WEIGHT[m]
    if (gain > most) {
      most = gain
      by = m
    }
  }
  return by
}

function publish(w: World, job: Job, jr: JobRule): void {
  const trunk = outcome(job.trunk, jr.probe, jr.rule, { action: 'no_action', feasible: true, blocker: null, staffMoves: 0 })
  const options: Scored[] = jr.forks.map((f) => {
    // An action that cannot be taken changes nothing: it is shown with the no-action outcome and its blocker.
    if (f.world === null || f.probe === null) return { ...trunk, id: f.action, feasible: f.feasible, blocker: f.blocker, staffMoves: f.staffMoves }
    return outcome(f.world, f.probe, jr.rule, f)
  })
  options.push(trunk)
  const recommended = recommend(options)
  const set: ScoreSet = { atS: job.startedS, options, recommended, compare: compareBy(options, recommended) }
  w.control.scores[ruleIndex(jr.rule)] = set
  jr.published = true
  for (const f of jr.forks) f.world = null
}

function cloneProbe(p: Probe): Probe {
  return { ...p, curve: p.curve.slice() }
}

/**
 * Branches the next action that is due off the trunk as it stands now.
 * One per call, because copying a store is the costly part. Returns true if
 * a branch was made (or found impossible), false when none is due.
 */
function branchNext(job: Job): boolean {
  for (const jr of job.rules) {
    if (jr.published || jr.forked || job.trunk.timeS < jr.forkAtS - 1e-9) continue
    for (const f of jr.forks) {
      if (f.done || f.world !== null) continue
      const world = cloneStore(job.trunk)
      // A staff arrival delay is part of every option: the walk and the set-up happen inside the copy.
      if (applyAction(world, f.action, jr.rule, null, true).length === 0) {
        // No longer possible by the time it would be taken: it then changes nothing.
        f.done = true
      } else {
        f.world = world
        f.probe = cloneProbe(jr.probe)
      }
      return true
    }
    jr.forked = true
  }
  return false
}

function newJob(w: World): Job | null {
  const ctl = w.control
  const wanted = RULE_KEYS.filter((key) => ctl.want[ruleIndex(key)] !== null)
  if (wanted.length === 0) return null
  // Rules an alert is waiting for are scored first.
  wanted.sort((a, b) => Number(ctl.want[ruleIndex(b)]?.urgent ?? false) - Number(ctl.want[ruleIndex(a)]?.urgent ?? false))
  const trunk = cloneStore(w)
  acceptAllWaiting(trunk)
  const rules: JobRule[] = wanted.map((rule) => {
    const want = ctl.want[ruleIndex(rule)]
    const forks: Fork[] = CANDIDATES[rule].filter((a) => a !== 'no_action').map((action) => {
      const plan = planAction(w, action, rule)
      return {
        action, feasible: plan.feasible, blocker: plan.blocker, staffMoves: plan.staffMoves, world: null, probe: null,
        done: !plan.feasible,
      }
    })
    return {
      rule, forkAtS: w.timeS + (want?.raiseInS ?? 0) + OPTIMISER.decideDelayS + OPTIMISER.acceptDelayS,
      probe: startProbe(trunk, rule), forks, forked: false, published: false,
    }
  })
  const urgent = wanted.some((rule) => ctl.want[ruleIndex(rule)]?.urgent === true)
  for (const rule of wanted) ctl.want[ruleIndex(rule)] = null
  return { startedS: w.timeS, endS: w.timeS + OPTIMISER.horizonS, urgent, trunk, trunkDone: false, rules }
}

/** Asks for a rule's candidates to be scored. An alert waiting for its first scoring goes ahead of routine re-scoring. */
export function requestScore(w: World, rule: RuleKey, urgent: boolean, raiseInS: number): void {
  const ctl = w.control
  const i = ruleIndex(rule)
  const job = ctl.job
  if (job !== null && job.rules.some((jr) => jr.rule === rule && !jr.published)) return
  const had = ctl.want[i]
  ctl.want[i] = { urgent: urgent || had?.urgent === true, raiseInS }
  if (urgent && job !== null && !job.urgent) {
    // Routine re-scoring gives way: its unfinished rules are asked for again and share the new run.
    for (const jr of job.rules) if (!jr.published && ctl.want[ruleIndex(jr.rule)] === null) {
      ctl.want[ruleIndex(jr.rule)] = { urgent: false, raiseInS: 0 }
    }
    ctl.job = null
  }
}

/** Drops whatever scoring is pending or under way for a rule whose symptom has gone. */
export function cancelScore(w: World, rule: RuleKey): void {
  const ctl = w.control
  ctl.want[ruleIndex(rule)] = null
  const job = ctl.job
  if (job === null) return
  job.rules = job.rules.filter((jr) => jr.rule !== rule || jr.published)
  if (job.rules.every((jr) => jr.published)) ctl.job = null
}

/** True while a rule's scoring is asked for or under way. */
export function scoringPending(w: World, rule: RuleKey): boolean {
  const ctl = w.control
  if (ctl.want[ruleIndex(rule)] !== null) return true
  return ctl.job !== null && ctl.job.rules.some((jr) => jr.rule === rule && !jr.published)
}

function stepTrunk(job: Job): void {
  stepStore(job.trunk)
  for (const jr of job.rules) if (!jr.published) probeStep(job.trunk, jr.probe, jr.rule)
  if (job.trunk.timeS >= job.endS - 1e-9) job.trunkDone = true
}

/** Advances one unfinished branch of the first unpublished rule by a step. Returns false when none is left to advance. */
function stepBranch(w: World, job: Job): boolean {
  for (const jr of job.rules) {
    if (jr.published) continue
    for (const f of jr.forks) {
      if (f.done || f.world === null || f.probe === null) continue
      stepStore(f.world)
      probeStep(f.world, f.probe, jr.rule)
      if (f.world.timeS >= job.endS - 1e-9) f.done = true
      return true
    }
    publish(w, job, jr)
  }
  return false
}

/** One live step's slice of roll-out work. */
export function stepJobs(w: World): void {
  const ctl = w.control
  let budget = ctl.job !== null && ctl.job.urgent ? OPTIMISER.urgentStepsPerTick : OPTIMISER.stepsPerTick
  while (budget > 0) {
    if (ctl.job === null) {
      // Copying the store is the costly part of a run: starting one, or branching once, takes this step's whole slice.
      ctl.job = newJob(w)
      return
    }
    const job = ctl.job
    if (!job.trunkDone) {
      if (branchNext(job)) return
      stepTrunk(job)
    } else if (!stepBranch(w, job)) {
      ctl.job = null
      continue
    }
    budget--
  }
}
