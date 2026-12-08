/**
 * The twin's studio (scene/Studio.tsx) without React: paper backdrop, the matte table that fades into it, the
 * shadow-casting key from the upper left front, the cool fill, and the sky and bounce light. Every number comes
 * from scene/lighting.ts; the only thing added is that the slab on the table may have any footprint.
 */
import {
  Box3, CircleGeometry, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, Vector3, Vector4,
  type Scene, type WebGLRenderer,
} from 'three'
import { SLAB, TABLE_Y } from '../scene/dims'
import {
  BOUNCE, E_UP, FILL_COLOR, FILL_DIR, FILL_INTENSITY, GROUND_COLOR, KEY_COLOR, KEY_DIR, KEY_INTENSITY, SKY_COLOR, SKY_INTENSITY, paint, unlit,
} from '../scene/lighting'
import { installShadowFilter } from '../scene/shadowFilter'
import { color } from '../theme/tokens'
import { clamp, type Rect } from './base'

const TABLE_RADIUS = 260
const FADE_INNER = 70
const FADE_OUTER = 180
const LIGHT_DISTANCE = 90
const SHADOW_MAP_SIZE = 2048
/** The twin's filter spacing in texels when its own slab (31.16 m wide) fills the map: a penumbra of about nine centimetres. */
const TWIN_RADIUS = 1.2
const TWIN_SPAN_M = 31.16 + 3.1
const CASTER_HEADROOM = 0.5

const TABLE_HEAD = /* glsl */ `
varying vec2 vTable;
uniform vec3 uBackdrop;
uniform vec4 uSlab;
float slabContact(vec2 p) {
  vec2 d = abs(p - uSlab.xy) - uSlab.zw;
  float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - ${SLAB.cornerRadius.toFixed(3)};
  return exp(-max(sd, 0.0) / 0.5);
}
`
const TABLE_TAIL = /* glsl */ `
gl_FragColor.rgb *= 1.0 - 0.3 * slabContact(vTable);
gl_FragColor.rgb = mix(gl_FragColor.rgb, uBackdrop, smoothstep(${FADE_INNER.toFixed(1)}, ${FADE_OUTER.toFixed(1)}, length(vTable)));
`

export interface Studio {
  /** Fits the table's contact shade and the shadow map to what stands on the table. `height` is the tallest caster. */
  fit(slab: Rect, height: number): void
  dispose(): void
}

export interface StudioOptions { shadows: boolean }

const corner = new Vector3()
const bounds = new Box3()
const lit = new Box3()

export function createStudio(gl: WebGLRenderer, scene: Scene, options: StudioOptions): Studio {
  // Must run before the first material compiles (see scene/shadowFilter.ts).
  installShadowFilter(BOUNCE)
  gl.shadowMap.enabled = options.shadows
  gl.shadowMap.type = PCFShadowMap

  const backdrop = unlit(color.paper)
  scene.background = backdrop

  const slabUniform = { value: new Vector4(0, 0, 1, 1) }
  const tableMaterial = new MeshStandardMaterial({ color: paint(color.paper, E_UP), roughness: 0.95, metalness: 0 })
  tableMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uBackdrop = { value: backdrop }
    shader.uniforms.uSlab = slabUniform
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTable;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTable = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${TABLE_HEAD}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${TABLE_TAIL}`)
  }
  tableMaterial.customProgramCacheKey = () => 'omniflow-kit-table'
  const tableGeometry = new CircleGeometry(TABLE_RADIUS, 96).rotateX(-Math.PI / 2)
  const table = new Mesh(tableGeometry, tableMaterial)
  table.position.y = TABLE_Y
  table.receiveShadow = true
  table.name = 'table'

  const sky = new HemisphereLight(SKY_COLOR, GROUND_COLOR, SKY_INTENSITY)
  const key = new DirectionalLight(KEY_COLOR, KEY_INTENSITY)
  key.position.copy(KEY_DIR).multiplyScalar(LIGHT_DISTANCE)
  key.target.position.set(0, 0, 0)
  key.castShadow = options.shadows
  key.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE)
  key.shadow.bias = -0.0002
  key.shadow.normalBias = 0.02
  key.shadow.radius = TWIN_RADIUS
  const fill = new DirectionalLight(FILL_COLOR, FILL_INTENSITY)
  fill.position.set(FILL_DIR.x * 50, FILL_DIR.y * 50, FILL_DIR.z * 50)
  scene.add(sky, key, key.target, fill, table)
  key.target.updateMatrixWorld()

  const fit = (slab: Rect, height: number): void => {
    const r = SLAB.cornerRadius
    slabUniform.value.set((slab.x0 + slab.x1) / 2, (slab.z0 + slab.z1) / 2, (slab.x1 - slab.x0) / 2 - r, (slab.z1 - slab.z0) / 2 - r)
    // Padded on the side away from the light, so the slab's own shadow on the table is inside the map.
    bounds.min.set(slab.x0 - 0.5, TABLE_Y, slab.z0 - 2.6)
    bounds.max.set(slab.x1 + 2.6, height + CASTER_HEADROOM, slab.z1 + 0.5)
    const cam = key.shadow.camera
    cam.position.copy(key.position)
    cam.lookAt(0, 0, 0)
    cam.updateMatrixWorld()
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    lit.makeEmpty()
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z)
      lit.expandByPoint(corner.applyMatrix4(cam.matrixWorldInverse))
    }
    cam.left = lit.min.x
    cam.right = lit.max.x
    cam.bottom = lit.min.y
    cam.top = lit.max.y
    cam.near = -lit.max.z - 1
    cam.far = -lit.min.z + 1
    cam.updateProjectionMatrix()
    // A smaller slab puts more texels on each metre: widen the filter so the penumbra keeps its nine centimetres.
    key.shadow.radius = clamp((TWIN_RADIUS * TWIN_SPAN_M) / (slab.x1 - slab.x0 + 3.1), 0.6, 3.2)
    key.shadow.needsUpdate = true
  }

  return {
    fit,
    dispose: () => {
      scene.remove(sky, key, key.target, fill, table)
      tableGeometry.dispose()
      tableMaterial.dispose()
      key.shadow.map?.dispose()
      sky.dispose()
      key.dispose()
      fill.dispose()
    },
  }
}
