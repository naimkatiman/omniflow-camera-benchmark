import type { ReactNode } from 'react'
import { LampCeiling, MoonStar, ShieldCheck, Thermometer, Timer } from 'lucide-react'
import { useApp } from '../../state/store'
import { PAGE_NAME } from '../lib/copy'
import { useSnap } from '../lib/hooks'
import { mmss } from '../lib/format'
import { BrandMark, Ico, SimMark } from '../widgets/glyphs'

/**
 * Top left: the mark, the name, the page, the Simulation pill, the elapsed time, and three quiet icon switches. The pill
 * says once, for the whole screen, that every figure is simulated; its dashed ring appears nowhere without that word.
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
    <header className="of-brand of-card" data-panel="brand">
      <BrandMark size={32} />
      <span className="of-brand__name">OmniFlow</span>
      <span className="of-divider" />
      <h1 className="of-brand__page">{PAGE_NAME}</h1>
      <span className="of-pill of-pill--sim"><SimMark />Simulation</span>
      {/* Not a time of day: how far into the simulated half hour the run is, behind a stopwatch and right after the word Simulation. */}
      <span className="of-brand__clock" role="timer" aria-label="Elapsed in the simulation, min:sec" data-tip="Elapsed of the run, min:sec">
        <Ico icon={Timer} size={16} className="of-faint" />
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
