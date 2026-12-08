/**
 * Replaces the renderer's shadow filter. The stock one takes five taps on a
 * disc that is rotated by per-pixel noise: on a bright, flat floor that shows
 * as grain and diagonal hatching inside every penumbra. This one takes nine
 * hardware-filtered taps on a fixed grid with tent weights, which gives a
 * smooth edge about two shadow radii wide and no pattern at all.
 */
import { ShaderChunk } from 'three'

/** The five rotated taps of the stock filter for directional and spot lights. */
const STOCK_TAPS = /shadow = \(\s*texture\( shadowMap,[\s\S]*?\) \* 0\.2;/

const TENT_TAPS = /* glsl */ `{
					vec3 centre = vec3( shadowCoord.xy, shadowCoord.z );
					vec2 dx = vec2( radius.x, 0.0 );
					vec2 dy = vec2( 0.0, radius.y );
					shadow = (
						texture( shadowMap, centre ) * 4.0 +
						( texture( shadowMap, vec3( centre.xy - dx, centre.z ) ) + texture( shadowMap, vec3( centre.xy + dx, centre.z ) ) +
							texture( shadowMap, vec3( centre.xy - dy, centre.z ) ) + texture( shadowMap, vec3( centre.xy + dy, centre.z ) ) ) * 2.0 +
						texture( shadowMap, vec3( centre.xy - dx - dy, centre.z ) ) + texture( shadowMap, vec3( centre.xy + dx - dy, centre.z ) ) +
						texture( shadowMap, vec3( centre.xy - dx + dy, centre.z ) ) + texture( shadowMap, vec3( centre.xy + dx + dy, centre.z ) )
					) * 0.0625;
				}`

let installed = false

/**
 * Must run before the first material compiles. If a later three release
 * rewrites the stock filter, the pattern no longer matches and the renderer
 * keeps its own filter.
 */
export function installShadowFilter(): void {
  if (installed) return
  installed = true
  const chunk = ShaderChunk.shadowmap_pars_fragment
  if (STOCK_TAPS.test(chunk)) ShaderChunk.shadowmap_pars_fragment = chunk.replace(STOCK_TAPS, TENT_TAPS)
}
