/**
 * Replaces the renderer's shadow filter and gives the key light's shadow a floor.
 *
 * Filter: the stock one takes five taps on a disc that is rotated by per-pixel
 * noise: on a bright, flat floor that shows as grain and diagonal hatching
 * inside every penumbra. This one takes sixteen hardware-filtered taps on a
 * fixed four by four grid with 1-3-3-1 weights, which gives a smooth edge about
 * four shadow radii wide and no pattern at all. At the radius Studio.tsx sets,
 * that is a penumbra of roughly nine centimetres: the shadow of a person
 * stays a shape, the shadow of a rod thinner than the penumbra fades to a faint
 * soft line, as it does under a sun with a real disc.
 *
 * Floor: a path tracer fills every shadow with light bounced off the sunlit
 * floor and walls around it. The page has no bounce, so a key-light shadow
 * keeps BOUNCE of the key instead of none of it (lighting.ts). Surfaces in
 * full light are untouched, so the paint calibration holds.
 */
import { ShaderChunk, type Color } from 'three'

/** The five rotated taps of the stock filter for directional and spot lights. */
const STOCK_TAPS = /shadow = \(\s*texture\( shadowMap,[\s\S]*?\) \* 0\.2;/

const GRID_TAPS = /* glsl */ `{
					shadow = 0.0;
					for ( int ty = 0; ty < 4; ty ++ ) {
						for ( int tx = 0; tx < 4; tx ++ ) {
							vec2 tap = vec2( float( tx ), float( ty ) ) - 1.5;
							float weight = ( 2.0 - abs( tap.x ) ) * ( 2.0 - abs( tap.y ) );
							shadow += weight * texture( shadowMap, vec3( shadowCoord.xy + tap * radius, shadowCoord.z ) );
						}
					}
					shadow *= 0.0625;
				}`

/** The line that takes the directional light away where its shadow map says so. */
const DIRECTIONAL_SHADE = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap\[ i \][^;]*?\)) : 1\.0;/

let installed = false

/**
 * Must run before the first material compiles. If a later three release
 * rewrites either piece, its pattern no longer matches and the renderer
 * keeps its own.
 */
export function installShadowFilter(bounce: Color): void {
  if (installed) return
  installed = true
  const filter = ShaderChunk.shadowmap_pars_fragment
  if (STOCK_TAPS.test(filter)) ShaderChunk.shadowmap_pars_fragment = filter.replace(STOCK_TAPS, GRID_TAPS)
  const lights = ShaderChunk.lights_fragment_begin
  const floor = `vec3( ${bounce.r.toFixed(4)}, ${bounce.g.toFixed(4)}, ${bounce.b.toFixed(4)} )`
  if (DIRECTIONAL_SHADE.test(lights)) {
    ShaderChunk.lights_fragment_begin = lights.replace(
      DIRECTIONAL_SHADE,
      `directLight.color *= ( directLight.visible && receiveShadow ) ? mix( ${floor}, vec3( 1.0 ), $1 ) : vec3( 1.0 );`,
    )
  }
}
