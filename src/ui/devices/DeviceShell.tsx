import type { ReactNode } from 'react'
import type { StageId } from '../../sim/types'
import { stageIcon } from '../lib/copy'
import type { Look } from '../lib/derive'
import { Ico, StateGlyph } from '../widgets/glyphs'

interface DeviceShellProps {
  stage: StageId
  name: string
  /** Crowd state of this part of the store: its shape and its one word. */
  look?: Look
  /** Replaces the state on the right of the header, for devices whose state is not a crowd state. */
  aside?: ReactNode
  children: ReactNode
}

/** The frame every stage device shares, so the five read as one family. */
export function DeviceShell({ stage, name, look, aside, children }: DeviceShellProps): ReactNode {
  return (
    <section className={`of-dev of-card of-in of-in--left${look?.uncertain ? ' of-dev--uncertain' : ''}`} aria-label={name} data-panel="device" data-panel-grows="1">
      <header className="of-dev__head">
        <span className="of-dev__icon"><Ico icon={stageIcon[stage]} size={18} /></span>
        <h2 className="of-dev__name">{name}</h2>
        {aside ?? (look && (
          <span className="of-state">
            <StateGlyph kind={look.kind} size={16} />
            {look.word}
          </span>
        ))}
      </header>
      {children}
    </section>
  )
}
