import type { ReactNode } from 'react'
import type { ActionId, ActionOption, StageId } from '../../sim/types'
import { ACTIONS, MEASURES, blockerWords } from '../lib/copy'
import { clamp, mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'

interface OptionListProps {
  options: ActionOption[]
  selected: ActionId | null
  onSelect: (id: ActionId) => void
  /** False when the engine gives no prediction for these options: the rows then carry no figure and no bar. */
  scored?: boolean
  /** The stage of the incident: it decides what the predicted seconds are seconds of. */
  stage: StageId
  /** Shown at the start of the heading row, opposite the column name: the alert's confidence. */
  lead?: ReactNode
}

/** More rows than this and the list tightens on short screens, so the card and its buttons stay on screen. */
const DENSE_FROM = 5
/** The engine scores every option over the next five minutes (ActionOption.predicted), so that is the length of every bar's track. */
const HORIZON_S = 300

/**
 * Where the manager chooses. Each option is one row: what it is, how long the
 * rule's symptom is predicted to last if it is taken, and how much that saves
 * against doing nothing. The bar's track is the five minutes the forecast
 * covers, with a tick where doing nothing ends, so the gap is the saving.
 * Bars are segmented and figures underlined with dashes because they are
 * predictions, the same language as dashed lines.
 */
export function OptionList({ options, selected, onSelect, scored = true, stage, lead = null }: OptionListProps): ReactNode {
  const m = MEASURES[stage]
  const none = options.find((o) => o.id === 'no_action' && o.feasible)
  const share = (s: number): number => clamp(s / HORIZON_S, 0, 1) * 100
  return (
    <div className={`of-opts${options.length > DENSE_FROM ? ' is-dense' : ''}${scored ? '' : ' is-plain'}`} role="radiogroup" aria-label={scored ? `Options, with predicted ${m.symptom.toLowerCase()} time over the next 5 minutes` : 'Options'}>
      {scored && (
        <div className="of-opts__top">
          {lead}
          <span className="of-opts__head of-label" data-tip={`${m.symptomTip} in the next 5 minutes, predicted, min:sec`} data-tip-pos="above-end">{m.symptom}, next 5 min</span>
        </div>
      )}
      {options.map((o) => {
        const copy = ACTIONS[o.id]
        const isSelected = o.id === selected
        const recommended = o.recommended && o.feasible
        const saved = none && o.feasible && o.id !== 'no_action' ? none.predicted.blockedS - o.predicted.blockedS : 0
        const tip = !o.feasible ? blockerWords(o.blocker)
          : scored ? `Wait ${mmss(o.predicted.waitS)}, peak ${o.predicted.peak}, staff moves ${o.staffMoves}`
            : `Staff moves ${o.staffMoves}`
        const against = saved > 0 ? ` ${mmss(saved)} less than doing nothing.` : saved < 0 ? ` ${mmss(-saved)} more than doing nothing.` : ''
        const outlook = !o.feasible ? `Unavailable: ${tip}` : scored ? `Predicted ${m.symptom.toLowerCase()} ${mmss(o.predicted.blockedS)}.${against} ${tip}` : tip
        return (
          <button
            key={o.id} type="button" role="radio" aria-checked={isSelected} aria-disabled={!o.feasible} disabled={!o.feasible}
            className={`of-opt${isSelected ? ' is-selected' : ''}${o.feasible ? '' : ' is-blocked'}${recommended ? ' is-rec' : ''}`}
            aria-label={`${copy.name}${o.recommended ? ', recommended' : ''}. ${outlook}`}
            title={tip} onClick={() => onSelect(o.id)}
          >
            {recommended && <span className="of-opt__badge">Recommended</span>}
            <span className="of-opt__icon"><Ico icon={copy.icon} size={18} /></span>
            <span className="of-opt__name">{copy.name}</span>
            {!o.feasible && <span className="of-opt__reason of-label">{blockerWords(o.blocker)}</span>}
            {o.feasible && scored && <span className="of-opt__value of-pred">{mmss(o.predicted.blockedS)}</span>}
            {scored && (
              <span className="of-opt__track">
                {o.feasible && <span className="of-opt__bar" style={{ width: `${Math.max(1.5, share(o.predicted.blockedS))}%` }} />}
                {o.feasible && none && <span className="of-opt__ref" style={{ left: `${share(none.predicted.blockedS)}%` }} />}
              </span>
            )}
            {scored && o.feasible && saved !== 0 && (
              <span className={`of-opt__saved of-label${saved > 0 ? ' is-less' : ''}`}>{saved > 0 ? 'saves' : 'adds'} <span className="of-strong">{mmss(Math.abs(saved))}</span></span>
            )}
          </button>
        )
      })}
    </div>
  )
}
