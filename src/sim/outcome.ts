/**
 * Checking an action against what actually happened. The console keeps one
 * row per second of what it observed over the last few minutes; when an
 * action has been in effect for two minutes the two minutes before it are
 * compared with the two minutes after. The forecast receipt works the same
 * way forward: the predicted curve is frozen at the decision and the
 * observed curve is added to it as the run continues.
 *
 * All of it uses observed values. A verification made from data the
 * manager never saw would not be a verification.
 *
 * Each rule is checked on its own measure: the walkway for the checkout,
 * zone A's head count for the sale floor, the queue for the fitting rooms,
 * the store forecast for the entrance. The verdict is part of the outcome:
 * an action that was carried out and changed nothing says so.
 */
import { NODE, type HistorySim, type RuleKey, type ScoreSet } from './controlState'
import { ratePerMin, rateVariance } from './estimate'
import { SERVICE_PRIOR_EVENTS, bandHalfWidth } from './forecast'
import { CLEAR_WIDTH_AMBER_M, ZONES } from './layout'
import { ageOfNode } from './observe'
import { FORECAST, RULES, SENSE, SERIES } from './params'
import { observedMetric, symptomOf } from './rules'
import type { ActionId, Incident } from './types'
import { ZONE_A, ZONE_C, type World } from './world'

/** Rows kept: the span before an action, the span after it, and a margin. */
const KEEP_ROWS = Math.ceil((2 * RULES.verifyAfterS + 60) / SENSE.everyS)
const TRIM_BLOCK = 60
/** The observed curve of a receipt stops growing after this many samples (15 minutes). */
const RECEIPT_MAX = 91

/** Appends this second's observed row. Once per sensor tick. */
export function recordHistory(w: World): void {
  const h = w.control.hist
  const obs = w.control.obs
  if (obs.clearWidthM < CLEAR_WIDTH_AMBER_M) h.blockedTotalS += SENSE.everyS
  if (obs.count[ZONE_A] > ZONES.A.capacity) h.overATotalS += SENSE.everyS
  if (obs.fitQueue >= RULES.fit.queueAt) h.fitLongTotalS += SENSE.everyS
  if (symptomOf(w, 'enter').on) h.enterTotalS += SENSE.everyS
  h.t.push(w.timeS)
  h.blockedS.push(h.blockedTotalS)
  h.overAS.push(h.overATotalS)
  h.fitLongS.push(h.fitLongTotalS)
  h.enterS.push(h.enterTotalS)
  h.payQueue.push(obs.payQueue)
  h.zoneA.push(obs.count[ZONE_A])
  h.fitQueue.push(obs.fitQueue)
  h.inside.push(obs.inside)
  if (h.t.length >= KEEP_ROWS + TRIM_BLOCK) {
    for (const column of [h.t, h.blockedS, h.overAS, h.fitLongS, h.enterS, h.payQueue, h.zoneA, h.fitQueue, h.inside]) {
      column.splice(0, TRIM_BLOCK)
    }
  }
}

/** Running seconds of the rule's own symptom. */
function symptomColumn(h: HistorySim, rule: RuleKey): number[] {
  if (rule === 'browse') return h.overAS
  if (rule === 'fit') return h.fitLongS
  if (rule === 'enter') return h.enterS
  return h.blockedS
}

/** The rule's own measure: what its alert counts. */
function metricColumn(h: HistorySim, rule: RuleKey): number[] {
  if (rule === 'pay' || rule === 'lane') return h.payQueue
  if (rule === 'browse') return h.zoneA
  if (rule === 'fit') return h.fitQueue
  return h.inside
}

/**
 * The verdict on an action: it worked if the rule's symptom held for fewer
 * seconds in the span after it than in the span before, or for as many with
 * a lower peak. Anything else is "no change", however the action went.
 */
export function verdictOf(o: Pick<NonNullable<Incident['outcome']>, 'blockedSBefore' | 'blockedSAfter' | 'peakBefore' | 'peakAfter'>): boolean {
  if (o.blockedSAfter !== o.blockedSBefore) return o.blockedSAfter < o.blockedSBefore
  return o.peakAfter < o.peakBefore
}

/** Index of the first row at or after a time. The last row if the time is still ahead. */
function rowAt(h: HistorySim, timeS: number): number {
  for (let i = 0; i < h.t.length; i++) if (h.t[i] >= timeS - 1e-9) return i
  return Math.max(0, h.t.length - 1)
}

function peak(column: readonly number[], from: number, to: number): number {
  let m = 0
  for (let i = from; i <= to && i < column.length; i++) if (column[i] > m) m = column[i]
  return m
}

/**
 * The verified outcome of an action that took effect at `actionedAtS`:
 * symptom seconds and peak over the span before it against the span since,
 * and whether that is an improvement.
 */
