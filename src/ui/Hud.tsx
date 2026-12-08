import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { GLIDE_SECONDS } from '../scene/camera'
import { useApp } from '../state/store'
import { color, ease, font, radius, shadow } from '../theme/tokens'
import { Brand } from './chrome/Brand'
import { Headline } from './chrome/Headline'
import { Landing } from './chrome/Landing'
import { Rail } from './chrome/Rail'
import { ArmNames, Scoreboard } from './chrome/Scoreboard'
import { Timeline } from './chrome/Timeline'
import { TopRight } from './chrome/TopRight'
import { applyPreviewUiState } from './dev/preview'
import { StageDevice } from './devices/StageDevice'
import { IncidentSlot } from './incident/IncidentSlot'
import { PAGE_TITLE } from './lib/copy'
import { useHotkeys } from './lib/hooks'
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
 * A card that opens with a change of view eases in during the camera's move: it waits out the slow start of the
 * glide, so it does not pop over a view that has not begun to turn, and is at rest well before the camera is.
 */
const ARRIVE_MS = Math.round(GLIDE_SECONDS * 1000 * 0.3)
/** Long enough for the delayed ease-in (of-in, 340 ms) to finish before the delay is taken away again. */
const ARRIVE_HOLD_MS = ARRIVE_MS + 400

/**
 * True from a change of view (another stage, the comparison on or off) until the cards it opens have arrived.
 * A capture shot cuts the camera to its view, so there nothing waits.
 */
function useArriving(): boolean {
  const view = useApp((s) => `${s.stage}|${s.compare}`)
  const cut = useApp((s) => s.shot !== null)
  const seen = useRef(view)
  const [arriving, setArriving] = useState(false)
  // Before paint, so the card that mounts with the new view never shows a frame without its delay.
  useLayoutEffect(() => {
    if (seen.current === view) return undefined
    seen.current = view
    if (cut) return undefined
    setArriving(true)
    const timer = window.setTimeout(() => setArriving(false), ARRIVE_HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [view, cut])
  return arriving
}

/**
 * The interface that floats over the 3D scene. The root covers the screen but
 * takes no pointer events, so the scene underneath stays interactive; only
 * cards and controls do.
 */
export function Hud(): ReactNode {
  const started = useApp((s) => s.started)
  const compare = useApp((s) => s.compare)
  const panel = useApp((s) => s.panel)
  const theme = useApp((s) => s.theme)
  const arriving = useArriving()
  const root = useRef<HTMLDivElement>(null)
  useHotkeys()

  // The camera and the zone pills compose around the panels, so their boxes are measured for as long as the interface is up.
  useEffect(() => (root.current ? watchLayout(root.current) : undefined), [])

  useEffect(() => {
    document.title = PAGE_TITLE
    applyPreviewUiState()
    // The capture harness sets __ready in the finished product; ?ready=1 lets this part be captured on its own.
    if (wantsReadyFlag) (window as unknown as { __ready?: boolean }).__ready = true
  }, [])

  // The headline numbers close the right column in every view but the comparison, whose scoreboard carries the same
  // measures for both stores. So the bottom row keeps one width whatever card is open above it.
  const showHeadline = !compare

  return (
    <div ref={root} className={`of${compare ? ' of--compare' : ''}${arriving ? ' of--arriving' : ''}`} style={{ ...cssVars(theme), '--arrive': `${ARRIVE_MS}ms` } as CSSProperties}>
      <HatchDefs />
      {/* The top and bottom rows stand on paper, not on the model: a veil behind each, which the camera and the zone pills keep clear of. */}
      <div className="of-veil of-veil--top" data-panel="veil" />
      {/* The window's side edges fade to paper too, so a figure walking out of the view dims and is never cut by a hard edge. */}
      <div className="of-veil of-veil--left" />
      <div className="of-veil of-veil--right" />
      <div className="of-tl"><Brand /></div>
      <div className="of-bottom">
        <div className="of-veil of-veil--bottom" data-panel="veil" />
        {compare && <Scoreboard />}
        <Timeline />
      </div>
      {/* The comparison is about two whole stores: the journey rail and its cards would be about one of them without saying which. */}
      {!compare && (
        <div className="of-leftband">
          <Rail />
          {panel === 'privacy' ? <PrivacyPanel /> : <StageDevice />}
        </div>
      )}
      {compare && <ArmNames />}
      <TopRight />
      <div className="of-right">
        <IncidentSlot />
        {panel === 'link' && <LinkPanel />}
        {showHeadline && <Headline />}
      </div>
      {!started && <Landing />}
    </div>
  )
}
