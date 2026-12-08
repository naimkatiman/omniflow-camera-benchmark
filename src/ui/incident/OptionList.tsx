import type { ReactNode } from 'react'
import type { ActionId, ActionOption, Incident } from '../../sim/types'
import { ACTIONS, blockerWords, measureCopy, noGainCopy } from '../lib/copy'
import { clamp } from '../lib/format'
import { Ico } from '../widgets/glyphs'

interface OptionListProps {
  /** The alert the options answer: its rule and the number it is listed by decide what every figure is. */
  incident: Pick<Incident, 'stage' | 'compare' | 'options'>
  selected: ActionId | null
  onSelect: (id: ActionId) => void
  /** False when the engine gives no prediction for these options: the rows then carry no figure and no bar. */
  scored?: boolean
  /** Shown at the start of the heading row, opposite the column heading: the alert's confidence. */
  lead?: ReactNode
}

/** More rows than this and the list tightens on short screens, so the card and its buttons stay on screen. */
const DENSE_FROM = 5
/** The engine scores every option over the next five minutes (ActionOption.predicted), so a blocked time fills the track at 300 s. */
const HORIZON_S = 300
/** For a wait or a count the track ends a little past the largest value on the list. */
const HEADROOM = 1.15

/**
 * Where the manager chooses. Each option is one row: what it is and, large, what it gains over doing nothing;
 * under that a bar with the predicted number beside it. One heading over the figures names that number and its
 * unit. Every bar is drawn on the same track at the same scale, and behind each one a paler bar reaches to where
 * doing nothing ends, so the gap is the gain. An action that gains nothing says why in the place of the gain.
 * Bars are segmented and figures underlined with dashes because they are predictions, the same language as
 * dashed lines.
 */
export function OptionList({ incident, selected, onSelect, scored = true, lead = null }: OptionListProps): ReactNode {
  const { options, compare } = incident
  const m = measureCopy(incident)
  const of = (o: ActionOption): number => o.predicted[compare]
  const none = options.find((o) => o.id === 'no_action' && o.feasible)
  const full = compare === 'blockedS' ? HORIZON_S : Math.max(1, ...options.filter((o) => o.feasible).map(of)) * HEADROOM
  const share = (v: number): number => clamp(v / full, 0, 1) * 100
  return (
    <div className={`of-opts${options.length > DENSE_FROM ? ' is-dense' : ''}${scored ? '' : ' is-plain'}`} role="radiogroup" aria-label={scored ? `Options, with predicted ${m.name.toLowerCase()} over the next 5 minutes` : 'Options'}>
      {scored && (
        <div className="of-opts__top">
          {lead}
          <span className="of-opts__head" data-tip={`${m.tip}, predicted for the next 5 minutes`} data-tip-pos="above-end">
            {m.name}<span className="of-label of-opts__unit">{m.unit}</span>
          </span>
        </div>
      )}
      {options.map((o) => {
        const copy = ACTIONS[o.id]
        const isSelected = o.id === selected
        const recommended = o.recommended && o.feasible
        const noGain = o.feasible && o.noGain ? noGainCopy(o.noGain) : null
        const gain = none && o.feasible && o.id !== 'no_action' ? of(none) - of(o) : 0
        const others = `Wait ${measureCopy(incident, 'waitS').format(o.predicted.waitS)}, peak ${o.predicted.peak}, staff moves ${o.staffMoves}`
        const tip = !o.feasible ? blockerWords(o.blocker) : !scored ? `Staff moves ${o.staffMoves}` : noGain ? `${noGain.tip}. ${others}` : others
        const against = noGain ? ` ${noGain.tip}.` : gain !== 0 ? ` ${m.gain(gain).join(' ')} against doing nothing.` : ''
        const outlook = !o.feasible ? `Unavailable: ${tip}` : scored ? `Predicted ${m.name.toLowerCase()} ${m.format(of(o))}.${against} ${others}` : tip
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
            {/* Beside the name: the gain, the reason there is none, or why the option cannot be taken. */}
            {!o.feasible && <span className="of-opt__gain of-label">{blockerWords(o.blocker)}</span>}
            {scored && noGain && <span className="of-opt__gain of-label">{noGain.words}</span>}
            {scored && !noGain && o.feasible && gain !== 0 && (
              <span className={`of-opt__gain of-label${gain > 0 ? ' is-less' : ''}`}>
                {m.gain(gain).map((part, i) => <span key={part} className={i === m.gainFigure ? 'of-num' : undefined}>{part}</span>)}
              </span>
            )}
            {/* Under it: the bar, and the number the bar stands for at the bar's own height. */}
            {scored && (
              <span className="of-opt__track">
                {o.feasible && none && <span className="of-opt__ghost" style={{ width: `${share(of(none))}%` }} />}
                {o.feasible && <span className="of-opt__bar" style={{ width: `${Math.max(1.5, share(of(o)))}%` }} />}
              </span>
            )}
            {o.feasible && scored && <span className="of-opt__value of-pred">{m.format(of(o))}</span>}
          </button>
        )
      })}
    </div>
  )
}