export function outcomeOf(w: World, rule: RuleKey, actionedAtS: number): NonNullable<Incident['outcome']> {
  const h = w.control.hist
  if (h.t.length === 0) return { blockedSBefore: 0, blockedSAfter: 0, peakBefore: 0, peakAfter: 0, improved: false }
  const from = rowAt(h, actionedAtS - RULES.verifyAfterS)
  const at = rowAt(h, actionedAtS)
  const last = h.t.length - 1
  const symptom = symptomColumn(h, rule)
  const metric = metricColumn(h, rule)
  const spans = {
    blockedSBefore: symptom[at] - symptom[from], blockedSAfter: symptom[last] - symptom[at],
    // The reading at the moment of the action still belongs to before it.
    peakBefore: peak(metric, from, at), peakAfter: peak(metric, Math.min(at + 1, last), last),
  }
  return { ...spans, improved: verdictOf(spans) }
}

/** The observed rates at which the rule's own measure goes up and down, per minute, with their variances and the age of their source. */
function ratesOf(w: World, rule: RuleKey): { up: number; down: number; varUp: number; varDown: number; ageS: number } {
  const { est, obs } = w.control
  if (rule === 'pay' || rule === 'lane') {
    // The queue grows by joins and shrinks by payments at the open lanes.
    const lanes = Math.max(1, obs.lanesOpen)
    return {
      up: ratePerMin(est.payJoin), varUp: rateVariance(est.payJoin),
      down: lanes * ratePerMin(est.payDone, SERVICE_PRIOR_EVENTS, FORECAST.servicePriorLaneMin),
      varDown: lanes * lanes * rateVariance(est.payDone, SERVICE_PRIOR_EVENTS, FORECAST.servicePriorLaneMin),
      ageS: ageOfNode(w, NODE.camD),
    }
  }
  if (rule === 'enter') {
    return {
      up: ratePerMin(est.storeIn), varUp: rateVariance(est.storeIn), down: ratePerMin(est.storeOut),
      varDown: rateVariance(est.storeOut), ageS: ageOfNode(w, NODE.door),
    }
  }
  const zn = rule === 'browse' ? ZONE_A : ZONE_C
  return {
    up: ratePerMin(est.zoneIn[zn]), varUp: rateVariance(est.zoneIn[zn]), down: ratePerMin(est.zoneOut[zn]),
    varDown: rateVariance(est.zoneOut[zn]), ageS: ageOfNode(w, rule === 'browse' ? NODE.camA : NODE.camC),
  }
}

/**
 * The 10 to 90 percent band of a predicted curve, sample for sample. The curve is one roll-out; the band is how
 * far the count can drift from it by chance, worked out the way every forecast band here is (forecast.ts): the
 * Poisson spread of people coming and going at the observed rates over the time elapsed, plus how well those rates
 * are known, wider on old data. It starts narrow at the decision and widens along the curve.
 */
export function bandAround(w: World, rule: RuleKey, predicted: readonly number[]): { lo: number[]; hi: number[] } {
  const r = ratesOf(w, rule)
  const lo: number[] = []
  const hi: number[] = []
  for (let i = 0; i < predicted.length; i++) {
    const half = bandHalfWidth(r.up, r.down, r.varUp, r.varDown, (i * SERIES.everyS) / 60, r.ageS)
    lo.push(Math.max(0, Math.round((predicted[i] - half) * 10) / 10))
    hi.push(Math.round((predicted[i] + half) * 10) / 10)
  }
  return { lo, hi }
}

/**
 * Freezes the forecast receipt at decision time: the predicted curve with
 * the chosen action and its band, and the curve with nothing done, both
 * from the latest scoring and cut to start now, plus the first observed sample.
 */
export function receiptAt(w: World, rule: RuleKey, score: ScoreSet | null, action: ActionId): Incident['receipt'] {
  if (score === null) return null
  const chosen = score.options.find((o) => o.id === action)
  const none = score.options.find((o) => o.id === 'no_action')
  if (chosen === undefined || none === undefined) return null
  // The scoring started a little before the decision: skip the samples that are already in the past.
  const skip = Math.min(none.curve.length - 1, Math.max(0, Math.round((w.timeS - score.atS) / SERIES.everyS)))
  const predicted = chosen.curve.slice(skip)
  return { predicted, noAction: none.curve.slice(skip), actual: [observedMetric(w, rule)], ...bandAround(w, rule, predicted) }
}

/** Adds the next observed sample to a receipt when it is due. Returns true if it did. */
export function growReceipt(w: World, rule: RuleKey, receipt: NonNullable<Incident['receipt']>): boolean {
  if (receipt.actual.length >= RECEIPT_MAX) return false
  receipt.actual.push(observedMetric(w, rule))
  return true
}
