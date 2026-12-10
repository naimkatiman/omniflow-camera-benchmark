// Built-in glyphs: the fallback for every VectorCraft icon the content names, the state badges
// (the product's five shapes) and the brand mark. Same family as public/art: 24 px grid,
// 1.75 px round-capped strokes in ink. Used until, or instead of, the art file loading.

import type { ZoneState } from '../contracts'
import { svgFromString } from './dom'

const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"'

const ICONS: Record<string, string> = {
  'icon-enter': '<path d="M4 21h16"/><path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><circle cx="14.6" cy="12.5" r="0.4" fill="currentColor"/>',
  'icon-browse': '<path d="M3 12.2V4.5A1.5 1.5 0 0 1 4.5 3h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-7.1 7.1a1.5 1.5 0 0 1-2.1 0z"/><circle cx="7.8" cy="7.8" r="1.4"/>',
  'icon-tryon': '<path d="M8.5 3 4 5.5 2.5 10l3 1.2V21h13V11.2l3-1.2L20 5.5 15.5 3a3.5 3.5 0 0 1-7 0z"/>',
  'icon-pay': '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6.5 15h4"/>',
  'icon-operate': '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M18 14.5a5.5 5.5 0 0 1 3 5.5"/>',
  'sensor-counter': '<path d="M3 8h13M13 5l3 3-3 3"/><path d="M21 16H8M11 13l-3 3 3 3"/>',
  'sensor-heatmap': '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  'sensor-room': '<path d="M5 21V4h9v17"/><path d="M3 21h13"/><circle cx="11.5" cy="12.5" r="0.4" fill="currentColor"/><path d="M17.5 8a4 4 0 0 1 0 6M20 5.5a7.5 7.5 0 0 1 0 11"/>',
  'sensor-pos': '<path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  'sensor-skills': '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="9.5" r="2.6"/><path d="M8 17a4 4 0 0 1 8 0"/>',
  tick: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7 5.5-5.5"/>',
  pending: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 2.6"/><path d="M12 7.5V12l3 2"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.2" r="0.5" fill="currentColor"/>',
  'phone-small': '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  'link-out': '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
  'no-camera': '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H15a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 15 18H4.5A1.5 1.5 0 0 1 3 16.5z"/><path d="m16.5 10.5 4.5-2.5v8l-4.5-2.5"/><path d="M3 3l18 18"/>',
  arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
}

export function hasBuiltinIcon(name: string): boolean {
  return name in ICONS
}

/** A built-in icon as an SVG element, or null if the name is unknown. */
export function builtinIcon(name: string): SVGSVGElement | null {
  const body = ICONS[name]
  if (!body) return null
  return svgFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ${STROKE} aria-hidden="true" focusable="false">${body}</svg>`)
}

/** The OmniFlow mark, redrawn from the product favicon: a blue tile with a segmented ring. */
export function markSvg(): SVGSVGElement | null {
  return svgFromString(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
      '<rect width="32" height="32" rx="10" fill="#2F5BEA"/>' +
      '<g transform="rotate(-76 16 16)" fill="none" stroke="#FFFFFF" stroke-width="3.6">' +
      '<circle cx="16" cy="16" r="8.5" stroke-dasharray="8.2 2.48" opacity="0.42"/>' +
      '<circle cx="16" cy="16" r="8.5" stroke-dasharray="8.2 2.48 8.2 2.48 8.2 2.48 8.2 100"/>' +
      '</g></svg>',
  )
}

type Shown = Exclude<ZoneState, 'none'>

/** One shape per state (the product's StateGlyph): ticked circle, triangle, diamond, barred octagon, hatched circle. */
export function stateGlyph(state: Shown): SVGSVGElement | null {
  const parts: Record<Shown, string> = {
    clear:
      '<circle cx="8" cy="8" r="7" fill="#1E9E6A"/><path d="M4.7 8.2l2.3 2.2 4.3-4.7" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    building:
      '<path d="M8 2.2l6.2 10.9H1.8z" fill="#F2A900" stroke="#F2A900" stroke-width="2" stroke-linejoin="round"/><path d="M8 6v3.4" stroke="#14171C" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11.6" r="0.95" fill="#14171C"/>',
    spilling:
      '<path d="M8 1.6L14.4 8 8 14.4 1.6 8z" fill="#F26A1B" stroke="#F26A1B" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.4 8h5.2M8.4 5.8L10.6 8l-2.2 2.2" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    blocked: '<path d="M5.1 1h5.8L15 5.1v5.8L10.9 15H5.1L1 10.9V5.1z" fill="#E5352B"/><rect x="4.2" y="6.7" width="7.6" height="2.6" rx="1" fill="#FFFFFF"/>',
    uncertain:
      '<defs><pattern id="g-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="#8A93A0" opacity="0.28"/><rect width="1.6" height="4" fill="#8A93A0"/></pattern></defs>' +
      '<circle cx="8" cy="8" r="7" fill="#FFFFFF"/><circle cx="8" cy="8" r="6.4" fill="url(#g-hatch)" stroke="#8A93A0" stroke-width="1.2"/><path d="M6.1 6.3a2 2 0 113.1 1.6c-.7.5-1.2.9-1.2 1.7" fill="none" stroke="#14171C" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.9" r="0.95" fill="#14171C"/>',
  }
  return svgFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${parts[state]}</svg>`)
}

export const STATE_WORD: Record<Shown, string> = {
  clear: 'Clear',
  building: 'Building',
  spilling: 'Spilling',
  blocked: 'Blocked',
  uncertain: 'Uncertain',
}

export const STATE_COLOR: Record<Shown, string> = {
  clear: '#1E9E6A',
  building: '#F2A900',
  spilling: '#F26A1B',
  blocked: '#E5352B',
  uncertain: '#8A93A0',
}
