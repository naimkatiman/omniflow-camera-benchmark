/**
 * Shared materials and calibrated paint colours. One instance of each, used by
 * both store models, so the comparison view costs no extra shader programs.
 */
import { Color, DoubleSide, MeshStandardMaterial, Vector2 } from 'three'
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

/**
 * Colour strength of everything that is paint and not state: 1, eased to FESTIVE_SATURATION_UNSEEN while the link
 * is down (Festive.tsx drives it). `saturation` is the number, for whoever paints a festive colour on a canvas;
 * `uniform` is the same number for the materials patched by `followFestiveLook`.
 */
export const festiveLook = { saturation: 1, uniform: { value: 1 } }

/** Patches a standard material's program so its base colour is pulled towards its own grey by the missing share. */
function followFestiveLook(shader: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }): void {
  shader.uniforms.uFestive = festiveLook.uniform
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uFestive;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, uFestive );')
}

/** Painted card, plaster, fabric. */
export const matte = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })
/** Powder coat, lacquer, glass faces: the same paint with a soft highlight. */
export const satin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0 })
for (const material of [matte, satin]) {
  // The model's own colour is stock, sale tags and trims: in an outage it steps back with the lanterns. White,
  // ink and stone have no colour to lose. The mark is for the shot export, which cannot carry a shader patch.
  material.userData.festive = true
  material.onBeforeCompile = (shader) => {
    addContactShade(shader)
    followFestiveLook(shader)
  }
  // One program for both finishes: they differ only in uniforms.
  material.customProgramCacheKey = () => 'omniflow-model'
}

/**
 * The same lacquer for parts that carry no lightmap coordinates. They must not share `satin`: once the baked sky
 * light is on it, a mesh without those coordinates reads one arbitrary texel of it.
 */
export const satinUnbaked = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0 })

/** Lets a lit material follow `festiveLook`. */
export function withFestiveSaturation<T extends MeshStandardMaterial>(material: T): T {
  // The shot export (bake/exportScene.ts) cannot carry the patch, so it reads this mark and writes the number down.
  material.userData.festive = true
  material.onBeforeCompile = followFestiveLook
  material.customProgramCacheKey = () => 'omniflow-festive'
  return material
}

export interface FrameLook {
  material: MeshStandardMaterial
  /** How solid the west (x) and the east (y) frame are drawn: 1 standing, towards 0 stepped back. */
  solid: Vector2
}

/**
 * Lacquer of the two festive goal frames, one per store. Each frame can be let down to a ghost of itself on its
 * own: in a close shot a four metre post stands between the eye and the queue or the gate the shot is about. The
 * geometry says which frame a vertex belongs to (attribute `aEnd`, build/index.ts). Follows `festiveLook` like
 * the ornaments it carries.
 */
export function createFrameLook(): FrameLook {
  const solid = new Vector2(1, 1)
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, transparent: true })
  material.userData.festive = true
  // The shot export reads the two numbers here: a shader patch does not reach the offline renderer.
  material.userData.solid = solid
  material.onBeforeCompile = (shader) => {
    followFestiveLook(shader)
    shader.uniforms.uSolid = { value: solid }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aEnd;\nuniform vec2 uSolid;\nvarying float vSolid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSolid = mix( uSolid.x, uSolid.y, aEnd );')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSolid;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vSolid;')
  }
  material.customProgramCacheKey = () => 'omniflow-frame'
  return { material, solid }
}

/** Hairline borders around zones. Tinted per instance, so each border owns a clone of this. */
export const borderInk = new MeshStandardMaterial({ color: paint(color.ink, E_UP), roughness: 0.6 })
export const borderSelected = paint(color.system, E_UP)
export const borderIdle = paint(color.ink, E_UP)

/** Print on upright boards and plates. */
function print(c: Color): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: c, roughness: 0.75, transparent: true, depthWrite: false, side: DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
}
export const printInk = print(paint(color.ink, E_SIDE))
export const printWhiteOnTop = print(paint(color.model, E_UP))
export const printGold = withFestiveSaturation(print(paint(blend(color.gold, color.model, 0.25), E_SIDE)))
/** Lettering on the white base slab. Not floor paint: the floor's own paint is baked into its texture for the offline renders. */
export const slabWordPaint = print(paint(color.inkFaint, E_UP))

