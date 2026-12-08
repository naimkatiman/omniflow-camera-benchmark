import type { ReactNode } from 'react'
import { Clock, Columns2, History, RadioTower } from 'lucide-react'
import { useApp } from '../../state/store'
import { LINK_PROFILES } from '../../sim/layout'
import { useSnap } from '../lib/hooks'
import { tenths } from '../lib/format'
import { Ico, StateGlyph } from '../widgets/glyphs'

/** Link chip: which simulated profile is in use and how old the newest observation is. Opens the link panel. */
function LinkChip(): ReactNode {
  const snap = useSnap()
  const profile = useApp((s) => s.link)
  const panel = useApp((s) => s.panel)
  const setPanel = useApp((s) => s.setPanel)
  const link = snap.link
  const open = panel === 'link'
  const age = link.down ? String(Math.round(link.ageS)) : tenths(link.ageS)

  return (
    <button
      type="button" data-testid="link-chip"
      className={`of-chip of-card${link.down ? ' of-chip--down' : ''}`}
      aria-expanded={open} aria-haspopup="dialog"
      aria-label={link.down ? `Simulated link is down. Data stale for ${age} seconds` : `Simulated link, ${LINK_PROFILES[profile].label}. Newest observation ${age} seconds old`}
      onClick={() => setPanel(open ? null : 'link')}
    >
      {link.down ? (
        <>
          <StateGlyph kind="uncertain" size={20} />
          <span className="of-strong">Stale {age} s</span>
        </>
      ) : (
        <>
          <Ico icon={link.backfilling ? History : RadioTower} size={18} className={link.backfilling ? 'of-chip__backfill' : 'of-chip__icon'} />
          <span className="of-strong">{LINK_PROFILES[profile].label}</span>
          {/* The clock says what the seconds are (age of the newest count), so they are not read against the delay in milliseconds. */}
          <span className="of-chip__age of-soft"><Ico icon={Clock} size={14} />{age} s</span>
        </>
      )}
      <span className="of-pill of-pill--sim">Simulated link</span>
    </button>
  )
}

function CompareToggle(): ReactNode {
  const compare = useApp((s) => s.compare)
  const setCompare = useApp((s) => s.setCompare)
  return (
    <button
      type="button" data-testid="compare-toggle" className="of-toggle of-card" aria-pressed={compare}
      onClick={() => setCompare(!compare)}
    >
      <Ico icon={Columns2} size={18} />
      Compare
    </button>
  )
}

/** Top right: the compare toggle beside the link chip. */
export function TopRight(): ReactNode {
  return (
    <div className="of-tr" data-panel="links">
      <CompareToggle />
      <LinkChip />
    </div>
  )
}
