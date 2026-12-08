/**
 * The walkway obstruction, the reason the product exists. Where the checkout
 * line stands in the through-route the stretch it takes is drawn as a red
 * hatched footprint, and the clear width that is left for people to pass is
 * drawn as a dimension bracket across the gap, like on a floor plan. The
 * number itself is a marker of the same family as the zone pills ("0.0 /3 m"
 * with its state), placed by the same rules, and it reads the value the
 * checkout card shows, from the same copy of the snapshot, so the two never
 * disagree. When the walkway is clear nothing is drawn.
 *
 * The footprint follows the people who cause it: its ends are the outermost
 * people standing in the route and its reach is how far the last of them
 * stands in. Every edge eases to its place, so it grows with a person walking
 * in and never changes shape while nobody moves. While the store cannot see,
 * footprint and marker stay as last known, in grey, and the marker carries
 * the age of its number.
 */
import { MoveHorizontal } from 'lucide-react'
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three'
import { WALKWAY, type Rect } from '../../sim/layout'
import { WALK } from '../../sim/params'
import { MOTION_BLOCKING, type WalkwayLight, type ZoneState } from '../../sim/types'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { obstaclesOf } from './gaugeObstacles'
import { GaugeCard, createSink } from './gaugeParts'
import { createGaugePlacer } from './gaugePlace'
import { createMemo, writeAge, writeArc, writeHide, writeLook, writeRank, writeTravel } from './gaugeWrite'
import { CUT_STORE_S } from './held'
import { C, GLSL_OUTPUT, LAYER, LIGHT_COLOR, damp } from './shared'
import { cameraMotion, type CameraMotion } from './travel'

export interface WalkwayProps { arm: Arm }

/** Room a standing person takes either side of their centre line, along the walkway and across it (as the engine measures it). */
const BODY_PAD_M = 0.62
const REACH_M = WALK.discRadiusM + WALK.lateralBufferM
/** Width a walker can use when nobody stands in the walkway: the engine keeps this much off the two walls. */
const USABLE_M = WALKWAY.z1 - WALKWAY.z0 - WALK.wallBufferM
/** How far beside the footprint the dimension line is drawn, clear of the line of people. */
const DIM_OFFSET_M = 0.55
const DIM_QUAD_W = 1.5
const DIM_MARGIN_M = 0.3
/** How fast the footprint's edges follow the people: quick enough to stay under a walker, slow enough to read as growing. */
const EDGE_LAMBDA = 6
/**
 * Real time the footprint stays after the last person has stepped out of the route: long enough to bridge one
 * person leaving and the next arriving, short enough that no red patch is left on a walkway that has cleared.
 */
const LINGER_S = 0.7
/** The marker's seats, as seen on screen (gaugePlace.ts): beside the stretch or toward the shopfront, never up among the queue. */
const MARKER_SIDES = [6, 30, 44, 30, 6, 4, 0, 4] as const
const LEAD_PX = 12
const LIGHT_STATE: Record<WalkwayLight, ZoneState> = { green: 'clear', amber: 'building', red: 'blocked' }
const NO_POINTER = { pointerEvents: 'none' } as const
const ORIGIN: [number, number, number] = [0, 0, 0]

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
    uniforms: { uSize: { value: new Vector2(1, 1) }, uCentre: { value: new Vector2() }, uColor: { value: new Color().copy(C.blocked) }, uAlpha: { value: 0 } },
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

