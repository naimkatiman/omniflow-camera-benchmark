/**
 * Shared materials and calibrated paint colours. One instance of each, used by
 * both store models, so the comparison view costs no extra shader programs.
 */
import { Color, DoubleSide, MeshStandardMaterial } from 'three'
import { color } from '../theme/tokens'
import { E_SIDE, E_UP, addContactShade, blend, paint } from './lighting'

/** Paint colours for merged, vertex-coloured geometry. */
export const tone = {
  white: paint(color.model),
  whiteTop: paint(color.model, E_UP),
  ink: paint(color.ink),
  inkTop: paint(color.ink, E_UP),
  inkSoft: paint(color.inkSoft),
  line: paint(color.line),
  stone: paint(color.garmentStone),
  gold: paint(color.gold),
  goldTop: paint(color.gold, E_UP),
  maroon: paint(color.maroon),
  raya: paint(color.raya),
  system: paint(color.system),
  /** Looking glass: a pale cool sheet that catches the key light. */
  mirror: paint(blend(color.line, color.system, 0.06)),
} as const

/**
 * Garment tones. Deliberately quiet: none of them may be mistaken for a crowd
 * state colour, so the gold and maroon are knocked back towards ink.
 */
export const garmentTones: readonly Color[] = [
  paint(blend(color.ink, color.inkSoft, 0.12)),
  paint(blend(color.ink, color.inkSoft, 0.55)),
  paint(color.garmentStone),
  paint(blend(color.garmentStone, color.model, 0.45)),
  paint(blend(color.model, color.garmentStone, 0.12)),
  paint(blend(color.maroon, color.ink, 0.22)),
  paint(blend(color.gold, color.ink, 0.42)),
  paint(color.inkSoft),
]
/** How often each tone above is drawn, so the rails stay mostly neutral. */
export const garmentWeights: readonly number[] = [0.17, 0.1, 0.2, 0.15, 0.18, 0.09, 0.03, 0.08]

/** Painted card, plaster, fabric. */
export const matte = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })
/** Powder coat, lacquer, glass faces: the same paint with a soft highlight. */
export const satin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0 })
for (const material of [matte, satin]) {
  material.onBeforeCompile = addContactShade
  // One program for both finishes: they differ only in uniforms.
  material.customProgramCacheKey = () => 'omniflow-model'
}

/** Hairline borders around zones. Tinted per instance, so each border owns a clone of this. */
export const borderInk = new MeshStandardMaterial({ color: paint(color.ink, E_UP), roughness: 0.6 })
export const borderSelected = paint(color.system, E_UP)
export const borderIdle = paint(color.ink, E_UP)

/** Paint on the floor. Transparent so glyph edges are smooth; no depth write so occlusion still falls on it. */
function floorPaint(hex: string): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: paint(hex, E_UP), roughness: 0.7, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
}
export const floorLetterPaint = floorPaint(color.floorLetter)

/** Print on upright boards and plates. */
function print(c: Color): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: c, roughness: 0.75, transparent: true, depthWrite: false, side: DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
}
export const printInk = print(paint(color.ink, E_SIDE))
export const printInkOnTop = print(paint(color.ink, E_UP))
export const printWhiteOnTop = print(paint(color.model, E_UP))
export const printGold = print(paint(blend(color.gold, color.model, 0.25), E_SIDE))
/** Lettering on the white base slab. Not floor paint: the floor's own paint is baked into its texture for the offline renders. */
export const slabWordPaint = print(paint(color.inkFaint, E_UP))

