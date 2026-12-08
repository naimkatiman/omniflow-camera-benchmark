/**
 * The walkway obstruction, the reason the product exists. Where the checkout
 * line stands in the through-route the intruded stretch is drawn as a red
 * hatched footprint, and the clear width that is left for people to pass is
 * drawn as a dimension bracket with its measurement, like on a floor plan,
 * down to 0.0 m when the footprint reaches right across. When the walkway is
 * clear nothing is drawn.
 *
 * Neither flickers. The measured width is held steady (held.ts), so a queue
 * member stepping in and out of the route twice a second does not redraw it,
 * and the footprint stays where it was while the line is momentarily out of
 * the route but the checkout is still spilling. The bracket lets go sooner
 * than the footprint, so it never shows an old width for long.
 */
import { MoveHorizontal } from 'lucide-react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, type Camera, type Object3D } from 'three'
import { WALKWAY } from '../../sim/layout'
import { MOTION_BLOCKING, type WalkwayLight, type ZoneState } from '../../sim/types'
import { liveSnapshot, type Arm } from '../../state/store'
import { color } from '../../theme/tokens'
import { crispPosition, inkedText } from './dom'
import { WEIGHT_PERSON, obstaclesOf, type Obstacles } from './gaugeObstacles'
import { CUT_STORE_S, createHeld, hold } from './held'
import { C, GLSL_OUTPUT, LAYER, LIGHT_COLOR, damp } from './shared'

export interface WalkwayProps { arm: Arm }

/** Room a standing person takes either side of their centre line. */
const BODY_PAD_M = 0.62
/** How far beside the footprint the dimension line is drawn, clear of the line of people. */
const DIM_OFFSET_M = 0.55
const DIM_QUAD_W = 1.5
const DIM_MARGIN_M = 0.3
/** The width is drawn in tenths of a metre; a change of up to this many tenths has to last before it is shown. */
const WIDTH_BAND_DM = 2
/**
 * The footprint outlasts the last moment someone stood in the route by up to this long, in store time, as long as
 * the checkout zone is still in a spilling state. The engine holds that state for the same time, so both let go together.
 */
const HOLD_STORE_S = 5
/**
 * The bracket and its number are a measurement, and the card beside the model shows the live one: they outlast the
 * last moment someone stood in the route only long enough to bridge one person stepping out and the next stepping in.
 */
