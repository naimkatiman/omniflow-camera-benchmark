import type { ReactNode } from 'react'
import { FlaskConical, MousePointerClick, Play, Store, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import { BrandMark, Ico } from '../widgets/glyphs'
import { SiteSwitch } from './SiteSwitch'

const LINES: readonly { icon: LucideIcon; text: string }[] = [
  { icon: Store, text: 'One store. One festive sale surge.' },
  { icon: MousePointerClick, text: 'Pick a stage. Decide each alert.' },
  { icon: FlaskConical, text: 'Shoppers, sensors and link are simulated.' },
]

/**
 * First screen: what this is, what to press, what is simulated. The page switcher stands where it stands once
 * the store is running, so the way to the other pages is in one place before and after the start.
 */
export function Landing(): ReactNode {
  const setStarted = useApp((s) => s.setStarted)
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
        <button type="button" className="of-btn of-btn--primary of-btn--lg of-btn--block" data-testid="landing-play" autoFocus onClick={() => setStarted(true)}>
          <Ico icon={Play} size={18} />
          Play the surge
        </button>
      </section>
    </div>
  )
}
