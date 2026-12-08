/**
 * The light rig as numbers, and the calibration that keeps token colours true.
 *
 * The scene is exposed bright so white model parts sit in the shoulder of the
 * neutral tone curve and stay clean even in shade. A surface painted with a
 * raw token would then come out too light, so paint() works backwards: it
 * returns the albedo that displays as the token once it is lit and tone mapped.
 */
import { Color, Vector3 } from 'three'
import { color } from '../theme/tokens'

/**
 * Unit vector from the model towards the key light: upper left front, 63 degrees up. High enough that a
 * figure's shadow is half its height and stays at its feet instead of landing a step away as a second shape.
 */
export const KEY_DIR = new Vector3(-0.32, 0.9, 0.33).normalize()
/**
 * The key carries a little over half of what reaches the floor, so the shade behind a figure or a post is deep
 * enough to read as its shadow from the overview. The sky and the fill make up the rest; raise them and every
 * shadow in the model goes pale.
 */
export const KEY_INTENSITY = 2.85
/** Warm white, built from the gold token so no stray hue enters the palette. Sunlit faces lean warm, shade leans cool. */
export const KEY_COLOR = new Color('#ffffff').lerp(new Color(color.gold), 0.12)

/** Cool fill from the right front, no shadows: it only models the faces the key cannot reach. */
export const FILL_DIR = new Vector3(0.7, 0.3, 0.64).normalize()
export const FILL_INTENSITY = 0.8
export const FILL_COLOR = new Color('#ffffff').lerp(new Color(color.system), 0.1)

export const SKY_INTENSITY = 1.75
export const SKY_COLOR = new Color('#ffffff').lerp(new Color(color.system), 0.045)
/** Bounce from the pale table. */
export const GROUND_COLOR = new Color(color.paper).multiplyScalar(0.9)

function luma(c: Color): number {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
}

/**
 * What is left of the key light inside its own shadow, as a share of its colour. It stands in for the light a path
 * tracer bounces into a shadow from the sunlit floor and walls around it: about a fifth of the key, and warmer than
 * the key, since it has been off a warm-lit surface once. Measured against the offline targets: the counter shadows
 * of S02 were a quarter darker in linear light without it. Read by shadowFilter.ts.
 */
export const BOUNCE = new Color('#ffffff').lerp(new Color(color.gold), 0.4).multiplyScalar(0.19)

/** Light arriving on an upward face in full key light, as a multiple of albedo. */
export const E_UP =
  (KEY_INTENSITY * KEY_DIR.y * luma(KEY_COLOR) + FILL_INTENSITY * FILL_DIR.y * luma(FILL_COLOR) + SKY_INTENSITY * luma(SKY_COLOR)) / Math.PI

/** The same for an upright face, averaged over the two sides a front-right camera sees. */
export const E_SIDE = (() => {
  const hemi = (SKY_INTENSITY * (luma(SKY_COLOR) + luma(GROUND_COLOR))) / 2
  const south = KEY_INTENSITY * KEY_DIR.z * luma(KEY_COLOR) + FILL_INTENSITY * FILL_DIR.z * luma(FILL_COLOR) + hemi
  const east = FILL_INTENSITY * FILL_DIR.x * luma(FILL_COLOR) + hemi
  return (south * 0.6 + east * 0.4) / Math.PI
})()

/**
 * Exact inverse of the Khronos PBR neutral tone curve the post pass runs: the
 * linear colour that the curve maps onto the target. Undoes the three steps in
 * reverse order: highlight desaturation, shoulder compression, toe offset.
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
  // The toe subtracts an offset that depends on the smallest channel.
  const low = Math.min(r, g, b)
  const lowBefore = low < 0.04 ? Math.sqrt(Math.max(0, low) / 6.25) : low + 0.04
  const offset = lowBefore - low
  return new Color(r + offset, g + offset, b + offset)
}

/** Highest albedo a painted surface may have. Above this it stops reading as a material. */
const MAX_ALBEDO = 0.94

/**
 * Albedo for a surface that should display as `hex` under `exposure` (E_UP for
 * floors and tops, E_SIDE for upright things). Very light tokens clamp at
 * MAX_ALBEDO and are carried the rest of the way by the bright exposure.
 */
export function paint(hex: string, exposure: number = E_SIDE): Color {
  const c = beforeToneMap(new Color(hex)).multiplyScalar(1 / exposure)
  const peak = Math.max(c.r, c.g, c.b)
  if (peak > MAX_ALBEDO) c.multiplyScalar(MAX_ALBEDO / peak)
  return c
}

/** A colour that is not lit at all (background, unlit lines) and should display as the token. */
export function unlit(hex: string): Color {
  return beforeToneMap(new Color(hex))
}

/**
 * Share of the baked sky occlusion that is also taken off the direct light. The bake only scales the sky term, and
 * the fill casts no shadow, so on its own it leaves the floor under a rack or along a wall base almost as bright as
 * open floor. Open surfaces bake to 1 and are untouched, which keeps the paint calibration above true.
 */
export const CONTACT_SHADE = 0.4

/**
 * Share of the baked occlusion that an upright face or an underside keeps; a face that looks straight up keeps all
 * of it. The bake knows only the sky. In the offline targets the sunlit floor throws its light back onto every wall,
 * counter side and shelf front that stands on it, which more than makes up for the sky those faces cannot see: a wall
 * behind the counters renders white there, and came out mid grey here at the full share.
 */
export const UPRIGHT_SHADE = 0.3

/**
 * Replaces the renderer's use of the baked map in a standard material's program with the two rules above.
 * Call from onBeforeCompile.
 */
export function addContactShade(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <aomap_fragment>',
    `#ifdef USE_AOMAP
  float faceUp = saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
  float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity * mix( ${UPRIGHT_SHADE.toFixed(3)}, 1.0, faceUp ) + 1.0;
  reflectedLight.indirectDiffuse *= ambientOcclusion;
  reflectedLight.directDiffuse *= mix( 1.0, ambientOcclusion, ${CONTACT_SHADE.toFixed(3)} );
#endif`,
  )
}

/** Blend of two tokens, for quiet tones that sit between them. */
export function blend(a: string, b: string, t: number): string {
  return `#${new Color(a).lerp(new Color(b), t).getHexString()}`
}
