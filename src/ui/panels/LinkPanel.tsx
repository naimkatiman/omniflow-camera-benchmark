import type { ReactNode } from 'react'
import { Unplug, X } from 'lucide-react'
import { useApp } from '../../state/store'
import { LINK_PROFILES } from '../../sim/layout'
import type { LinkProfileId } from '../../sim/types'
import { useSnap } from '../lib/hooks'
import { DASH, byteSize } from '../lib/format'
import { Ico, StateGlyph } from '../widgets/glyphs'

const ORDER: readonly LinkProfileId[] = ['5g', '4g', 'poor4g', 'wifi']
const DROP_S = 10
/** The video bar is the full width; the counts part is drawn to scale but never thinner than this, so it stays visible. */
const MIN_BAR_PCT = 1
/** The longest delay among the profiles is the full bar, so the four bars are one scale. */
const MAX_RTT_MS = Math.max(...ORDER.map((id) => LINK_PROFILES[id].rttMs))

/**
 * Opened from the link chip, which already carries the age of the newest count. Here: the simulated profiles as
 * one delay scale with where the selected one's figures come from, and what the link carried against what video
 * would have needed. The outage is a small switch in the header. While the link is down the delays are greyed and
 * the profile in use is hatched with no delay at all: nothing is arriving, so a selected, healthy 31 ms would
 * contradict the chip.
 */
export function LinkPanel(): ReactNode {
  const snap = useSnap()
  const profile = useApp((s) => s.link)
  const setLink = useApp((s) => s.setLink)
  const dropLink = useApp((s) => s.dropLink)
  const setPanel = useApp((s) => s.setPanel)
  const link = snap.link
  const sent = byteSize(link.bytesSent)
  const video = byteSize(link.bytesVideoEquivalent)
  const sentPct = Math.max(MIN_BAR_PCT, (link.bytesSent / Math.max(1, link.bytesVideoEquivalent)) * 100)
  const source = LINK_PROFILES[profile].provenance
  // The profile in use has no delay to show while nothing arrives over it.
  const lost = (selected: boolean): boolean => selected && link.down

  return (
    <section className={`of-panel of-card of-in${link.down ? ' is-down' : ''}`} data-testid="link-panel" data-panel="link" data-panel-grows="1" role="dialog" aria-label="Simulated link">
      <header className="of-panel__head">
        <span className="of-link__title" data-tip="Round trip time of each simulated profile" data-tip-pos="right">
          <span className="of-strong">Delay</span>
          <span className="of-label">ms</span>
        </span>
        {link.down && <StateGlyph kind="uncertain" size={18} />}
        <button
          type="button" className="of-iconbtn of-panel__tool" data-testid="drop-link" disabled={link.down} onClick={() => dropLink(DROP_S)}
          aria-label={`Drop the simulated link for ${DROP_S} seconds`} data-tip={`Drop the link for ${DROP_S} s`} data-tip-pos="left"
        >
          <Ico icon={Unplug} size={16} />
        </button>
        <button type="button" className="of-iconbtn of-panel__close" aria-label="Close link panel" onClick={() => setPanel(null)}>
          <Ico icon={X} size={16} />
        </button>
      </header>
      <div className="of-link__profiles" role="radiogroup" aria-label="Simulated link profile">
        {ORDER.map((id) => {
          const p = LINK_PROFILES[id]
          const selected = id === profile
          return (
            <button
              key={id} type="button" role="radio" aria-checked={selected} className="of-link__row"
              aria-label={`${p.label}, ${p.rttMs} milliseconds. Source: ${p.provenance}`}
              data-tip={`Source: ${p.provenance}`} data-tip-pos="left" onClick={() => setLink(id)}
            >
              <span className="of-radio" />
              <span className="of-strong">{p.label}</span>
              <span className="of-link__scale">{!lost(selected) && <i style={{ width: `${(p.rttMs / MAX_RTT_MS) * 100}%` }} />}</span>
              <span className="of-link__rtt">{lost(selected) ? DASH : p.rttMs}</span>
            </button>
          )
        })}
      </div>
      {/* Where the selected profile's figures come from, in the panel itself and not only on hover. */}
      <p className="of-link__source" data-tip="Where the delay of the profile in use comes from" data-tip-pos="above">{source.charAt(0).toUpperCase() + source.slice(1)}</p>
      <div className="of-diet" aria-label={`Sent as counts: ${sent.value} ${sent.unit}. Continuous video would have needed ${video.value} ${video.unit}, and was never sent`}>
        <span className="of-diet__track" data-tip="Video was never sent. Size assumes 2 Mbps" data-tip-pos="above">
          <span className="of-diet__bar of-diet__bar--video" />
          <span className="of-diet__bar of-diet__bar--sent" style={{ width: `${sentPct}%` }} />
        </span>
        <div className="of-diet__key">
          <span><i className="of-diet__dot of-diet__dot--sent" />Counts <span className="of-strong">{sent.value}</span> {sent.unit}</span>
          <span><i className="of-diet__dot of-diet__dot--video" />Video <span className="of-strong">{video.value}</span> {video.unit}</span>
        </div>
      </div>
    </section>
  )
}
