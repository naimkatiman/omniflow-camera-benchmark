import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useApp } from '../state/store'
import { color, ease, font, radius, shadow } from '../theme/tokens'
import { Brand } from './chrome/Brand'
import { Headline } from './chrome/Headline'
import { Landing } from './chrome/Landing'
import { Rail } from './chrome/Rail'
import { Scoreboard } from './chrome/Scoreboard'
import { Timeline } from './chrome/Timeline'
import { TopRight } from './chrome/TopRight'
import { applyPreviewUiState } from './dev/preview'
import { StageDevice } from './devices/StageDevice'
import { IncidentSlot } from './incident/IncidentSlot'
import { pickIncident } from './lib/derive'
import { useHotkeys, useSnap } from './lib/hooks'
import { watchLayout } from './lib/layout'
import { LinkPanel } from './panels/LinkPanel'
import { PrivacyPanel } from './panels/PrivacyPanel'
import { HatchDefs } from './widgets/glyphs'
import './styles/base.css'
import './styles/chrome.css'
import './styles/cards.css'
import './styles/devices.css'

/** Every colour the stylesheets use, handed over from the design tokens so CSS never names a colour itself. */
function cssVars(theme: 'cny' | 'raya'): CSSProperties {
  const vars: Record<string, string> = {
    '--paper': color.paper, '--model': color.model, '--floor': color.floor, '--ink': color.ink, '--ink-soft': color.inkSoft,
    '--ink-faint': color.inkFaint, '--line': color.line, '--card': color.card, '--system': color.system,
    '--system-soft': color.systemSoft, '--clear': color.clear, '--building': color.building, '--spilling': color.spilling,
    '--blocked': color.blocked, '--uncertain': color.uncertain, '--gold': color.gold,
    '--festive': theme === 'cny' ? color.maroon : color.raya,
    '--font': font.family, '--r-card': `${radius.card}px`, '--r-chip': `${radius.chip}px`,
    '--shadow-card': shadow.card, '--shadow-lift': shadow.lift, '--ease-out': ease.out, '--ease-in-out': ease.inOut,
  }
  return vars as CSSProperties
}

const wantsReadyFlag = new URLSearchParams(window.location.search).get('ready') === '1'

/**
 * The interface that floats over the 3D scene. The root covers the screen but
 * takes no pointer events, so the scene underneath stays interactive; only
 * cards and controls do.
 */
export function Hud(): ReactNode {
  const snap = useSnap()
  const started = useApp((s) => s.started)
  const compare = useApp((s) => s.compare)
  const panel = useApp((s) => s.panel)
  const stage = useApp((s) => s.stage)
  const theme = useApp((s) => s.theme)
  const root = useRef<HTMLDivElement>(null)
  useHotkeys()

  // The camera and the zone pills compose around the panels, so their boxes are measured for as long as the interface is up.
  useEffect(() => (root.current ? watchLayout(root.current) : undefined), [])

  useEffect(() => {
    applyPreviewUiState()
    // The capture harness sets __ready in the finished product; ?ready=1 lets this part be captured on its own.
    if (wantsReadyFlag) (window as unknown as { __ready?: boolean }).__ready = true
  }, [])

  // The right column is one stack. A full incident card or an open panel needs its height, so the headline yields.
  const fullCard = pickIncident(snap, stage).full
  const showHeadline = !compare && panel !== 'link' && !fullCard

  return (
    <div ref={root} className={`of${compare ? ' of--compare' : ''}`} style={cssVars(theme)}>
      <HatchDefs />
      <div className="of-tl"><Brand /></div>
      <div className="of-leftband" data-band>
        <Rail />
        {panel === 'privacy' ? <PrivacyPanel /> : <StageDevice />}
      </div>
      <TopRight />
      <div className="of-right" data-band>
        <IncidentSlot />
        {panel === 'link' && <LinkPanel />}
        {showHeadline && <Headline />}
      </div>
      <div className="of-bottom">
        {compare && <Scoreboard />}
        <Timeline />
      </div>
      {!started && <Landing />}
    </div>
  )
}
