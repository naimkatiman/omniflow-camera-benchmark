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
 */
import type { HistorySim, RuleKey, ScoreSet } from './controlState'
import { CLEAR_WIDTH_AMBER_M, ZONES } from './layout'
import { observedFittingCount } from './observe'
import { RULES, SENSE, SERIES } from './params'
import { observedMetric } from './rules'
import type { ActionId, Incident } from './types'
import { ZONE_A, type World } from './world'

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
  h.t.push(w.timeS)
  h.blockedS.push(h.blockedTotalS)
  h.overAS.push(h.overATotalS)
  h.fitLongS.push(h.fitLongTotalS)
  h.payQueue.push(obs.payQueue)
  h.zoneA.push(obs.count[ZONE_A])
  h.zoneC.push(observedFittingCount(obs))
  h.inside.push(obs.inside)
  if (h.t.length >= KEEP_ROWS + TRIM_BLOCK) {
    for (const column of [h.t, h.blockedS, h.overAS, h.fitLongS, h.payQueue, h.zoneA, h.zoneC, h.inside]) {
      column.splice(0, TRIM_BLOCK)
    }
  }
}

function symptomColumn(h: HistorySim, rule: RuleKey): number[] {
  if (rule === 'browse') return h.overAS
  if (rule === 'fit') return h.fitLongS
  return h.blockedS
}

function metricColumn(h: HistorySim, rule: RuleKey): number[] {
  if (rule === 'pay' || rule === 'lane') return h.payQueue
  if (rule === 'browse') return h.zoneA
  if (rule === 'fit') return h.zoneC
  return h.inside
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
 * symptom seconds and peak over the span before it against the span since.
 */
export function outcomeOf(w: World, rule: RuleKey, actionedAtS: number): NonNullable<Incident['outcome']> {
  const h = w.control.hist
  if (h.t.length === 0) return { blockedSBefore: 0, blockedSAfter: 0, peakBefore: 0, peakAfter: 0 }
  const from = rowAt(h, actionedAtS - RULES.verifyAfterS)
  const at = rowAt(h, actionedAtS)
  const last = h.t.length - 1
  const symptom = symptomColumn(h, rule)
  const metric = metricColumn(h, rule)
  return {
    blockedSBefore: symptom[at] - symptom[from], blockedSAfter: symptom[last] - symptom[at],
    peakBefore: peak(metric, from, at), peakAfter: peak(metric, at, last),
  }
}

/**
 * Freezes the forecast receipt at decision time: the predicted curve with
 * the chosen action and the curve with nothing done, both from the latest
 * scoring and cut to start now, plus the first observed sample.
 */
export function receiptAt(w: World, rule: RuleKey, score: ScoreSet | null, action: ActionId): Incident['receipt'] {
  if (score === null) return null
  const chosen = score.options.find((o) => o.id === action)
  const none = score.options.find((o) => o.id === 'no_action')
  if (chosen === undefined || none === undefined) return null
  // The scoring started a little before the decision: skip the samples that are already in the past.
  const skip = Math.min(none.curve.length - 1, Math.max(0, Math.round((w.timeS - score.atS) / SERIES.everyS)))
  return { predicted: chosen.curve.slice(skip), noAction: none.curve.slice(skip), actual: [observedMetric(w, rule)] }
}

/** Adds the next observed sample to a receipt when it is due. Returns true if it did. */
export function growReceipt(w: World, rule: RuleKey, receipt: NonNullable<Incident['receipt']>): boolean {
  if (receipt.actual.length >= RECEIPT_MAX) return false
  receipt.actual.push(observedMetric(w, rule))
  return true
}
