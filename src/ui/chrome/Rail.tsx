import type { ReactNode } from 'react'
import { useApp } from '../../state/store'
import { STAGES } from '../lib/copy'
import { stageLook } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { Ico, StateGlyph } from '../widgets/glyphs'

/**
 * The five names stand under the icons at the overview, where they are the key to the rail. With a stage open they
 * step back and return when the rail is hovered or holds the focus: the open stage is the filled disc, its card
 * names the place beside it, and the word budgets of the stage shots (cook/SHOTS.md) have no room for five names.
 * False keeps the names up at all times.
 */
const NAMES_AT_OVERVIEW_ONLY = true

/** Left edge: the five journey stages. Each button carries the live state of its part of the store. */
export function Rail(): ReactNode {
  const snap = useSnap()
  const stage = useApp((s) => s.stage)
  const setStage = useApp((s) => s.setStage)

  return (
    <nav className={`of-rail of-card${NAMES_AT_OVERVIEW_ONLY && stage ? ' is-quiet' : ''}`} data-panel="rail" aria-label="Shopper journey">
      {STAGES.map((s) => {
        const selected = stage === s.id
        const state = stageLook(snap, s.id)
        return (
          <button
            key={s.id} type="button" className="of-rail__btn" data-testid={`rail-${s.id}`}
            aria-pressed={selected} aria-label={`${s.place}: ${state.word}`} aria-keyshortcuts={s.hotkey}
            data-tip={`${s.place}, key ${s.hotkey}`} data-tip-pos="right"
            onClick={() => setStage(selected ? null : s.id)}
          >
            <span className="of-rail__disc">
              <Ico icon={s.icon} size={20} />
              <span className="of-rail__dot"><StateGlyph kind={state.kind} size={16} /></span>
            </span>
            <span className="of-rail__label">{s.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
