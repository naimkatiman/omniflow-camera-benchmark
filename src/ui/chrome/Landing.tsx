import type { ReactNode } from 'react'
import { FastForward, FlaskConical, Gauge, MousePointerClick, Play, Store, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import { BrandMark, Ico } from '../widgets/glyphs'
import { SiteSwitch } from './SiteSwitch'
import { CHARTED_SEED, SPILL_JUMP_S } from './spillJump'

const LINES: readonly { icon: LucideIcon; text: string }[] = [
  { icon: Store, text: 'Queue spills into the walkway.' },
  { icon: MousePointerClick, text: 'Forecasts queue spills, sends tasks to staff.' },
  { icon: FlaskConical, text: 'Store and link simulated; 5G not tested here.' },
]

const DASHBOARD_HREF = `${import.meta.env.BASE_URL}dashboard/`

/**
 * First screen: what this is, what to press, what is simulated. The page switcher stands where it stands once
 * the store is running, so the way to the other pages is in one place before and after the start.
 */
export function Landing(): ReactNode {
  const setStarted = useApp((s) => s.setStarted)
  const setAutopilot = useApp((s) => s.setAutopilot)
  const setStage = useApp((s) => s.setStage)
  const seek = useApp((s) => s.seek)
  // The jump time is read off the recorded run, so on any other seed it would land at an unrelated moment.
  const charted = useApp((s) => s.seed) === CHARTED_SEED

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
            Play surge
          </button>
          <div className="of-landing__row">
            {charted && (
              <button type="button" className="of-btn of-btn--secondary" data-testid="landing-spill" onClick={jumpToSpill}>
                <Ico icon={FastForward} size={16} />
                Peak spill
              </button>
            )}
            {/* Same tab: nothing is running yet, so leaving loses nothing. */}
            <a className="of-btn of-btn--secondary" href={DASHBOARD_HREF} data-testid="landing-dashboard">
              <Ico icon={Gauge} size={16} />
              Dashboard
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
