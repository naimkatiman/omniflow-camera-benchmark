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
import { MEASURED_5G, NEAR_PUBLISHED_5G } from './measured5g'

const ORDER: readonly LinkProfileId[] = ['5g', '5g_trace', '4g', '4g_trace', 'poor4g', 'wifi']
const DROP_S = 10
const LONG_DROP_S = 60
const CAM_COUNT = CAMERA_NODES.length
const VIDEO_MBPS = SENSE.videoMbpsPerCamera
/** How many cameras' video a link's uplink would have room for. Room only: the engine never sends video. */
const camsFitOf = (upMbps: number): number => Math.min(CAM_COUNT, Math.floor(upMbps / VIDEO_MBPS))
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
            <span className="of-link__title" data-tip={`Round trip delay, and how many of the ${CAM_COUNT} cameras' video the uplink would have room for (video is never sent)`} data-tip-pos="right">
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
              aria-label={`Drop the simulated link for ${LONG_DROP_S} seconds`} data-tip={`Drop link ${LONG_DROP_S} s`} data-tip-pos="left"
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
              const liveRtt = selected && p.trace ? link.rttMs : p.rttMs
              const liveUp = selected && p.trace && link.upMbps !== undefined ? link.upMbps : p.upMbps
              const cams = camsFitOf(liveUp)
              // A rule of the model, said as one: it is not a measured effect of the link.
              const floorNote = cams === 0 ? ' The model sends staff to check each alert on the floor first.' : ''
              return (
                <button
                  key={id} type="button" role="radio" aria-checked={selected} className="of-link__row"
                  aria-label={`${p.label}, ${Math.round(liveRtt)} milliseconds, video of ${cams} of ${CAM_COUNT} cameras would fit.${floorNote} Source: ${p.provenance}`}
                  data-tip={`${liveUp.toFixed(1)} Mbps up (${cams}/${CAM_COUNT} cameras' video would fit).${floorNote} Source: ${p.provenance}`} data-tip-pos="left" onClick={() => setLink(id)}
                >
                  <span className="of-radio" />
                  <span className="of-strong">{p.label}</span>
                  <span className="of-link__scale"><i style={{ width: `${Math.min(100, (liveRtt / MAX_RTT_MS) * 100)}%` }} /></span>
                  <span className="of-link__rtt">{Math.round(liveRtt)}</span>
                  <span className={`of-link__cams${cams === 0 ? ' is-none' : ''}`} aria-hidden>
                    <Ico icon={Camera} size={12} />{cams}/{CAM_COUNT}
                  </span>
                </button>
              )
            })}
          </div>
          {/* Where the selected profile's figures come from, in the panel itself and not only on hover. */}
          <p className="of-link__source" data-tip="Where the delay of the profile in use comes from" data-tip-pos="above">
            {LINK_PROFILES[profile].trace
              ? `Replaying others' trace in the simulation: ${link.rttMs.toFixed(1)} ms · ${(link.upMbps ?? LINK_PROFILES[profile].upMbps).toFixed(1)} Mbps up (${source})`
              : `${source.charAt(0).toUpperCase() + source.slice(1)}${profile === '5g' ? `, ${NEAR_PUBLISHED_5G}` : ''}`}
          </p>
          {/* Others' published measurements, for scale. This prototype has not measured 5G, and the panel says so. */}
          <div className="of-link__measured" role="group" aria-label="5G measured by others">
            {/* Outlined: the outline marks other people's figures, so these cannot be read as this prototype's own. */}
            <span className="of-pill of-pill--line of-link__mtag">5G measured by others</span>
            <ul className="of-link__mlist">
              {MEASURED_5G.map((row) => (
                <li key={row.label} tabIndex={0} data-tip={row.tip} data-tip-pos="left">
                  <span className="of-label">{row.label}</span>
                  <span className="of-strong">{row.value}</span>
                </li>
              ))}
            </ul>
            <p className="of-link__untested">A phone on a 5G network: not yet tested.</p>
          </div>
          <div className="of-diet" aria-label={`Sent as counts: ${sent.value} ${sent.unit} a minute. Continuous video would need ${video.value} ${video.unit} a minute, and is never sent`}>
            <span className="of-diet__track" data-tip={`Video is never sent. Size assumes ${VIDEO_MBPS} Mbps per camera`} data-tip-pos="above">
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
