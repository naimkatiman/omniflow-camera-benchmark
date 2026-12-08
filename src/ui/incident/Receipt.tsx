import type { ReactNode } from 'react'
import { CircleSlash, Footprints, MoveRight, Users, type LucideIcon } from 'lucide-react'
import type { Incident } from '../../sim/types'
import { mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'

const W = 320
const H = 84
const PAD = { top: 8, right: 26, bottom: 6, left: 2 }

/** Least vertical distance between the two end values, in chart units: one line of their type. */
const END_LABEL_GAP = 13

/** Where the two end values are written. Lines that end close together would print one value over the other, so they are spread about their midpoint. */
function endLabelYs(noneY: number, predY: number): [number, number] {
  if (Math.abs(noneY - predY) >= END_LABEL_GAP) return [noneY, predY]
  const mid = Math.min(H - PAD.bottom - END_LABEL_GAP / 2, Math.max(PAD.top + END_LABEL_GAP / 2, (noneY + predY) / 2))
  const noneAbove = noneY <= predY
  return [mid + (noneAbove ? -1 : 1) * (END_LABEL_GAP / 2), mid + (noneAbove ? 1 : -1) * (END_LABEL_GAP / 2)]
}

interface ReceiptProps { receipt: NonNullable<Incident['receipt']> }

/**
 * The forecast receipt: what was predicted at the moment of the decision
 * (dashed, frozen), what doing nothing was predicted to bring (dashed, grey),
 * and what actually happened since (solid), growing over them.
 */
export function Receipt({ receipt }: ReceiptProps): ReactNode {
  const { predicted, noAction, actual } = receipt
  const steps = Math.max(2, predicted.length, noAction.length)
  const top = Math.max(1, ...predicted, ...noAction, ...actual) * 1.08
  const x = (i: number): number => PAD.left + (i / (steps - 1)) * (W - PAD.left - PAD.right)
  const y = (v: number): number => H - PAD.bottom - (v / top) * (H - PAD.top - PAD.bottom)
  const path = (values: number[]): string => values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const lastActual = actual.length - 1
  const [noneEndY, predEndY] = endLabelYs(y(noAction[noAction.length - 1] ?? 0), y(predicted[predicted.length - 1] ?? 0))

  return (
    <figure className="of-receipt" aria-label="Forecast receipt: predicted, no action, and actual">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden focusable={false}>
        <line className="of-receipt__base" x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} />
        {noAction.length > 1 && <path className="of-receipt__none" d={path(noAction)} />}
        {predicted.length > 1 && <path className="of-receipt__pred" d={path(predicted)} />}
        {actual.length > 1 && <path className="of-receipt__actual" d={path(actual)} />}
        {lastActual >= 0 && <circle className="of-receipt__dot" cx={x(lastActual)} cy={y(actual[lastActual])} r="3.5" />}
        {noAction.length > 0 && <text className="of-receipt__end of-receipt__end--none" x={W - PAD.right + 6} y={noneEndY + 4}>{Math.round(noAction[noAction.length - 1])}</text>}
        {predicted.length > 0 && <text className="of-receipt__end of-receipt__end--pred" x={W - PAD.right + 6} y={predEndY + 4}>{Math.round(predicted[predicted.length - 1])}</text>}
      </svg>
      <figcaption className="of-receipt__legend of-label">
        <span><i className="of-receipt__key of-receipt__key--pred" />Predicted</span>
        <span data-tip="Predicted with no action" data-tip-pos="above"><i className="of-receipt__key of-receipt__key--none" /><Ico icon={CircleSlash} size={13} /></span>
        <span><i className="of-receipt__key of-receipt__key--actual" />Actual</span>
      </figcaption>
    </figure>
  )
}

interface OutcomeProps { outcome: NonNullable<Incident['outcome']> }

/** Verified outcome: 2 minutes before against 2 minutes after the action took effect. */
export function Outcome({ outcome }: OutcomeProps): ReactNode {
  const pairs: { key: string; icon: LucideIcon; tip: string; before: string; after: string }[] = [
    { key: 'blocked', icon: Footprints, tip: 'Walkway blocked, 2 min before and after', before: mmss(outcome.blockedSBefore), after: mmss(outcome.blockedSAfter) },
    { key: 'peak', icon: Users, tip: 'Peak queue, 2 min before and after', before: String(outcome.peakBefore), after: String(outcome.peakAfter) },
  ]
  return (
    <div className="of-outcome of-fade">
      {pairs.map((p) => (
        <div key={p.key} className="of-outcome__pair" data-tip={p.tip} data-tip-pos="above">
          <Ico icon={p.icon} size={16} />
          <span className="of-outcome__before">{p.before}</span>
          <Ico icon={MoveRight} size={16} className="of-faint" />
          <span className="of-num of-outcome__after">{p.after}</span>
        </div>
      ))}
    </div>
  )
}
