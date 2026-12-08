import type { ReactNode } from 'react'
import { MoveRight } from 'lucide-react'
import type { Incident, StageId } from '../../sim/types'
import { ACTIONS, MEASURES } from '../lib/copy'
import { mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'

const W = 320
const H = 96
const PAD = { top: 8, right: 26, bottom: 18, left: 2 }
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
/** The 10 to 90 percent band of the predicted curve, sample for sample. Drawn when the engine supplies it; today it does not. */
interface Band { lo?: number[]; hi?: number[] }

interface ReceiptProps { receipt: ReceiptData; stage: StageId; /** Scenario time of the decision, where the curves start. */ fromS: number | null }

/**
 * The forecast receipt: what was predicted at the moment of the decision
 * (dashed, frozen, with its band when there is one), what doing nothing was
 * predicted to bring (dotted, grey), and what actually happened since (solid),
 * growing over them. The axis carries the scenario clock at both ends.
 */
export function Receipt({ receipt, stage, fromS }: ReceiptProps): ReactNode {
  const { predicted, noAction, actual } = receipt
  const { lo, hi } = receipt as ReceiptData & Band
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
  const metric = MEASURES[stage].metric

  return (
    <figure className="of-receipt" aria-label={`${metric}: predicted, predicted with no action, and actual`} data-tip={`${metric}, from the decision on`} data-tip-pos="above">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden focusable={false}>
        <line className="of-receipt__base" x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} />
        {banded && <path className="of-receipt__band" d={`M${hi.map(point).join('L')}L${lo.map(point).reverse().join('L')}Z`} />}
        {noAction.length > 1 && <path className="of-receipt__none" d={path(noAction)} />}
        {predicted.length > 1 && <path className="of-receipt__pred" d={path(predicted)} />}
        {actual.length > 1 && <path className="of-receipt__actual" d={path(actual)} />}
        {lastActual >= 0 && <circle className="of-receipt__dot" cx={x(lastActual)} cy={y(actual[lastActual])} r="3.5" />}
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

interface OutcomeProps { outcome: NonNullable<Incident['outcome']>; stage: StageId }

/** The checked outcome on the rule's own measure: how long its symptom held in the 2 minutes before the action against the 2 minutes after. */
export function Outcome({ outcome, stage }: OutcomeProps): ReactNode {
  const m = MEASURES[stage]
  return (
    <div
      className="of-outcome of-fade" data-tip={`${m.symptomTip}: 2 min before the action, 2 min after. Peak ${outcome.peakBefore} to ${outcome.peakAfter}`} data-tip-pos="above"
      aria-label={`${m.symptom}: ${mmss(outcome.blockedSBefore)} in the 2 minutes before, ${mmss(outcome.blockedSAfter)} in the 2 minutes after`}
    >
      <span className="of-label">{m.symptomShort}</span>
      <span className="of-outcome__before">{mmss(outcome.blockedSBefore)}</span>
      <Ico icon={MoveRight} size={16} className="of-faint" />
      <span className="of-num of-outcome__after">{mmss(outcome.blockedSAfter)}</span>
    </div>
  )
}
