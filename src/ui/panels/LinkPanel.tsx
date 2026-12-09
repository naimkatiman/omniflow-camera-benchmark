import type { ReactNode } from 'react'
import { Camera, Check, Eye, Pause, Smartphone, Unplug, WifiOff, X } from 'lucide-react'
import { useApp } from '../../state/store'
import { CAMERA_NODES, LINK_PROFILES } from '../../sim/layout'
import { SENSE } from '../../sim/params'
import type { LinkProfileId, Snapshot } from '../../sim/types'
import { ACTIONS } from '../lib/copy'
import { isOnHold, openIncidents } from '../lib/derive'
import { useSnap } from '../lib/hooks'
import { byteSize, mmss, type ByteSize } from '../lib/format'
import { Ico, StateGlyph } from '../widgets/glyphs'

const ORDER: readonly LinkProfileId[] = ['5g', '4g', 'poor4g', 'wifi']
const DROP_S = 10
const LONG_DROP_S = 60
const CAM_COUNT = CAMERA_NODES.length
/** Live verification cameras that fit on a link's uplink at 2 Mbps per camera. */
const liveCamsOf = (upMbps: number): number => Math.min(CAM_COUNT, Math.floor(upMbps / SENSE.videoMbpsPerCamera))
/** Measured 5G dataset benchmarks (public/dashboard/5g-dataset.json). */
const MEASURED_5G: readonly { label: string; value: string; tip: string }[] = [
  { label: 'Ookla H1 2026 (U Mobile)', value: '31 ms · 34.4 Mbps', tip: 'Malaysia Speedtest Intelligence Jan-Jun 2026: 348.73 Mbps down, 34.38 Mbps up, 31 ms latency' },
  { label: 'IFIP 2024 (7,310 cells)', value: '24.2 vs 14.0 Mbps', tip: '75.7% of measured 5G cells fit all 5 live 2 Mbps cameras vs 59.5% on 4G LTE' },
  { label: 'SIGCOMM 2022 (walking)', value: '14.5 vs 34.2 ms', tip: 'Walking smartphone RTT: 14.5 ms median (p90 19.0 ms) on 5G vs 34.2 ms (p90 80.7 ms) on 4G' },
]
/** The video bar is the full width; the counts part is drawn to scale but never thinner than this, so it stays visible. */
const MIN_BAR_PCT = 1
/** The longest delay among the profiles is the full bar, so the four bars are one scale. */
const MAX_RTT_MS = Math.max(...ORDER.map((id) => LINK_PROFILES[id].rttMs))

/** A total of the run so far as a rate, so the figure has a time base and does not grow with the clock. */
function perMinute(bytes: number, elapsedS: number): ByteSize {
  return byteSize((bytes / Math.max(1, elapsedS)) * 60)
}

/**
 * The link is down. The comparison of profiles has nothing to say now, so the panel answers the three questions of
 * the moment instead: what is known (the counts on screen, and how old they are), what that stops (alerts wait),
 * what still works (the staff phones, which the engine reaches without the count link), and what to do, which is
 * the one action the engine offers on old data: send someone to look.
 */
function Lost({ snap }: { snap: Snapshot }): ReactNode {
  const decide = useApp((s) => s.decide)
  const setPanel = useApp((s) => s.setPanel)
  const held = openIncidents(snap).filter(isOnHold)
  const first = held[0]
  return (
    <>
      <header className="of-panel__head">
        <StateGlyph kind="uncertain" size={18} />
        <span className="of-link__title" role="timer" aria-label={`The counts on screen are ${Math.round(snap.link.ageS)} seconds old`}>
          <span className="of-strong">Counts</span>
          <span className="of-strong of-link__age">{mmss(snap.link.ageS)}</span>
          <span className="of-label">old</span>
        </span>
        <button type="button" className="of-iconbtn of-panel__close" aria-label="Close link panel" onClick={() => setPanel(null)}>
          <Ico icon={X} size={16} />
        </button>
      </header>
      <ul className="of-link__facts">
        <li data-tip="Alerts raised on old counts wait: no option is recommended" data-tip-pos="left">
          <Ico icon={Pause} size={16} />
          <span className="of-label">Alerts</span>
          <span className="of-strong">{held.length > 0 ? `${held.length} on hold` : 'None'}</span>
        </li>
        <li data-tip="Tasks and replies reach the staff phones without the count link" data-tip-pos="left">
          <Ico icon={Smartphone} size={16} />
          <span className="of-label">Staff phones</span>
          <span className="of-strong of-link__ok"><Ico icon={Check} size={16} />Connected</span>
        </li>
      </ul>
      {first && (
        <button
          type="button" className="of-btn of-btn--primary of-btn--block" data-testid="link-verify"
          onClick={() => decide(first.id, 'dispatch', 'verify_on_floor')}
        >
          <Ico icon={Eye} size={16} />
          {ACTIONS.verify_on_floor.name}
        </button>
      )}
    </>
  )
}

/**
 * Opened from the link chip, which already carries the age of the newest count. With the link up: the simulated
 * profiles as one delay scale, the one in use selected, with where its figures come from, and what the link carries
 * a minute against what video would need. The outage is a small switch in the header. With the link down the panel
 * is the lost-link summary above; the comparison comes back with the link.
 */
