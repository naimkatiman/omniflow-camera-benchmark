import { useState, type ReactNode } from 'react'
import { ChevronDown, ScanFace, Smartphone, Video, Waypoints, X, type LucideIcon } from 'lucide-react'
import { useApp } from '../../state/store'
import { useSnap } from '../lib/hooks'
import { byteSize } from '../lib/format'
import { Ico } from '../widgets/glyphs'

const NEVER: readonly { icon: LucideIcon; label: string }[] = [
  { icon: ScanFace, label: 'Faces' },
  { icon: Video, label: 'Video' },
  { icon: Smartphone, label: 'Device ids' },
  { icon: Waypoints, label: 'Per-person tracks' },
]

/** Opened from the shield by the brand: what the sensor layer never collects, and the proof in the payload itself. */
export function PrivacyPanel(): ReactNode {
  const snap = useSnap()
  const setPanel = useApp((s) => s.setPanel)
  const [showPayload, setShowPayload] = useState(false)
  const sent = byteSize(snap.link.bytesSent)
  const latest = snap.events[snap.events.length - 1]

  return (
    <section className="of-privacy of-card of-in of-in--left" data-testid="privacy-panel" data-panel="privacy" data-panel-grows="1" role="dialog" aria-label="Privacy">
      <header className="of-panel__head">
        <span className="of-label">Never collected</span>
        <button type="button" className="of-iconbtn of-panel__close" aria-label="Close privacy panel" onClick={() => setPanel(null)}>
          <Ico icon={X} size={16} />
        </button>
      </header>
      <ul className="of-privacy__never">
        {NEVER.map((n) => (
          <li key={n.label}>
            <span className="of-privacy__struck"><Ico icon={n.icon} size={18} /></span>
            {n.label}
          </li>
        ))}
      </ul>
      <div className="of-privacy__counters">
        <div><span className="of-num">0</span><span className="of-label">Frames stored</span></div>
        <div><span className="of-num">0</span><span className="of-label">Faces recognised</span></div>
        <div><span className="of-num">{sent.value}</span><span className="of-label">{sent.unit} sent</span></div>
      </div>
      <button type="button" className="of-privacy__toggle" aria-expanded={showPayload} onClick={() => setShowPayload(!showPayload)}>
        Show payload
        <Ico icon={ChevronDown} size={16} />
      </button>
      {showPayload && (
        <pre className="of-privacy__payload of-fade">{latest ? JSON.stringify(latest, null, 1) : '{}'}</pre>
      )}
    </section>
  )
}
