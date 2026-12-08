import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { color } from '../../theme/tokens'
import type { GlyphKind } from '../lib/derive'

interface IcoProps { icon: LucideIcon; size?: number; className?: string }

/** A lucide icon at the house weight. Decorative by default: the control around it carries the label. */
export function Ico({ icon: Icon, size = 18, className }: IcoProps): ReactNode {
  return <Icon size={size} strokeWidth={1.75} className={className} aria-hidden focusable={false} />
}

/** Shared SVG pattern for the uncertain hatch. Mounted once by the root so every glyph and ring can reference it. */
export function HatchDefs(): ReactNode {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden focusable={false}>
      <defs>
        <pattern id="of-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill={color.uncertain} opacity="0.28" />
          <rect width="1.6" height="4" fill={color.uncertain} />
        </pattern>
      </defs>
    </svg>
  )
}

interface StateGlyphProps { kind: GlyphKind; size?: number }

/**
 * One shape per state, so state never rests on colour alone: a ticked circle
 * (clear), a triangle (building), a diamond (spilling), a barred octagon
 * (blocked), a hatched circle with a question mark (uncertain). Those five are
 * all a stage or a zone ever shows. The system arrow and the open ring belong
 * to an answered alert and to timeline markers: an action under way, and one
 * that changed nothing.
 */
export function StateGlyph({ kind, size = 16 }: StateGlyphProps): ReactNode {
  return (
    <svg className="of-glyph" width={size} height={size} viewBox="0 0 16 16" aria-hidden focusable={false}>
      {kind === 'clear' && (
        <>
          <circle cx="8" cy="8" r="7" fill={color.clear} />
          <path d="M4.7 8.2l2.3 2.2 4.3-4.7" fill="none" stroke={color.card} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === 'building' && (
        <>
          <path d="M8 2.2l6.2 10.9H1.8z" fill={color.building} stroke={color.building} strokeWidth="2" strokeLinejoin="round" />
          <path d="M8 6v3.4" stroke={color.ink} strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="8" cy="11.6" r="0.95" fill={color.ink} />
        </>
      )}
      {kind === 'spilling' && (
        <>
          <path d="M8 1.6L14.4 8 8 14.4 1.6 8z" fill={color.spilling} stroke={color.spilling} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M5.4 8h5.2M8.4 5.8L10.6 8l-2.2 2.2" fill="none" stroke={color.card} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === 'blocked' && (
        <>
          <path d="M5.1 1h5.8L15 5.1v5.8L10.9 15H5.1L1 10.9V5.1z" fill={color.blocked} />
          <rect x="4.2" y="6.7" width="7.6" height="2.6" rx="1" fill={color.card} />
        </>
      )}
      {kind === 'uncertain' && (
        <>
          <circle cx="8" cy="8" r="7" fill={color.card} />
          <circle cx="8" cy="8" r="6.4" fill="url(#of-hatch)" stroke={color.uncertain} strokeWidth="1.2" />
          <path d="M6.1 6.3a2 2 0 113.1 1.6c-.7.5-1.2.9-1.2 1.7" fill="none" stroke={color.ink} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="8" cy="11.9" r="0.95" fill={color.ink} />
        </>
      )}
      {kind === 'active' && (
        <>
          <circle cx="8" cy="8" r="7" fill={color.system} />
          <path d="M5 8h5.6M8.4 5.6L10.8 8l-2.4 2.4" fill="none" stroke={color.card} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === 'idle' && <circle cx="8" cy="8" r="5.2" fill={color.card} stroke={color.inkFaint} strokeWidth="1.8" />}
    </svg>
  )
}

/**
 * The brand mark: a ring in five segments, one for each stage of the journey,
 * the last one still filling. The same ring is the count over capacity gauge.
 */
export function BrandMark({ size = 32 }: { size?: number }): ReactNode {
  // Circumference of r = 8.5 is 53.4, so each of the five segments is 8.2 long with a 2.48 gap.
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden focusable={false}>
      <rect width="32" height="32" rx="10" fill={color.system} />
      <g transform="rotate(-76 16 16)" fill="none" stroke={color.card} strokeWidth="3.6">
        <circle cx="16" cy="16" r="8.5" strokeDasharray="8.2 2.48" opacity="0.42" />
        <circle cx="16" cy="16" r="8.5" strokeDasharray="8.2 2.48 8.2 2.48 8.2 2.48 8.2 100" />
      </g>
    </svg>
  )
}

/** The dashed ring of the Simulation pill, the same language as predicted lines. Used only beside that word. */
export function SimMark({ size = 10 }: { size?: number }): ReactNode {
  return (
    <svg className="of-simmark" width={size} height={size} viewBox="0 0 10 10" role="img" aria-label="simulated">
      <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 1.75" />
    </svg>
  )
}