export function LinkPanel(): ReactNode {
  const snap = useSnap()
  const profile = useApp((s) => s.link)
  const setLink = useApp((s) => s.setLink)
  const dropLink = useApp((s) => s.dropLink)
  const setPanel = useApp((s) => s.setPanel)
  const link = snap.link
  const sent = perMinute(link.bytesSent, snap.timeS)
  const video = perMinute(link.bytesVideoEquivalent, snap.timeS)
  const sentPct = Math.max(MIN_BAR_PCT, (link.bytesSent / Math.max(1, link.bytesVideoEquivalent)) * 100)
  const source = LINK_PROFILES[profile].provenance

  return (
    <section className={`of-panel of-card of-in${link.down ? ' is-down' : ''}`} data-testid="link-panel" data-panel="link" data-panel-grows="1" role="dialog" aria-label="Simulated link">
      {link.down ? <Lost snap={snap} /> : (
        <>
          <header className="of-panel__head">
            <span className="of-link__title" data-tip="Round trip delay and live verification camera capacity per link" data-tip-pos="right">
              <span className="of-strong">Delay</span>
              <span className="of-label">ms · cams</span>
            </span>
            <button
              type="button" className="of-iconbtn of-panel__tool" data-testid="drop-link" onClick={() => dropLink(DROP_S)}
              aria-label={`Drop the simulated link for ${DROP_S} seconds`} data-tip={`Drop link ${DROP_S} s`} data-tip-pos="left"
            >
              <Ico icon={Unplug} size={16} />
            </button>
            <button
              type="button" className="of-iconbtn of-panel__tool" data-testid="drop-link-60" onClick={() => dropLink(LONG_DROP_S)}
              aria-label={`Drop the simulated link for ${LONG_DROP_S} seconds`} data-tip={`Drop link ${LONG_DROP_S} s (misses spill alert)`} data-tip-pos="left"
            >
              <Ico icon={WifiOff} size={16} />
            </button>
            <button type="button" className="of-iconbtn of-panel__close" aria-label="Close link panel" onClick={() => setPanel(null)}>
              <Ico icon={X} size={16} />
            </button>
          </header>
          <div className="of-link__profiles" role="radiogroup" aria-label="Simulated link profile">
            {ORDER.map((id) => {
              const p = LINK_PROFILES[id]
              const selected = id === profile
              const cams = liveCamsOf(p.upMbps)
              return (
                <button
                  key={id} type="button" role="radio" aria-checked={selected} className="of-link__row"
                  aria-label={`${p.label}, ${p.rttMs} milliseconds, ${cams} of ${CAM_COUNT} live cameras. Source: ${p.provenance}`}
                  data-tip={`${p.upMbps} Mbps up (${cams}/${CAM_COUNT} live video checks). Source: ${p.provenance}`} data-tip-pos="left" onClick={() => setLink(id)}
                >
                  <span className="of-radio" />
                  <span className="of-strong">{p.label}</span>
                  <span className="of-link__scale"><i style={{ width: `${(p.rttMs / MAX_RTT_MS) * 100}%` }} /></span>
                  <span className="of-link__rtt">{p.rttMs}</span>
                  <span className={`of-link__cams${cams === 0 ? ' is-none' : ''}`} aria-hidden>
                    <Ico icon={Camera} size={12} />{cams}/{CAM_COUNT}
                  </span>
                </button>
              )
            })}
          </div>
          {/* Where the selected profile's figures come from, in the panel itself and not only on hover. */}
          <p className="of-link__source" data-tip="Where the delay of the profile in use comes from" data-tip-pos="above">
            {profile === '5g' ? 'Calibrated to Ookla H1 2026 U Mobile 5G median (31 ms, 34.4 Mbps up)' : source.charAt(0).toUpperCase() + source.slice(1)}
          </p>
          <div className="of-link__measured" aria-label="Measured 5G datasets">
            <span className="of-link__mtag">Measured 5G datasets</span>
            <ul className="of-link__mlist">
              {MEASURED_5G.map((row) => (
                <li key={row.label} data-tip={row.tip} data-tip-pos="left">
                  <span className="of-label">{row.label}</span>
                  <span className="of-strong">{row.value}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="of-diet" aria-label={`Sent as counts: ${sent.value} ${sent.unit} a minute. Continuous video would need ${video.value} ${video.unit} a minute, and is never sent`}>
            <span className="of-diet__track" data-tip="Video is never sent. Size assumes 2 Mbps" data-tip-pos="above">
              <span className="of-diet__bar of-diet__bar--video" />
              <span className="of-diet__bar of-diet__bar--sent" style={{ width: `${sentPct}%` }} />
            </span>
            <div className="of-diet__key">
              <span><i className="of-diet__dot of-diet__dot--sent" />Counts <span className="of-strong">{sent.value}</span> {sent.unit}/min</span>
              <span><i className="of-diet__dot of-diet__dot--video" />Video <span className="of-strong">{video.value}</span> {video.unit}/min</span>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