export function Walkway({ arm }: WalkwayProps): ReactNode {
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({
    primed: false, alpha: 0, x0: 0, x1: 0, depth: 0, north: true, side: 1, sideFade: 1, timeS: 0, lastSeenAt: -Infinity,
    shownWidth: '', shownFull: NaN, motion: 'rest' as CameraMotion, marked: false,
  }), [])
  /** The stretch of walkway the marker describes: the footprint, the gap beside it and the bracket. Rewritten every frame. */
  const stretch = useMemo<Rect>(() => ({ x0: 0, z0: WALKWAY.z0, x1: 1, z1: WALKWAY.z1 }), [])
  const marker = useMemo(() => {
    const sink = createSink()
    const memo = createMemo()
    const place = createGaugePlacer(sink, { rect: stretch, height: 0, sides: MARKER_SIDES }, {
      name: 'walkway width',
      leadPx: () => LEAD_PX,
      obstacles: () => obstaclesOf(arm),
      // After the alert's own pill, before every other: it is the measurement the alert is about.
      priority: () => 1,
      motion: () => anim.motion,
      guarded: () => false,
      neighbour: () => (useApp.getState().compare ? obstaclesOf(arm === 'main' ? 'shadow' : 'main') : null),
      insists: () => true,
    })
    return { sink, memo, place }
  }, [arm, anim, stretch])
  useEffect(() => rig.dispose, [rig])
  useEffect(() => marker.place.release, [marker])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const now = performance.now()
    const snap = liveSnapshot(arm)
    const app = useApp.getState()
    // The number comes from the copy of the snapshot the cards are drawn from, so marker and card change together.
    const shown = (arm === 'main' ? app.snap : app.shadowSnap).walkway
    const sh = snap.shoppers
    anim.motion = app.shot !== null ? 'rest' : cameraMotion(state.camera, state.gl.info.render.frame, now)

    let n = 0
    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (let i = 0; i < sh.count; i++) {
      if (sh.motion[i] !== MOTION_BLOCKING) continue
      n++
      if (sh.x[i] < minX) minX = sh.x[i]
      if (sh.x[i] > maxX) maxX = sh.x[i]
      if (sh.z[i] < minZ) minZ = sh.z[i]
      if (sh.z[i] > maxZ) maxZ = sh.z[i]
    }
    const seen = snap.store.quality === 'good'
    const cut = Math.abs(snap.timeS - anim.timeS) > CUT_STORE_S
    anim.timeS = snap.timeS
    if (cut) anim.lastSeenAt = -Infinity
    const full = WALKWAY.z1 - WALKWAY.z0

    // Somebody stands in the route right now, as far as the store can see: the footprint follows them.
    const standing = seen && n > 0
    const first = !anim.primed || cut
    // Nothing is on the floor yet: the footprint starts where the people are and fades in there.
    const snapNow = first || anim.alpha < 0.02
    anim.primed = true
    if (standing) {
      anim.lastSeenAt = now
      // A queue reaches in from the side it comes from, and the gap is on the far side. The checkout is on the north
      // side, so anyone standing in the north half means the line came in from there.
      const north = minZ < (WALKWAY.z0 + WALKWAY.z1) / 2
      let reach = north ? maxZ + REACH_M - WALKWAY.z0 : WALKWAY.z1 - (minZ - REACH_M)
      // A gap too narrow to walk through is no gap: the card says 0.0 and the footprint reaches right across.
      if (full - reach < WALK.minGapM + WALK.wallBufferM / 2) reach = full
      reach = Math.min(Math.max(reach, 0.3), full)
      const k = snapNow ? 1 : 1 - Math.exp(-EDGE_LAMBDA * dt)
      anim.x0 += (minX - BODY_PAD_M - anim.x0) * k
      anim.x1 += (maxX + BODY_PAD_M - anim.x1) * k
      anim.depth += (reach - anim.depth) * k
      anim.north = north
    }
    // Drawn while people stand in the route, a moment longer, and for as long as a blind store last knew it so.
    const lingering = (now - anim.lastSeenAt) / 1000 < LINGER_S
    const active = anim.lastSeenAt > -Infinity && (standing || lingering || (!seen && anim.alpha > 0.5))
    anim.alpha = first ? (active ? 1 : 0) : damp(anim.alpha, active ? 1 : 0, 7, dt)
    const visible = anim.alpha > 0.01
    rig.footprint.visible = visible
    rig.dimension.visible = visible
    const width = anim.x1 - anim.x0
    const cx = (anim.x0 + anim.x1) / 2

    // The bracket is drawn on the side of the queue that faces the camera, so the line of people never hides it.
    const parent = rig.footprint.parent
    eye.copy(state.camera.position)
    parent?.worldToLocal(eye)
    const facing = eye.x >= cx ? 1 : -1
    if (snapNow) {
      anim.side = facing
      anim.sideFade = 1
    } else if (facing !== anim.side) {
      anim.sideFade = damp(anim.sideFade, 0, 14, dt)
      if (anim.sideFade < 0.05) anim.side = facing
    } else {
      anim.sideFade = damp(anim.sideFade, 1, 9, dt)
    }

    // The marker is on the page for as long as the footprint is.
    const { sink, memo } = marker
    const marked = active
    if (sink.root) {
      const blind = writeLook(sink, memo, LIGHT_STATE[shown.light], snap.store.quality)
      const text = shown.clearWidthM.toFixed(1)
      if (sink.num && text !== anim.shownWidth) {
        anim.shownWidth = text
        sink.num.textContent = text
      }
      if (sink.cap && shown.fullWidthM !== anim.shownFull) {
        anim.shownFull = shown.fullWidthM
        sink.cap.textContent = `/${shown.fullWidthM}`
      }
      writeAge(sink, memo, snap.store.ageS, blind)
      // The ring fills as the walkway closes.
      const tenths = Math.round(shown.clearWidthM * 10)
      const usable = Math.round(USABLE_M * 10)
      writeArc(sink, memo, Math.max(usable - tenths, 0), usable, blind)
      writeHide(sink, memo, !marked)
      writeRank(sink, memo, false, true)
      writeTravel(sink, memo, anim.motion === 'travel')
      memo.primed = true
    }
    if (marked && (!anim.marked || cut)) marker.place.reset()
    anim.marked = marked
    if (!visible) return

    const depth = Math.max(anim.depth, 0.02)
    const gap = Math.max(full - anim.depth, 0)
    const zEdge = anim.north ? WALKWAY.z0 + depth : WALKWAY.z1 - depth
    const cz = anim.north ? WALKWAY.z0 + depth / 2 : WALKWAY.z1 - depth / 2
    const gapMidZ = anim.north ? zEdge + gap / 2 : zEdge - gap / 2
    const tone = seen ? LIGHT_COLOR[shown.light] : C.uncertain
    const toneK = snapNow ? 1 : 1 - Math.exp(-8 * dt)

    const fu = rig.footprint.material.uniforms
    rig.footprint.position.set(cx, LAYER.obstruction, cz)
    rig.footprint.scale.set(width, 1, depth)
    ;(fu.uSize.value as Vector2).set(width, depth)
    ;(fu.uCentre.value as Vector2).set(cx, cz)
    ;(fu.uColor.value as Color).lerp(seen ? C.blocked : C.uncertain, toneK)
    fu.uAlpha.value = anim.alpha

    const du = rig.dimension.material.uniforms
    const quadDepth = gap + DIM_MARGIN_M * 2
    rig.dimension.position.set(cx + anim.side * (width / 2 + DIM_QUAD_W / 2), LAYER.dimension, gapMidZ)
    rig.dimension.scale.set(DIM_QUAD_W * anim.side, 1, quadDepth)
    ;(du.uSize.value as Vector2).set(DIM_QUAD_W, quadDepth)
    du.uGap.value = gap
    du.uAlpha.value = anim.alpha * anim.sideFade
    ;(du.uColor.value as Color).lerp(tone, toneK)

    // What the marker stays off: the footprint across the whole walkway, and the bracket on its side.
    const bracket = DIM_OFFSET_M + 0.35
    stretch.x0 = anim.x0 - (anim.side < 0 ? bracket : 0)
    stretch.x1 = anim.x1 + (anim.side > 0 ? bracket : 0)
  })

  return (
    <>
      <primitive object={rig.footprint} />
      <primitive object={rig.dimension} />
      <group>
        <Html position={ORIGIN} zIndexRange={[0, 0]} calculatePosition={marker.place.place} style={NO_POINTER}>
          <GaugeCard sink={marker.sink} mark={{ icon: MoveHorizontal }} unit="m" />
        </Html>
      </group>
    </>
  )
}
