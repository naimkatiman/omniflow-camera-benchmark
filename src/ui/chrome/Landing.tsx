import type { ReactNode } from 'react'
import { FastForward, FlaskConical, Gauge, MousePointerClick, Play, Store, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import { BrandMark, Ico } from '../widgets/glyphs'
import { SiteSwitch } from './SiteSwitch'

const LINES: readonly { icon: LucideIcon; text: string }[] = [
  { icon: Store, text: 'Checkout queue blocks the walkway in a festive rush.' },
  { icon: MousePointerClick, text: 'Forecasts spills, compares moves and dispatches staff phones.' },
  { icon: FlaskConical, text: 'Store simulated; camera model and 5G datasets measured.' },
]

/** Simulated second just before the charted checkout walkway spill alert (seed 7). */
const SPILL_JUMP_S = 1037

/**
 * First screen: what this is, what to press, what is simulated. The page switcher stands where it stands once
 * the store is running, so the way to the other pages is in one place before and after the start.
 */
export function Landing(): ReactNode {
  const setStarted = useApp((s) => s.setStarted)
  const setAutopilot = useApp((s) => s.setAutopilot)
  const setStage = useApp((s) => s.setStage)
  const seek = useApp((s) => s.seek)

  const jumpToSpill = (): void => {
    setAutopilot(true)
    setStage('staff')
    seek(SPILL_JUMP_S)
    setStarted(true)
  }

  return (
    <div className="of-landing of-fade">
      <SiteSwitch floating />
      <section className="of-landing__card of-card of-in" role="dialog" aria-modal="true" aria-label="OmniFlow">
        <div className="of-landing__brand">
          <BrandMark size={40} />
          <span className="of-landing__name">OmniFlow</span>
          <span className="of-pill of-pill--sim">Simulation</span>
        </div>
        <ul className="of-landing__lines">
          {LINES.map((l) => (
            <li key={l.text}><span className="of-landing__ico"><Ico icon={l.icon} size={18} /></span>{l.text}</li>
          ))}
        </ul>
        <div className="of-landing__actions">
          <button type="button" className="of-btn of-btn--primary of-btn--lg of-btn--block" data-testid="landing-play" autoFocus onClick={() => setStarted(true)}>
            <Ico icon={Play} size={18} />
            Play the surge
          </button>
          <div className="of-landing__row">
            <button type="button" className="of-btn of-btn--secondary" data-testid="landing-spill" onClick={jumpToSpill}>
              <Ico icon={FastForward} size={16} />
              Jump to queue spill
            </button>
            <a className="of-btn of-btn--secondary" href="./dashboard/" data-testid="landing-dashboard">
              <Ico icon={Gauge} size={16} />
              Dashboard
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
