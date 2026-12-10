// Identity colours and the calibration that keeps them true under the product's light rig.
// Ported from the product's src/theme/tokens.ts and src/scene/lighting.ts.
import { Color } from 'three'
import type { ZoneState } from '../contracts'

export const TOKEN = {
  paper: '#F4F5F7',
  model: '#FBFBFC',
  floor: '#E9EBEE',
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
  maroon: '#6B1329',
  raya: '#1F6F5C',
} as const

/**
 * Exact inverse of the Khronos PBR neutral tone curve: the linear colour the curve maps onto the target.
 * Undoes highlight desaturation, shoulder compression and toe offset, in that order.
 */
function beforeToneMap(target: Color): Color {
  const start = 0.8 - 0.04
  const desaturation = 0.15
  const d = 1 - start
  let r = target.r
  let g = target.g
  let b = target.b
  const newPeak = Math.max(r, g, b)
  if (newPeak >= start) {
    // Capped just under 1: the curve only reaches white at infinity.
    const peak = (d * d) / (1 - Math.min(newPeak, 0.985)) + start - d
    const mix = 1 - 1 / (desaturation * (peak - newPeak) + 1)
    const k = peak / newPeak
    r = ((r - newPeak * mix) / (1 - mix)) * k
    g = ((g - newPeak * mix) / (1 - mix)) * k
    b = ((b - newPeak * mix) / (1 - mix)) * k
  }
  const low = Math.min(r, g, b)
  const lowBefore = low < 0.04 ? Math.sqrt(Math.max(0, low) / 6.25) : low + 0.04
  const offset = lowBefore - low
  return new Color(r + offset, g + offset, b + offset)
}

/** A colour that is not lit (floor marks, screens, the backdrop) and should display as the token after the tone curve. */
export function unlit(hex: string): Color {
  return beforeToneMap(new Color(hex))
}

/** Highest albedo a painted surface may have. */
const MAX_ALBEDO = 0.94

/** Albedo for a lit surface that should display as `hex` under `exposure` (rig.exposureUp or rig.exposureSide). */
export function paint(hex: string, exposure: number): Color {
  const c = beforeToneMap(new Color(hex)).multiplyScalar(1 / exposure)
  const peak = Math.max(c.r, c.g, c.b)
  if (peak > MAX_ALBEDO) c.multiplyScalar(MAX_ALBEDO / peak)
  return c
}

/** Unlit token colours, ready for the floor shaders. */
export const C = {
  ink: unlit(TOKEN.ink),
  card: unlit(TOKEN.card),
  paper: unlit(TOKEN.paper),
  system: unlit(TOKEN.system),
  clear: unlit(TOKEN.clear),
  building: unlit(TOKEN.building),
  spilling: unlit(TOKEN.spilling),
  blocked: unlit(TOKEN.blocked),
  uncertain: unlit(TOKEN.uncertain),
} as const

export const STATE_COLOR: Record<Exclude<ZoneState, 'none'>, Color> = {
  clear: C.clear,
  building: C.building,
  spilling: C.spilling,
  blocked: C.blocked,
  uncertain: C.uncertain,
}

/** Shared tail of every custom fragment shader, so unlit layers go through the same tone curve as the lit model. */
export const GLSL_OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
