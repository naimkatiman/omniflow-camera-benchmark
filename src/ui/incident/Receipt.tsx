import type { ReactNode } from 'react'
import { MoveRight } from 'lucide-react'
import type { Incident, StageId } from '../../sim/types'
import { ACTIONS, METRIC, measureCopy } from '../lib/copy'
import { mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'

const W = 320
const H = 96
const PAD = { top: 16, right: 26, bottom: 18, left: 2 }
/** Every receipt plots a head count: people in a queue, in a zone or in the store. Printed once, over the end values. */
const UNIT = 'people'
/** The receipt is sampled every 10 s from the decision (Incident.receipt). */
const SAMPLE_S = 10

/** Least vertical distance between the two end values, in chart units: one line of their type. */
const END_LABEL_GAP = 13

/** Where the two end values are written. Lines that end close together would print one value over the other, so they are spread about their midpoint. */
function endLabelYs(noneY: number, predY: number): [number, number] {
  if (Math.abs(noneY - predY) >= END_LABEL_GAP) return [noneY, predY]
  const mid = Math.min(H - PAD.bottom - END_LABEL_GAP / 2, Math.max(PAD.top + END_LABEL_GAP / 2, (noneY + predY) / 2))
  const noneAbove = noneY <= predY
  return [mid + (noneAbove ? -1 : 1) * (END_LABEL_GAP / 2), mid + (noneAbove ? 1 : -1) * (END_LABEL_GAP / 2)]
}

type ReceiptData = NonNullable<Incident['receipt']>

interface ReceiptProps { receipt: ReceiptData; stage: StageId; /** Scenario time of the decision, where the curves start. */ fromS: number | null }

/**
 * The forecast receipt: what was predicted at the moment of the decision
 * (dashed, frozen, inside its 10 to 90 percent band), what doing nothing was
 * predicted to bring (dotted, grey), and what actually happened since (solid),
 * growing over them. The axis carries the scenario clock at both ends.
 */
export function Receipt({ receipt, stage, fromS }: ReceiptProps): ReactNode {
  const { predicted, noAction, actual, lo, hi } = receipt
  const banded = lo !== undefined && hi !== undefined && lo.length > 1 && lo.length === hi.length
  const steps = Math.max(2, predicted.length, noAction.length)
  const top = Math.max(1, ...predicted, ...noAction, ...actual, ...(banded ? hi : [])) * 1.08
  const x = (i: number): number => PAD.left + (i / (steps - 1)) * (W - PAD.left - PAD.right)
  const y = (v: number): number => H - PAD.bottom - (v / top) * (H - PAD.top - PAD.bottom)
  const point = (v: number, i: number): string => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`
  const path = (values: number[]): string => values.map((v, i) => `${i === 0 ? 'M' : 'L'}${point(v, i)}`).join('')
  const lastActual = actual.length - 1
  const [noneEndY, predEndY] = endLabelYs(y(noAction[noAction.length - 1] ?? 0), y(predicted[predicted.length - 1] ?? 0))
  const spanS = (steps - 1) * SAMPLE_S
  const metric = METRIC[stage]

  return (
    <figure className="of-receipt" aria-label={`${metric}, ${UNIT}: predicted, predicted with no action, and actual`} data-tip={`${metric}, from the decision on`} data-tip-pos="above">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden focusable={false}>
        <line className="of-receipt__base" x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} />
        {banded && <path className="of-receipt__band" d={`M${hi.map(point).join('L')}L${lo.map(point).reverse().join('L')}Z`} />}
        {noAction.length > 1 && <path className="of-receipt__none" d={path(noAction)} />}
        {predicted.length > 1 && <path className="of-receipt__pred" d={path(predicted)} />}
        {actual.length > 1 && <path className="of-receipt__actual" d={path(actual)} />}
        {lastActual >= 0 && <circle className="of-receipt__dot" cx={x(lastActual)} cy={y(actual[lastActual])} r="3.5" />}
        <text className="of-receipt__unit" x={W} y={8} textAnchor="end">{UNIT}</text>
        {noAction.length > 0 && <text className="of-receipt__end of-receipt__end--none" x={W - PAD.right + 6} y={noneEndY + 4}>{Math.round(noAction[noAction.length - 1])}</text>}
        {predicted.length > 0 && <text className="of-receipt__end of-receipt__end--pred" x={W - PAD.right + 6} y={predEndY + 4}>{Math.round(predicted[predicted.length - 1])}</text>}
        <text className="of-receipt__tick" x={PAD.left} y={H - 4}>{fromS === null ? '0:00' : mmss(fromS)}</text>
        <text className="of-receipt__tick" x={W - PAD.right} y={H - 4} textAnchor="end">{fromS === null ? `+${mmss(spanS)}` : mmss(fromS + spanS)}</text>
      </svg>
      <figcaption className="of-receipt__legend of-label">
        <span><i className="of-receipt__key of-receipt__key--pred" />Predicted</span>
        <span><i className="of-receipt__key of-receipt__key--none" />{ACTIONS.no_action.name}</span>
        {actual.length > 1 && <span><i className="of-receipt__key of-receipt__key--actual" />Actual</span>}
      </figcaption>
    </figure>
  )
}

interface OutcomeProps { outcome: NonNullable<Incident['outcome']>; incident: Pick<Incident, 'stage' | 'compare'> }

/**
 * The checked outcome, 2 minutes before the action against 2 minutes after: the peak count when the alert is listed
 * by its peak, otherwise how long the rule's symptom held (the engine keeps no before and after for a wait).
 */
export function Outcome({ outcome, incident }: OutcomeProps): ReactNode {
  const byPeak = incident.compare === 'peak'
  const m = measureCopy(incident, byPeak ? 'peak' : 'blockedS')
  const before = m.format(byPeak ? outcome.peakBefore : outcome.blockedSBefore)
  const after = m.format(byPeak ? outcome.peakAfter : outcome.blockedSAfter)
  return (
    <div
      className="of-outcome of-fade" data-tip={`${m.tip}, ${m.unit}: 2 min before the action, 2 min after`} data-tip-pos="above"
      aria-label={`${m.name}: ${before} in the 2 minutes before, ${after} in the 2 minutes after`}
    >
      <span className="of-label">{m.name}</span>
      <span className="of-outcome__before">{before}</span>
      <Ico icon={MoveRight} size={16} className="of-faint" />
      <span className="of-num of-outcome__after">{after}</span>
    </div>
  )
}
