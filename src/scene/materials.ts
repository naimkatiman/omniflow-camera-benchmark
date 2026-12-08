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

/**
 * The same lacquer for parts that carry no lightmap coordinates (the festive frames and cords). They must not share
 * `satin`: once the baked sky light is on it, a mesh without those coordinates reads one arbitrary texel of it.
 */
export const satinUnbaked = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0 })

/**
 * Colour strength of the festive props: 1, eased to FESTIVE_SATURATION_UNSEEN while the link is down (Festive.tsx
 * drives it). `saturation` is the number, for whoever paints a festive colour on a canvas; `uniform` is the same
 * number for the materials patched by `withFestiveSaturation`.
 */
export const festiveLook = { saturation: 1, uniform: { value: 1 } }

/** Lets a lit material follow `festiveLook`: its base colour is pulled towards its own grey by the missing share. */
export function withFestiveSaturation<T extends MeshStandardMaterial>(material: T): T {
  // The shot export (bake/exportScene.ts) cannot carry the patch, so it reads this mark and writes the number down.
  material.userData.festive = true
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFestive = festiveLook.uniform
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFestive;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, uFestive );')
  }
  material.customProgramCacheKey = () => 'omniflow-festive'
  return material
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
export const printGold = withFestiveSaturation(print(paint(blend(color.gold, color.model, 0.25), E_SIDE)))
/** Lettering on the white base slab. Not floor paint: the floor's own paint is baked into its texture for the offline renders. */
export const slabWordPaint = print(paint(color.inkFaint, E_UP))

