import type { ReactNode } from 'react'
import { LampCeiling, MoonStar, ShieldCheck, Thermometer } from 'lucide-react'
import { useApp } from '../../state/store'
import { useSnap } from '../lib/hooks'
import { mmss } from '../lib/format'
import { BrandMark, Ico, SimMark } from '../widgets/glyphs'

/**
 * Top left: the mark, the name, the Simulation pill, the scenario clock, and three quiet icon switches. The pill
 * carries the dashed ring that tags simulated values everywhere else, so this is where that ring gets its word.
 */
export function Brand(): ReactNode {
  const snap = useSnap()
  const theme = useApp((s) => s.theme)
  const heatOn = useApp((s) => s.heatOn)
  const panel = useApp((s) => s.panel)
  const setTheme = useApp((s) => s.setTheme)
  const setHeatOn = useApp((s) => s.setHeatOn)
  const setPanel = useApp((s) => s.setPanel)
  const nextTheme = theme === 'cny' ? 'raya' : 'cny'

  return (
    <header className="of-brand of-card" data-panel="brand" data-panel-row="1">
      <BrandMark size={32} />
      <span className="of-brand__name">OmniFlow</span>
      <span className="of-pill of-pill--sim"><SimMark />Simulation</span>
      <span className="of-divider" />
      <span className="of-brand__clock" role="timer" aria-label="Scenario time">
        <span className="of-strong">{mmss(snap.timeS)}</span>
        <span className="of-faint"> / {mmss(snap.durationS)}</span>
      </span>
      <span className="of-divider" />
      <button
        type="button" className="of-iconbtn" onClick={() => setTheme(nextTheme)}
        aria-label={`Festive theme: ${theme === 'cny' ? 'Chinese New Year' : 'Hari Raya'}. Switch`}
        data-tip={theme === 'cny' ? 'Theme: CNY' : 'Theme: Raya'}
      >
        <Ico icon={theme === 'cny' ? LampCeiling : MoonStar} />
      </button>
      <button
        type="button" className="of-iconbtn" onClick={() => setHeatOn(!heatOn)} aria-pressed={heatOn}
        aria-label="Crowd heat on the floor" data-tip={heatOn ? 'Heat on' : 'Heat off'}
      >
        <Ico icon={Thermometer} />
      </button>
      <button
        type="button" className="of-iconbtn" onClick={() => setPanel(panel === 'privacy' ? null : 'privacy')}
        aria-expanded={panel === 'privacy'} aria-label="Privacy: what is collected" data-tip="Privacy"
      >
        <Ico icon={ShieldCheck} />
      </button>
    </header>
  )
}
