import type { ReactNode } from 'react'
import { Braces, Clock, Info, Unplug, Video, X } from 'lucide-react'
import { useApp } from '../../state/store'
import { LINK_PROFILES } from '../../sim/layout'
import type { LinkProfileId } from '../../sim/types'
import { useSnap } from '../lib/hooks'
import { byteSize, tenths } from '../lib/format'
import { Ico, StateGlyph } from '../widgets/glyphs'

const ORDER: readonly LinkProfileId[] = ['5g', '4g', 'poor4g', 'wifi']
const DROP_S = 10
/** The video bar is the full width; the counts bar is drawn to scale but never thinner than this, so it stays visible. */
const MIN_BAR_PCT = 0.6

/** Opened from the link chip: the simulated profiles, a one-tap outage, and what the link actually carried. */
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

  return (
    <section className="of-panel of-card of-in" data-testid="link-panel" data-panel="link" data-panel-fill="1" role="dialog" aria-label="Simulated link">
      <header className="of-panel__head">
        <span className={`of-link__age${link.down ? ' is-down' : ''}`} data-tip="Age of the newest observation" data-tip-pos="right">
          {link.down ? <StateGlyph kind="uncertain" size={18} /> : <Ico icon={Clock} size={16} />}
          <span className="of-num">{link.down ? Math.round(link.ageS) : tenths(link.ageS)}</span>
          <span className="of-label">s</span>
        </span>
        <span className="of-label of-link__unit" data-tip="Round trip time, milliseconds" data-tip-pos="left">ms</span>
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
              <span className="of-link__name">
                <span className="of-strong">{p.label}</span>
                <Ico icon={Info} size={14} className="of-faint" />
              </span>
              <span className="of-link__rtt">{p.rttMs}</span>
            </button>
          )
        })}
      </div>
      <button type="button" className="of-btn of-btn--secondary of-btn--block" disabled={link.down} onClick={() => dropLink(DROP_S)}>
        <Ico icon={Unplug} size={16} />
        Drop link {DROP_S} s
      </button>
      <div className="of-diet" aria-label={`Sent as counts: ${sent.value} ${sent.unit}. Continuous video would need ${video.value} ${video.unit}`}>
        <div className="of-diet__row" data-tip="Sent over the link as counts" data-tip-pos="above">
          <Ico icon={Braces} size={16} />
          <span className="of-diet__track"><span className="of-diet__bar of-diet__bar--sent" style={{ width: `${sentPct}%` }} /></span>
          <span className="of-diet__value"><span className="of-strong">{sent.value}</span> {sent.unit}</span>
        </div>
        <div className="of-diet__row" data-tip="What continuous video would have needed" data-tip-pos="above">
          <Ico icon={Video} size={16} />
          <span className="of-diet__track"><span className="of-diet__bar of-diet__bar--video" /></span>
          <span className="of-diet__value"><span className="of-strong">{video.value}</span> {video.unit}</span>
        </div>
        <span className="of-label of-diet__note">assumes 2 Mbps video</span>
      </div>
    </section>
  )
}
