import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Box3, CircleGeometry, MeshStandardMaterial, PCFShadowMap, Vector3, type DirectionalLight } from 'three'
import { color } from '../theme/tokens'
import { compareState } from './compareState'
import { diagNumber, isOff } from './live/diag'
import { installShadowFilter } from './shadowFilter'
import { FESTIVE, SLAB, SLAB_RECT, TABLE_Y } from './dims'
import {
  BOUNCE, E_UP, FILL_COLOR, FILL_DIR, FILL_INTENSITY, GROUND_COLOR, KEY_COLOR, KEY_DIR, KEY_INTENSITY, SKY_COLOR, SKY_INTENSITY, paint, unlit,
} from './lighting'

const backdrop = unlit(color.paper)
const TABLE_RADIUS = 260
/** The table starts dissolving into the backdrop here and is gone by the outer radius. */
const FADE_INNER = 70
const FADE_OUTER = 180
const LIGHT_DISTANCE = 90
/**
 * Texels along one side of the key shadow map. Measured on S01: 4096 costs 1.3 to 2 ms a frame and, with the
 * filter in shadowFilter.ts, draws the same shadow as 2048 to the eye, so 2048 it is. `?shadowmap=4096` compares.
 */
const SHADOW_MAP_SIZE = diagNumber('shadowmap', 2048)
/**
 * Spacing of the shadow filter's taps in texels when one store fills the map (a texel is then about 1.7 cm on the
 * floor). Scaled down as the map has to cover more table. Four taps across at this spacing make a penumbra of about
 * nine centimetres, close to what the 2.5 degree sun of the offline targets draws at head height.
 */
const SHADOW_RADIUS = 1.2 * (SHADOW_MAP_SIZE / 2048)
/** Headroom above the tallest caster (the festive goal frames), so the frustum spends no depth or texels on empty air. */
const CASTER_HEADROOM = 0.5

// `?off=softshadow` keeps the renderer's own filter, to measure what this one costs.
if (!isOff('softshadow')) installShadowFilter(BOUNCE)
const SINGLE_SPAN = SLAB_RECT.x1 - SLAB_RECT.x0
/**
 * The shade the slab lays on the table round its foot: how much of the table's tone it takes at the edge, the two
 * distances it falls off over in metres, and its tint (red is taken least, so the shade leans warm like the rest).
 * At the old single falloff of 0.3 over half a metre the slab's lit sides ran into the page in the overview.
 */
const SLAB_SHADE = { depth: 0.36, core: 0.16, skirt: 1.1, warm: [0.9, 1.0, 1.12] as const }
/** x of the main slab, x of the baseline slab, and whether the baseline is on the table. Written every frame. */
const slabUniform = { value: new Vector3() }

const TABLE_HEAD = /* glsl */ `
varying vec2 vTable;
uniform vec3 uBackdrop;
uniform vec3 uSlabs;
// How closely the table is covered by a slab standing at x = cx: 1 at its edge. A tight core that draws the slab's
// outline on the table, inside a wide skirt that lifts the whole model off the page.
float slabContact(vec2 p, float cx) {
  vec2 inner = vec2(${((SLAB_RECT.x1 - SLAB_RECT.x0) / 2 - SLAB.cornerRadius).toFixed(3)}, ${((SLAB_RECT.z1 - SLAB_RECT.z0) / 2 - SLAB.cornerRadius).toFixed(3)});
  vec2 d = abs(p - vec2(cx, 0.0)) - inner;
  float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - ${SLAB.cornerRadius.toFixed(3)};
  float away = max(sd, 0.0);
  return 0.4 * exp(-away / ${SLAB_SHADE.core.toFixed(2)}) + 0.6 * exp(-away / ${SLAB_SHADE.skirt.toFixed(2)});
}
`

const TABLE_TAIL = /* glsl */ `
// Contact darkening where a heavy slab meets the table: too broad for the screen-space pass to find.
float contact = max(slabContact(vTable, uSlabs.x), slabContact(vTable, uSlabs.y) * uSlabs.z);
gl_FragColor.rgb *= 1.0 - ${SLAB_SHADE.depth.toFixed(2)} * contact * vec3(${SLAB_SHADE.warm.map((v) => v.toFixed(2)).join(', ')});
// No horizon: the lit table eases into the flat backdrop colour well before its edge.
gl_FragColor.rgb = mix(gl_FragColor.rgb, uBackdrop, smoothstep(${FADE_INNER.toFixed(1)}, ${FADE_OUTER.toFixed(1)}, length(vTable)));
`

function createTableMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: paint(color.paper, E_UP), roughness: 0.95, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBackdrop = { value: backdrop }
    shader.uniforms.uSlabs = slabUniform
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTable;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTable = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${TABLE_HEAD}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${TABLE_TAIL}`)
  }
  material.customProgramCacheKey = () => 'omniflow-table'
  return material
}

export interface StudioProps {
  /** A click that reached the bare table, past everything on it. */
  onTableClick: () => void
}

const corner = new Vector3()
const bounds = new Box3()
const lit = new Box3()

/**
 * The studio: paper backdrop, matte table, one soft shadow-casting key from
 * the upper left front, a cool shadowless fill, and sky and bounce light.
 */
export function Studio({ onTableClick }: StudioProps): ReactNode {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const key = useRef<DirectionalLight>(null)
  const fitted = useRef({ x0: Number.NaN, x1: Number.NaN })
  const tableGeometry = useMemo(() => new CircleGeometry(TABLE_RADIUS, 96).rotateX(-Math.PI / 2), [])
  const tableMaterial = useMemo(createTableMaterial, [])

  useLayoutEffect(() => {
    // The canvas asks for a shadow type this three release has removed; pick the filtered one explicitly.
    gl.shadowMap.type = PCFShadowMap
    gl.shadowMap.needsUpdate = true
    const previous = scene.background
    scene.background = backdrop
    return () => {
      scene.background = previous
    }
  }, [gl, scene])

  useLayoutEffect(() => {
    const light = key.current
    if (!light) return
    light.position.copy(KEY_DIR).multiplyScalar(LIGHT_DISTANCE)
    light.target.position.set(0, 0, 0)
    light.target.updateMatrixWorld()
  }, [])

  // Fit the shadow frustum to what is on the table: every texel spent off the models is softness lost on them.
  useFrame(() => {
    const light = key.current
    if (!light) return
    slabUniform.value.set(compareState.mainX, compareState.baselineX, compareState.baselineMounted ? 1 : 0)
    const x0 = (compareState.baselineMounted ? Math.min(compareState.baselineX, compareState.mainX) : compareState.mainX) + SLAB_RECT.x0
    const x1 = compareState.mainX + SLAB_RECT.x1
    if (Math.abs(x0 - fitted.current.x0) < 0.02 && Math.abs(x1 - fitted.current.x1) < 0.02) return
    fitted.current = { x0, x1 }
    // Padded on the side away from the light, so each slab's own shadow on the table is inside the map.
    bounds.min.set(x0 - 0.5, TABLE_Y, SLAB_RECT.z0 - 2.6)
    bounds.max.set(x1 + 2.6, FESTIVE.postHeight + CASTER_HEADROOM, SLAB_RECT.z1 + 0.5)
    const cam = light.shadow.camera
    cam.position.copy(light.position)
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
    light.shadow.radius = SHADOW_RADIUS * Math.min(1, (SINGLE_SPAN + 3.1) / (x1 - x0 + 3.1))
  })

  const handleClick = (e: ThreeEvent<MouseEvent>): void => {
    // A drag that ends over the table is an orbit, not a click.
    if (e.delta > 5) return
    onTableClick()
  }

  return (
    <>
      <hemisphereLight args={[SKY_COLOR, GROUND_COLOR, SKY_INTENSITY]} />
      <directionalLight
        ref={key}
        color={KEY_COLOR}
        intensity={KEY_INTENSITY}
        castShadow
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
        shadow-radius={SHADOW_RADIUS}
      />
      <directionalLight color={FILL_COLOR} intensity={FILL_INTENSITY} position={[FILL_DIR.x * 50, FILL_DIR.y * 50, FILL_DIR.z * 50]} />
      <mesh geometry={tableGeometry} material={tableMaterial} position={[0, TABLE_Y, 0]} receiveShadow onClick={handleClick} />
    </>
  )
}
