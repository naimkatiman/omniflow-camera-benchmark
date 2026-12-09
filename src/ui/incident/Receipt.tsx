import type { ReactNode } from 'react'
import { MoveRight } from 'lucide-react'
import type { Incident, StageId } from '../../sim/types'
import { ACTIONS, METRIC, measureCopy } from '../lib/copy'
import { mmss, signed } from '../lib/format'
import { Ico } from '../widgets/glyphs'

const W = 320
const H = 132
const PAD = { top: 16, right: 40, bottom: 20, left: 26 }
/** Every receipt plots a head count: people in a queue, in a zone or in the store. Printed once, at the top of the scale. */
const UNIT = 'people'
/** The receipt is sampled every 10 s from the decision (Incident.receipt). */
const SAMPLE_S = 10
/** Where the bracket between the two predicted ends stands, right of the plot, and how wide its feet are. */
const BRACKET_GAP = 8
const BRACKET_FOOT = 4

/**
 * The scale of the plot. Two curves that end three people apart on a scale from nought are one line to the eye, so
 * when everything plotted lies in the upper part of the range the scale opens on that part. Both ends of the scale
 * are printed, so a scale that does not start at nought says so.
 */
function scaleOf(values: readonly number[]): [number, number] {
  const lo = Math.min(...values)
  const hi = Math.max(1, ...values)
  if (lo <= hi * 0.4) return [0, Math.ceil(hi * 1.06)]
  const span = Math.max(4, hi - lo)
  return [Math.max(0, Math.floor(lo - span * 0.18)), Math.ceil(hi + span * 0.12)]
}

type ReceiptData = NonNullable<Incident['receipt']>

interface ReceiptProps { receipt: ReceiptData; stage: StageId }

/**
 * The forecast receipt: what was predicted at the moment of the decision (dashed, frozen, inside its 10 to 90
 * percent band), what doing nothing was predicted to bring (dotted, grey), and what actually happened since (solid),
 * growing over them. The time axis counts from the decision. Each line is named under the plot with the value it
 * ends on, and the gap between the two predictions is measured at their ends.
 */
export function Receipt({ receipt, stage }: ReceiptProps): ReactNode {
  const { predicted, noAction, actual, lo, hi } = receipt
  const banded = lo !== undefined && hi !== undefined && lo.length > 1 && lo.length === hi.length
  const steps = Math.max(2, predicted.length, noAction.length)
  const [bottom, top] = scaleOf([...predicted, ...noAction, ...actual, ...(banded ? [...lo, ...hi] : [])])
  const plotRight = W - PAD.right
  const plotBottom = H - PAD.bottom
  const x = (i: number): number => PAD.left + (i / (steps - 1)) * (plotRight - PAD.left)
  const y = (v: number): number => plotBottom - ((v - bottom) / (top - bottom)) * (plotBottom - PAD.top)
  const point = (v: number, i: number): string => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`
  const path = (values: number[]): string => values.map((v, i) => `${i === 0 ? 'M' : 'L'}${point(v, i)}`).join('')
  // One sample is the moment of the decision itself: nothing has happened since, so there is no line and no mark yet.
  const observed = actual.length > 1
  const lastActual = actual.length - 1
  const noneEnd = Math.round(noAction[noAction.length - 1] ?? 0)
  const predEnd = Math.round(predicted[predicted.length - 1] ?? 0)
  const compared = noAction.length > 1 && predicted.length > 1
  const bracketX = plotRight + BRACKET_GAP
  const bracketTop = Math.min(y(noneEnd), y(predEnd))
  const bracketBottom = Math.max(y(noneEnd), y(predEnd))
  const spanS = (steps - 1) * SAMPLE_S
  const metric = METRIC[stage]
  const range = banded ? `, between ${Math.round(lo[lo.length - 1])} and ${Math.round(hi[hi.length - 1])}` : ''

  return (
    <figure
      className="of-receipt" data-tip={`${metric}, from the decision on`} data-tip-pos="above"
      aria-label={`${metric}, ${UNIT}, over ${mmss(spanS)} from the decision. Predicted to end at ${predEnd}${range}. With no action ${noneEnd}${observed ? `. Now ${Math.round(actual[lastActual])}` : ''}`}
    >
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden focusable={false}>
        <line className="of-receipt__grid" x1={PAD.left} x2={plotRight} y1={PAD.top} y2={PAD.top} />
        <line className="of-receipt__base" x1={PAD.left} x2={plotRight} y1={plotBottom} y2={plotBottom} />
        <text className="of-receipt__tick" x={PAD.left - 6} y={PAD.top + 4} textAnchor="end">{top}</text>
        <text className="of-receipt__tick" x={PAD.left - 6} y={plotBottom + 1} textAnchor="end">{bottom}</text>
        <text className="of-receipt__unit" x={PAD.left} y={PAD.top - 6}>{UNIT}</text>
        {banded && <path className="of-receipt__band" d={`M${hi.map(point).join('L')}L${lo.map(point).reverse().join('L')}Z`} />}
        {noAction.length > 1 && <path className="of-receipt__none" d={path(noAction)} />}
        {predicted.length > 1 && <path className="of-receipt__pred" d={path(predicted)} />}
        {observed && <path className="of-receipt__actual" d={path(actual)} />}
        {observed && <circle className="of-receipt__dot" cx={x(lastActual)} cy={y(actual[lastActual])} r="3.5" />}
        {/* The gap between the two predictions where they end: a bracket from one to the other and the difference beside it. */}
        {compared && (
          <>
            {bracketBottom - bracketTop >= 2 && (
              <path className="of-receipt__bracket" d={`M${bracketX - BRACKET_FOOT} ${bracketTop}H${bracketX}V${bracketBottom}H${bracketX - BRACKET_FOOT}`} />
            )}
            <text className="of-receipt__delta" x={bracketX + 5} y={(bracketTop + bracketBottom) / 2 + 4.5}>{predEnd === noneEnd ? '=' : signed(predEnd - noneEnd)}</text>
          </>
        )}
        <text className="of-receipt__tick" x={PAD.left} y={H - 4}>0:00</text>
        <text className="of-receipt__tick" x={plotRight} y={H - 4} textAnchor="end">+{mmss(spanS)}</text>
      </svg>
      {/* One entry for every mark in the plot, each with the value its line ends on. */}
      <figcaption className="of-receipt__legend of-label">
        {compared && <span><i className={`of-receipt__key of-receipt__key--pred${banded ? ' is-banded' : ''}`} />Predicted<b>{predEnd}</b></span>}
        {compared && <span><i className="of-receipt__key of-receipt__key--none" />{ACTIONS.no_action.name}<b>{noneEnd}</b></span>}
        {/* The two predictions are where their lines end; this one is where the solid line has got to, so it is named for the moment, not as a result to set against them. */}
        {observed && <span><i className="of-receipt__key of-receipt__key--actual" />Now<b>{Math.round(actual[lastActual])}</b></span>}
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
