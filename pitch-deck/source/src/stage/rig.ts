// The studio: paper backdrop, matte table, one soft shadow-casting key from the upper left front, a cool shadowless
// fill, and sky and bounce light. Ported from the product's Studio.tsx, lighting.ts and shadowFilter.ts; the numbers
// come from public/models/rig.json, which is the product's own export of its rig.
import {
  Box3, CircleGeometry, Color, DirectionalLight, HemisphereLight, LinearFilter, Mesh, MeshStandardMaterial, NoColorSpace,
  ShaderChunk, TextureLoader, Vector3, type Scene, type Texture,
} from 'three'
import { SLAB_CORNER_RADIUS } from './layout'
import { TOKEN, unlit } from './tokens'

export interface RigNumbers {
  keyDir: [number, number, number]
  keyIntensity: number
  keyColor: [number, number, number]
  fillDir: [number, number, number]
  fillIntensity: number
  fillColor: [number, number, number]
  skyIntensity: number
  skyColor: [number, number, number]
  groundColor: [number, number, number]
  exposureUp: number
  exposureSide: number
  tableY: number
  tableColor: [number, number, number]
  slabRect: { x0: number; x1: number; z0: number; z1: number }
}

const rgb = (a: readonly [number, number, number]): Color => new Color().setRGB(a[0], a[1], a[2])

export const SHADOW_MAP_SIZE = 2048
/** Spacing of the shadow filter's taps in texels: four taps across make a penumbra of about nine centimetres. */
const SHADOW_RADIUS = 1.2
const LIGHT_DISTANCE = 90
/** Tallest caster (the festive goal frames) plus headroom. */
const CASTER_TOP = 3.95 + 0.5
const TABLE_RADIUS = 260
const FADE_INNER = 70
const FADE_OUTER = 180
/** The shade the slab lays on the table round its foot (the product's SLAB_SHADE). */
const SLAB_SHADE = { depth: 0.36, core: 0.16, skirt: 1.1, warm: [0.9, 1.0, 1.12] as const }

/**
 * What is left of the key light inside its own shadow: it stands in for the light a path tracer bounces into a shadow
 * from the sunlit floor around it. The product's BOUNCE: white leaning 40 percent to gold, at 0.19.
 */
const BOUNCE = new Color('#ffffff').lerp(new Color(TOKEN.gold), 0.4).multiplyScalar(0.19)

// --- soft shadow filter (the product's shadowFilter.ts) -----------------------------------------------------------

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

let filterInstalled = false

/**
 * Sixteen hardware-filtered taps on a fixed grid instead of five rotated ones (no grain in the penumbra), and a
 * floor of bounce light inside the key shadow. Must run before the first material compiles. Returns whether both
 * patches took.
 */
export function installShadowFilter(): boolean {
  if (filterInstalled) return true
  const filter = ShaderChunk.shadowmap_pars_fragment
  const lights = ShaderChunk.lights_fragment_begin
  if (!STOCK_TAPS.test(filter) || !DIRECTIONAL_SHADE.test(lights)) return false
  ShaderChunk.shadowmap_pars_fragment = filter.replace(STOCK_TAPS, GRID_TAPS)
  const floor = `vec3( ${BOUNCE.r.toFixed(4)}, ${BOUNCE.g.toFixed(4)}, ${BOUNCE.b.toFixed(4)} )`
  ShaderChunk.lights_fragment_begin = lights.replace(
    DIRECTIONAL_SHADE,
    `directLight.color *= ( directLight.visible && receiveShadow ) ? mix( ${floor}, vec3( 1.0 ), $1 ) : vec3( 1.0 );`,
  )
  filterInstalled = true
  return true
}

// --- baked sky light (the product's addContactShade) --------------------------------------------------------------

const CONTACT_SHADE = 0.5
const UPRIGHT_SHADE = 0.3
const DEEP_SHADE = 0.7
const DEEP_FROM = 0.3
const DEEP_TO = 0.75
const SHADE_WARMTH = 0.1

function addContactShade(shader: { fragmentShader: string }): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <aomap_fragment>',
    `#ifdef USE_AOMAP
  float faceUp = saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
  float skyLost = ( 1.0 - texture2D( aoMap, vAoMapUv ).r ) * aoMapIntensity;
  float uprightShare = mix( ${UPRIGHT_SHADE.toFixed(3)}, ${DEEP_SHADE.toFixed(3)}, smoothstep( ${DEEP_FROM.toFixed(3)}, ${DEEP_TO.toFixed(3)}, skyLost ) );
  float ambientOcclusion = 1.0 - skyLost * mix( uprightShare, 1.0, faceUp );
  vec3 shade = pow( vec3( ambientOcclusion ), vec3( ${(1 - SHADE_WARMTH).toFixed(3)}, 1.0, ${(1 + SHADE_WARMTH * 1.4).toFixed(3)} ) );
  reflectedLight.indirectDiffuse *= shade;
  reflectedLight.directDiffuse *= mix( vec3( 1.0 ), shade, ${CONTACT_SHADE.toFixed(3)} );
#endif`,
  )
}