const MEASURE_HOLD_STORE_S = 2
const SPILLING: Record<ZoneState, boolean> = { clear: false, building: false, spilling: true, blocked: true }
/** Size of the width tag on screen and its distance from its anchor (dom.ts), for keeping it off people. */
const TAG_PX = { w: 66, h: 24, gap: 9 }
/** How often the tag looks whether somebody stands under it: often enough to follow a walker, not so often that it hops. */
const PEOPLE_CHECK_S = 0.8
const LABEL_COLOR: Record<WalkwayLight, string> = {
  green: inkedText(color.clear, 82),
  amber: inkedText(color.building, 62),
  red: inkedText(color.blocked, 90),
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const footprintFragment = /* glsl */ `
  uniform vec2 uSize;
  uniform vec2 uCentre;
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    vec2 q = abs(p) - uSize * 0.5;
    float d = max(q.x, q.y);
    float aa = fwidth(d);
    float edge = smoothstep(-0.07 - aa, -0.07, d);
    // Hatch in model metres so the stripes stay put while the footprint grows.
    float h = (p.x + uCentre.x - p.y - uCentre.y) / 0.3;
    float hatch = 1.0 - smoothstep(0.2, 0.2 + fwidth(h), abs(fract(h) - 0.5));
    float alpha = max(max(edge, hatch * 0.82), 0.2);
    gl_FragColor = vec4(uColor, alpha * uAlpha);
    ${GLSL_OUTPUT}
  }
`

const dimensionFragment = /* glsl */ `
  uniform vec2 uSize;
  uniform float uGap;
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;
  const float LINE_X = ${(DIM_OFFSET_M - DIM_QUAD_W / 2).toFixed(3)};
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    float px = max(fwidth(p.x), fwidth(p.y));
    float t = max(0.026, px * 0.9);
    float halfGap = uGap * 0.5;
    // The measured line across the gap.
    float line = (1.0 - smoothstep(t - px, t + px, abs(p.x - LINE_X))) * (1.0 - smoothstep(halfGap, halfGap + px, abs(p.y)));
    // Extension lines out from the two edges being measured.
    float ends = 1.0 - smoothstep(t - px, t + px, abs(abs(p.y) - halfGap));
    ends *= step(-uSize.x * 0.5 + 0.02, p.x) * (1.0 - smoothstep(LINE_X + 0.26, LINE_X + 0.26 + px, p.x));
    // Architect's ticks: a short 45 degree stroke where the line meets each extension.
    vec2 e = vec2(p.x - LINE_X, abs(p.y) - halfGap);
    float tick = (1.0 - smoothstep(t * 1.5 - px, t * 1.5 + px, abs(e.x - e.y) * 0.7071)) * (1.0 - smoothstep(0.17, 0.17 + px, length(e)));
    float alpha = max(max(line, ends * 0.8), tick);
    gl_FragColor = vec4(uColor, alpha * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

interface Rig {
  footprint: Mesh<PlaneGeometry, ShaderMaterial>
  dimension: Mesh<PlaneGeometry, ShaderMaterial>
  dispose: () => void
}

function flatUnitPlane(): PlaneGeometry {
  const geo = new PlaneGeometry(1, 1)
  geo.rotateX(-Math.PI / 2)
  return geo
}

function createRig(): Rig {
  const plane = flatUnitPlane()
  const footprintMaterial = new ShaderMaterial({
    vertexShader,
    fragmentShader: footprintFragment,
    uniforms: { uSize: { value: new Vector2(1, 1) }, uCentre: { value: new Vector2() }, uColor: { value: C.blocked }, uAlpha: { value: 0 } },
    transparent: true,
    depthWrite: false,
  })
  const dimensionMaterial = new ShaderMaterial({
    vertexShader,
    fragmentShader: dimensionFragment,
    uniforms: { uSize: { value: new Vector2(1, 1) }, uGap: { value: 0 }, uColor: { value: new Color().copy(C.blocked) }, uAlpha: { value: 0 } },
    transparent: true,
    depthWrite: false,
    // Mirrored to whichever side of the queue faces the camera, which flips its winding.
    side: DoubleSide,
  })
  const footprint = new Mesh(plane, footprintMaterial)
  const dimension = new Mesh(plane, dimensionMaterial)
  footprint.renderOrder = 3
  dimension.renderOrder = 5
  footprint.visible = false
  dimension.visible = false
  return {
    footprint,
    dimension,
    dispose: () => {
      plane.dispose()
      footprintMaterial.dispose()
      dimensionMaterial.dispose()
    },
  }
}

const eye = new Vector3()
const tagPoint = new Vector3()

/** Would the width tag, on this side of the floor point (x, z), lie on a person? */
function tagOnPerson(
  side: number, x: number, z: number, parent: Object3D, camera: Camera, size: { width: number; height: number }, o: Obstacles,
): boolean {
  tagPoint.set(x, 0.06, z).applyMatrix4(parent.matrixWorld).project(camera)
  const px = (tagPoint.x * 0.5 + 0.5) * size.width
  const py = (-tagPoint.y * 0.5 + 0.5) * size.height
  const left = side > 0 ? px + TAG_PX.gap : px - TAG_PX.gap - TAG_PX.w
  const top = py - TAG_PX.h / 2
  for (let i = 0; i < o.softN; i++) {
    const at = i * 5
    if (o.soft[at + 4] !== WEIGHT_PERSON) continue
    if (o.soft[at] < left + TAG_PX.w && o.soft[at + 2] > left && o.soft[at + 1] < top + TAG_PX.h && o.soft[at + 3] > top) return true
  }
  return false
}

export function Walkway({ arm }: WalkwayProps): ReactNode {
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({
    primed: false, alpha: 0, x0: 0, x1: 0, depth: 0, north: true, side: 1, sideFade: 1, shownDm: -1, shownLight: '', show: '', shownSide: 0,
    width: createHeld(), timeS: 0, dm: 0, light: 'green' as WalkwayLight, standingS: -Infinity, peopleAt: -Infinity, swap: false, measure: 0,
  }), [])
  const labelAnchor = useRef<Group>(null)
  const labelSide = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const value = useRef<HTMLSpanElement>(null)
  useEffect(() => rig.dispose, [rig])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const walkway = snap.walkway
    const sh = snap.shoppers

    let n = 0
    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    for (let i = 0; i < sh.count; i++) {
      if (sh.motion[i] !== MOTION_BLOCKING) continue
      n++
      if (sh.x[i] < minX) minX = sh.x[i]
      if (sh.x[i] > maxX) maxX = sh.x[i]
      if (sh.z[i] < minZ) minZ = sh.z[i]
    }
    // The whole walkway is one sensed area: when it cannot be seen, no obstruction is claimed.
    const seen = snap.store.quality === 'good'
    const cut = Math.abs(snap.timeS - anim.timeS) > CUT_STORE_S
    anim.timeS = snap.timeS
    if (!seen || cut || anim.alpha < 0.02) anim.width.primed = false
    if (cut) anim.standingS = -Infinity
    // Somebody stands in the route right now: measure. Otherwise the last measurement stands for as long as the footprint does.
    const standing = seen && n > 0 && walkway.clearWidthM < walkway.fullWidthM - 0.05
    if (standing) {
      anim.dm = hold(anim.width, Math.round(walkway.clearWidthM * 10), performance.now() / 1000, WIDTH_BAND_DM)
      anim.light = walkway.light
      anim.standingS = snap.timeS
    }
    const dm = anim.dm
    const intrusion = Math.min(Math.max(walkway.fullWidthM - dm / 10, 0), walkway.fullWidthM)
    const since = snap.timeS - anim.standingS
    const active = seen && intrusion > 0.05 && (standing || (SPILLING[snap.zones.D.state] && since >= 0 && since < HOLD_STORE_S))

    const first = !anim.primed
    const snapNow = first || anim.alpha < 0.02
    anim.primed = true
    if (standing) {
      const k = snapNow ? 1 : 1 - Math.exp(-8 * dt)
      anim.x0 += (minX - BODY_PAD_M - anim.x0) * k
      anim.x1 += (maxX + BODY_PAD_M - anim.x1) * k
      anim.depth += (intrusion - anim.depth) * k
      // A queue reaches in from the side it comes from, and the gap is on the far side. The checkout is on
      // the north side, so anyone blocking in the north half means the line came in from there.
      anim.north = minZ < (WALKWAY.z0 + WALKWAY.z1) / 2
    }
    anim.alpha = first ? (active ? 1 : 0) : damp(anim.alpha, active ? 1 : 0, 7, dt)
    const visible = anim.alpha > 0.01
    rig.footprint.visible = visible
    rig.dimension.visible = visible
    const width = anim.x1 - anim.x0
    const cx = (anim.x0 + anim.x1) / 2

    // The measurement is drawn on the side of the queue that faces the camera, so the line of people never hides it,
    // unless somebody stands right where its tag would go and the other side is free.
    const parent = rig.footprint.parent
    eye.copy(state.camera.position)
    parent?.worldToLocal(eye)
    let facing = eye.x >= cx ? 1 : -1
    const nowS = performance.now() / 1000
    if (visible && parent && (snapNow || nowS - anim.peopleAt > PEOPLE_CHECK_S)) {
      anim.peopleAt = nowS
      const reach = Math.max(anim.depth, 0.02)
      const free = Math.max(walkway.fullWidthM - anim.depth, 0)
      const tagZ = anim.north ? WALKWAY.z0 + reach + free / 2 : WALKWAY.z1 - reach - free / 2
      const out = width / 2 + DIM_OFFSET_M + 0.1
      const people = obstaclesOf(arm)
      anim.swap = tagOnPerson(facing, cx + facing * out, tagZ, parent, state.camera, state.size, people)
        && !tagOnPerson(-facing, cx - facing * out, tagZ, parent, state.camera, state.size, people)
    }
    if (anim.swap) facing = -facing
    if (snapNow) {
      anim.side = facing
      anim.sideFade = 1
    } else if (facing !== anim.side) {
      anim.sideFade = damp(anim.sideFade, 0, 14, dt)
      if (anim.sideFade < 0.05) anim.side = facing
    } else {
      anim.sideFade = damp(anim.sideFade, 1, 9, dt)
    }

    const measuring = active && (standing || since < MEASURE_HOLD_STORE_S)
    anim.measure = first ? (measuring ? 1 : 0) : damp(anim.measure, measuring ? 1 : 0, 8, dt)
    const show = visible && measuring && anim.sideFade > 0.5 ? '1' : '0'
    if (label.current && anim.show !== show) { anim.show = show; label.current.dataset.show = show }
    if (!visible) return

    const depth = Math.max(anim.depth, 0.02)
    const gap = Math.max(walkway.fullWidthM - anim.depth, 0)
    const zEdge = anim.north ? WALKWAY.z0 + depth : WALKWAY.z1 - depth
    const cz = anim.north ? WALKWAY.z0 + depth / 2 : WALKWAY.z1 - depth / 2
    const gapMidZ = anim.north ? zEdge + gap / 2 : zEdge - gap / 2

    const fu = rig.footprint.material.uniforms
    rig.footprint.position.set(cx, LAYER.obstruction, cz)
    rig.footprint.scale.set(width, 1, depth)
    ;(fu.uSize.value as Vector2).set(width, depth)
    ;(fu.uCentre.value as Vector2).set(cx, cz)
    fu.uAlpha.value = anim.alpha

    const du = rig.dimension.material.uniforms
    const quadDepth = gap + DIM_MARGIN_M * 2
    rig.dimension.position.set(cx + anim.side * (width / 2 + DIM_QUAD_W / 2), LAYER.dimension, gapMidZ)
    rig.dimension.scale.set(DIM_QUAD_W * anim.side, 1, quadDepth)
    ;(du.uSize.value as Vector2).set(DIM_QUAD_W, quadDepth)
    du.uGap.value = gap
    du.uAlpha.value = anim.alpha * anim.sideFade * anim.measure
    ;(du.uColor.value as Color).lerp(LIGHT_COLOR[anim.light], snapNow ? 1 : 1 - Math.exp(-8 * dt))

    if (labelAnchor.current) labelAnchor.current.position.set(cx + anim.side * (width / 2 + DIM_OFFSET_M + 0.1), 0.06, gapMidZ)
    if (labelSide.current && anim.shownSide !== anim.side) {
      anim.shownSide = anim.side
      labelSide.current.dataset.side = anim.side > 0 ? 'right' : 'left'
    }
    if (value.current && dm !== anim.shownDm) {
      anim.shownDm = dm
      value.current.textContent = (dm / 10).toFixed(1)
    }
    if (label.current && anim.shownLight !== anim.light) {
      anim.shownLight = anim.light
      label.current.style.color = LABEL_COLOR[anim.light]
    }
  })

  return (
    <>
      <primitive object={rig.footprint} />
      <primitive object={rig.dimension} />
      <group ref={labelAnchor}>
        <Html zIndexRange={[0, 0]} calculatePosition={crispPosition} style={{ pointerEvents: 'none' }}>
          <div className="ofl-anchor" data-side="right" ref={labelSide}>
            <div className="ofl-measure" data-show="0" ref={label}>
              <MoveHorizontal size={13} strokeWidth={2.4} />
              <span ref={value} />
              <i>m</i>
            </div>
          </div>
        </Html>
      </group>
    </>
  )
}
