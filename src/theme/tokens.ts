/** Design tokens. The single source for colour in both the 3D scene and the interface. See docs/ART_DIRECTION.md. */
import type { DataQuality, ZoneState } from '../sim/types'

export const color = {
  paper: '#F4F5F7',
  model: '#FBFBFC',
  floor: '#E9EBEE',
  floorLetter: '#D3D7DD',
  ink: '#14171C',
  inkSoft: '#5B6472',
  inkFaint: '#9AA2AE',
  line: '#DDE1E6',
  card: '#FFFFFF',
  system: '#2F5BEA',
  systemSoft: '#E8EDFD',
  clear: '#1E9E6A',
  building: '#F2A900',
  spilling: '#F26A1B',
  blocked: '#E5352B',
  uncertain: '#8A93A0',
  gold: '#D9A441',
  /**
   * Festive crimson: deep and towards wine, a clear step in hue and value away from `blocked`, so a lantern, the
   * banner or a curtain hem can never be read as an alert. Pure red belongs to crowd state alone.
   */
  maroon: '#6B1329',
  raya: '#1F6F5C',
  garmentStone: '#C9CED6',
} as const

export type Theme = 'cny' | 'raya'

/**
 * How much of their colour the festive props keep while the link is stale or lost. In that state the people and the
 * zones go grey, and props at full colour became the loudest things on screen, ahead of the Uncertain marks.
 * The share is of the paint before light and tone curve, where a given cut shows about half as strongly: on screen
 * this is a fifth less saturated.
 */
export const FESTIVE_SATURATION_UNSEEN = 0.6

export const stateColor: Record<ZoneState, string> = {
  clear: color.clear,
  building: color.building,
  spilling: color.spilling,
  blocked: color.blocked,
}

export const stateWord: Record<ZoneState, string> = {
  clear: 'Clear',
  building: 'Building',
  spilling: 'Spilling',
  blocked: 'Blocked',
}

/** Colour and word for a zone, taking data quality into account: stale or lost data is always shown as uncertain. */
export function zoneLook(state: ZoneState, quality: DataQuality): { color: string; word: string; uncertain: boolean } {
  if (quality !== 'good') return { color: color.uncertain, word: quality === 'lost' ? 'Link lost' : 'Uncertain', uncertain: true }
  return { color: stateColor[state], word: stateWord[state], uncertain: false }
}

export const font = {
  family: "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif",
} as const

export const radius = { card: 16, pill: 999, chip: 10 } as const
export const shadow = {
  card: '0 1px 2px rgba(20,23,28,0.06), 0 12px 32px -8px rgba(20,23,28,0.16)',
  lift: '0 2px 4px rgba(20,23,28,0.08), 0 24px 48px -12px rgba(20,23,28,0.22)',
} as const
export const ease = { out: 'cubic-bezier(0.22, 1, 0.36, 1)', inOut: 'cubic-bezier(0.65, 0, 0.35, 1)' } as const