export async function loadSky(url: string): Promise<Texture> {
  const texture = await new TextureLoader().loadAsync(url)
  texture.flipY = false
  texture.colorSpace = NoColorSpace
  texture.generateMipmaps = false
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  // The shell meshes carry the lightmap coordinates as their only uv set.
  texture.channel = 0
  return texture
}

/** Puts the baked sky occlusion on a shell material with the product's rule for upward and upright faces. */
export function applyBakedSky(material: MeshStandardMaterial, sky: Texture): void {
  material.aoMap = sky
  material.aoMapIntensity = 1
  material.onBeforeCompile = addContactShade
  material.customProgramCacheKey = () => 'omniflow-deck-shell'
  material.needsUpdate = true
}

// --- lights and table ----------------------------------------------------------------------------------------------

export interface Rig {
  key: DirectionalLight
  dispose: () => void
}

export function createRig(scene: Scene, rig: RigNumbers): Rig {
  const hemisphere = new HemisphereLight(rgb(rig.skyColor), rgb(rig.groundColor), rig.skyIntensity)
  const keyDir = new Vector3(...rig.keyDir).normalize()
  const key = new DirectionalLight(rgb(rig.keyColor), rig.keyIntensity)
  key.position.copy(keyDir).multiplyScalar(LIGHT_DISTANCE)
  key.castShadow = true
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE)
  key.shadow.bias = -0.0002
  key.shadow.normalBias = 0.02
  key.shadow.radius = SHADOW_RADIUS
  const fill = new DirectionalLight(rgb(rig.fillColor), rig.fillIntensity)
  fill.position.set(rig.fillDir[0] * 50, rig.fillDir[1] * 50, rig.fillDir[2] * 50)
  scene.add(hemisphere, key, key.target, fill)

  // Fit the shadow frustum to the slab: every texel spent off the model is softness lost on it. Padded on the side
  // away from the light, so the slab's own shadow on the table is inside the map.
  const s = rig.slabRect
  const cam = key.shadow.camera
  cam.position.copy(key.position)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld()
  const inverse = cam.matrixWorld.clone().invert()
  const lo = new Vector3(s.x0 - 0.5, rig.tableY, s.z0 - 2.6)
  const hi = new Vector3(s.x1 + 2.6, CASTER_TOP, s.z1 + 0.5)
  const lit = new Box3()
  for (let i = 0; i < 8; i++) {
    lit.expandByPoint(new Vector3(i & 1 ? hi.x : lo.x, i & 2 ? hi.y : lo.y, i & 4 ? hi.z : lo.z).applyMatrix4(inverse))
  }
  cam.left = lit.min.x
  cam.right = lit.max.x
  cam.bottom = lit.min.y
  cam.top = lit.max.y
  cam.near = -lit.max.z - 1
  cam.far = -lit.min.z + 1
  cam.updateProjectionMatrix()

  // The table: a matte disc that takes the slab's contact shade and dissolves into the backdrop (no horizon).
  const inner = [(s.x1 - s.x0) / 2 - SLAB_CORNER_RADIUS, (s.z1 - s.z0) / 2 - SLAB_CORNER_RADIUS] as const
  const tableMaterial = new MeshStandardMaterial({ color: rgb(rig.tableColor), roughness: 0.95, metalness: 0 })
  tableMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uBackdrop = { value: unlit(TOKEN.paper) }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTable;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTable = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vTable;
uniform vec3 uBackdrop;
float slabContact(vec2 p) {
  vec2 d = abs(p) - vec2(${inner[0].toFixed(3)}, ${inner[1].toFixed(3)});
  float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - ${SLAB_CORNER_RADIUS.toFixed(3)};
  float away = max(sd, 0.0);
  return 0.4 * exp(-away / ${SLAB_SHADE.core.toFixed(2)}) + 0.6 * exp(-away / ${SLAB_SHADE.skirt.toFixed(2)});
}`,
      )
      // Before the tone curve, so the same shader is right whether it draws to the canvas or to the post chain's
      // linear target, and the faded edge lands exactly on the page colour.
      .replace(
        '#include <tonemapping_fragment>',
        `gl_FragColor.rgb *= 1.0 - ${SLAB_SHADE.depth.toFixed(2)} * slabContact(vTable) * vec3(${SLAB_SHADE.warm.map((v) => v.toFixed(2)).join(', ')});
gl_FragColor.rgb = mix(gl_FragColor.rgb, uBackdrop, smoothstep(${FADE_INNER.toFixed(1)}, ${FADE_OUTER.toFixed(1)}, length(vTable)));
#include <tonemapping_fragment>`,
      )
  }
  tableMaterial.customProgramCacheKey = () => 'omniflow-deck-table'
  const tableGeometry = new CircleGeometry(TABLE_RADIUS, 96).rotateX(-Math.PI / 2)
  const table = new Mesh(tableGeometry, tableMaterial)
  table.position.y = rig.tableY
  table.receiveShadow = true
  scene.add(table)

  return {
    key,
    dispose: () => {
      scene.remove(hemisphere, key, key.target, fill, table)
      key.shadow.map?.dispose()
      key.dispose()
      fill.dispose()
      hemisphere.dispose()
      tableGeometry.dispose()
      tableMaterial.dispose()
    },
  }
}
