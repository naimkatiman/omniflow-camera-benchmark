import type { ReactNode } from 'react'
import { Camera, ChartColumn, FlaskConical, MousePointerClick, Play, Smartphone, Store, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import { BrandMark, Ico } from '../widgets/glyphs'
import '../styles/landing.css'

const LINES: readonly { icon: LucideIcon; text: string }[] = [
  { icon: Store, text: 'One store. One festive sale surge.' },
  { icon: MousePointerClick, text: 'Pick a stage. Decide each alert.' },
  { icon: FlaskConical, text: 'Shoppers, sensors and link are simulated.' },
]

/** The public site this store twin is one part of. Its landing page links back here. */
const SITE = 'https://omniflow-camera-benchmark.pages.dev/'

/**
 * The measured side of OmniFlow, beside the simulated store: the checkout model built on the recorded
 * camera run, the camera benchmark itself, and the two-device trial over a real connection.
 */
const TOOLS: readonly { icon: LucideIcon; text: string; href: string }[] = [
  // index.html spelled out: the development server does not resolve a bare folder under public/.
  { icon: ChartColumn, text: 'Checkout analysis', href: `${import.meta.env.BASE_URL}analysis/index.html` },
  { icon: Camera, text: 'Camera evidence', href: `${SITE}benchmark.html` },
  { icon: Smartphone, text: 'Mobile trial', href: 'https://omniflow-live-uplink.m-naim.workers.dev/' },
]

/** First screen: what this is, what to press, what is simulated, and the way to the rest of the site. */
export function Landing(): ReactNode {
  const setStarted = useApp((s) => s.setStarted)
  return (
    <div className="of-landing of-fade">
      <section className="of-landing__card of-card of-in" role="dialog" aria-modal="true" aria-label="OmniFlow">
        <div className="of-landing__brand">
          <a className="of-landing__home" href={SITE} aria-label="OmniFlow home">
            <BrandMark size={40} />
            <span className="of-landing__name">OmniFlow</span>
          </a>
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
        <nav className="of-landing__tools" aria-label="Measured evidence and tools">
          {TOOLS.map((t) => (
            <a key={t.text} className="of-btn of-btn--text" href={t.href}>
              <Ico icon={t.icon} size={16} />
              {t.text}
            </a>
          ))}
        </nav>
      </section>
    </div>
  )
}
