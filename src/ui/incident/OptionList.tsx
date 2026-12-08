import type { ReactNode } from 'react'
import type { ActionId, ActionOption } from '../../sim/types'
import { ACTIONS, blockerWords } from '../lib/copy'
import { mmss } from '../lib/format'
import { Ico } from '../widgets/glyphs'

interface OptionListProps {
  options: ActionOption[]
  selected: ActionId | null
  onSelect: (id: ActionId) => void
  /** False when the engine gives no prediction for these options: the rows then carry no figure and no bar. */
  scored?: boolean
}

/** More rows than this and the list tightens on short screens, so the card and its buttons stay on screen. */
const DENSE_FROM = 5

/**
 * Where the manager chooses. Each option is one row: what it is, and how long
 * the walkway is predicted to stay blocked if it is taken, drawn as a bar on a
 * shared scale so the shortest bar is the best option at a glance. Bars are
 * segmented because they are predictions, the same language as dashed lines.
 */
export function OptionList({ options, selected, onSelect, scored = true }: OptionListProps): ReactNode {
  const scale = Math.max(1, ...options.map((o) => o.predicted.blockedS))
  return (
    <div className={`of-opts${options.length > DENSE_FROM ? ' is-dense' : ''}${scored ? '' : ' is-plain'}`} role="radiogroup" aria-label={scored ? 'Options, with predicted walkway blocked time over the next 5 minutes' : 'Options'}>
      {scored && <div className="of-opts__head of-label" data-tip="Walkway blocked over the next 5 min, min:sec" data-tip-pos="above-end">Predicted blocked</div>}
      {options.map((o) => {
        const copy = ACTIONS[o.id]
        const isSelected = o.id === selected
        const tip = !o.feasible ? blockerWords(o.blocker)
          : scored ? `Wait ${mmss(o.predicted.waitS)}, peak ${o.predicted.peak}, staff moves ${o.staffMoves}`
            : `Staff moves ${o.staffMoves}`
        const outlook = !o.feasible ? `Unavailable: ${tip}` : scored ? `Predicted blocked ${mmss(o.predicted.blockedS)}. ${tip}` : tip
        return (
          <button
            key={o.id} type="button" role="radio" aria-checked={isSelected} aria-disabled={!o.feasible} disabled={!o.feasible}
            className={`of-opt${isSelected ? ' is-selected' : ''}${o.feasible ? '' : ' is-blocked'}`}
            aria-label={`${copy.name}${o.recommended ? ', recommended' : ''}. ${outlook}`}
            title={tip} onClick={() => onSelect(o.id)}
          >
            {o.recommended && o.feasible && <span className="of-opt__badge">Recommended</span>}
            <span className="of-opt__icon"><Ico icon={copy.icon} size={18} /></span>
            <span className="of-opt__name">{copy.name}</span>
            {!o.feasible && <span className="of-opt__reason of-label">{blockerWords(o.blocker)}</span>}
            {o.feasible && scored && <span className="of-opt__value of-num">{mmss(o.predicted.blockedS)}</span>}
            {scored && (
              <span className="of-opt__track">
                {o.feasible && <span className="of-opt__bar" style={{ width: `${Math.max(1.5, (o.predicted.blockedS / scale) * 100)}%` }} />}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
