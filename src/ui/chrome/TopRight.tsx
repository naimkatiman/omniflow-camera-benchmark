import type { ReactNode } from 'react'
import { Columns2, Gauge, History, RadioTower } from 'lucide-react'
import { useApp } from '../../state/store'
import { LINK_PROFILES, LOST_AFTER_S } from '../../sim/layout'
import { zoneLook } from '../../theme/tokens'
import { useSnap } from '../lib/hooks'
import { mmss, tenths } from '../lib/format'
import { Ico, StateGlyph } from '../widgets/glyphs'
import { SiteSwitch } from './SiteSwitch'

/**
 * Link chip: which simulated profile is in use. Opens the link panel. While counts arrive within a second or two
 * their age is in the tooltip only. When the link is down the chip takes the same word the zone markers carry
 * and is the one place that says for how long.
 */
function LinkChip(): ReactNode {
  const snap = useSnap()
  const profile = useApp((s) => s.link)
  const panel = useApp((s) => s.panel)
  const setPanel = useApp((s) => s.setPanel)
  const link = snap.link
  const open = panel === 'link'
  const age = tenths(link.ageS)
  const downWord = zoneLook('clear', link.ageS > LOST_AFTER_S ? 'lost' : 'stale').word

  return (
    <button
      type="button" data-testid="link-chip"
      className={`of-chip of-card${link.down ? ' of-chip--down' : ''}`}
      aria-expanded={open} aria-haspopup="dialog"
      aria-label={link.down ? `Simulated link is down. Newest count is ${Math.round(link.ageS)} seconds old` : `Simulated link, ${LINK_PROFILES[profile].label}. Newest count is ${age} seconds old`}
      data-tip={link.down ? 'Simulated link, down' : `Simulated link. Newest count ${age} s old`}
      onClick={() => setPanel(open ? null : 'link')}
    >
      {link.down ? (
        <>
          <StateGlyph kind="uncertain" size={20} />
          <span className="of-strong">{downWord} {mmss(link.ageS)}</span>
        </>
      ) : (
        <>
          <Ico icon={link.backfilling ? History : RadioTower} size={18} className={link.backfilling ? 'of-chip__backfill' : 'of-chip__icon'} />
          <span className="of-strong">{LINK_PROFILES[profile].label}</span>
        </>
      )}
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

const DASHBOARD_HREF = `${import.meta.env.BASE_URL}dashboard/`

/** Top right: the compare toggle, the link chip, the dashboard shortcut, and the page switcher. */
export function TopRight(): ReactNode {
  return (
    <div className="of-tr" data-panel="links">
      <CompareToggle />
      <LinkChip />
      {/* A new tab: the run is in progress, and leaving this tab would lose it. */}
      <a
        className="of-iconbtn of-card of-tr__dash" href={DASHBOARD_HREF} target="_blank" rel="noopener" data-testid="top-dashboard"
        aria-label="Open Dashboard in a new tab" data-tip="Dashboard, new tab" data-tip-pos="below"
      >
        <Ico icon={Gauge} size={18} />
      </a>
      <SiteSwitch />
    </div>
  )
}
