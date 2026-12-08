/**
 * The shared staff pool: staff figures from scene/figures in system blue. A
 * person on a dispatched task carries a small role tag, and while
 * they have somewhere to walk the route is drawn on the floor as moving
 * system-blue dashes that end in a target mark. Roles only, never names.
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { Group, Mesh, ShaderMaterial, type BufferGeometry } from 'three'
import type { StaffView } from '../../sim/types'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { createFigureCrowd, type FigureCrowd, type FigureInstance } from '../figures'
import { crispPosition } from './dom'
import { FloorMarks, MARK_TARGET } from './floorMarks'
import { createRibbonGeometry, writeRibbon } from './ribbon'
import { C, GLSL_OUTPUT, LAYER, ambientTime, damp, dampAngle } from './shared'
import { StepClock, gaitShare, gaitStrength, headingLambda, smoothLambda } from './stepClock'

export interface StaffProps { arm: Arm }

const MAX_STAFF = 8
const MAX_ROUTE_POINTS = 24
const ROUTE_HALF_WIDTH_M = 0.065
const TARGET_RADIUS_M = 0.36
/** Where the role tag floats: clear of the tallest staff figure's head. */
const TAG_Y = 2.02
const SLOTS = Array.from({ length: MAX_STAFF }, (_, i) => i)

const routeVertex = /* glsl */ `
  attribute vec2 aLine;
  varying vec2 vLine;
  void main() {
    vLine = aLine;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const routeFragment = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  uniform float uLength;
  uniform vec3 uColor;
  varying vec2 vLine;
  const float PERIOD_M = 0.6;
  const float DASH_M = 0.36;
  const float HALF_WIDTH_M = ${ROUTE_HALF_WIDTH_M.toFixed(3)};
  void main() {
    // Dashes are rounded pills that travel toward the destination.
    float cell = (fract((vLine.x - uTime * 0.85) / PERIOD_M) - 0.5) * PERIOD_M;
    float alongM = max(abs(cell) - (DASH_M * 0.5 - HALF_WIDTH_M), 0.0);
    float d = length(vec2(alongM, vLine.y * HALF_WIDTH_M)) - HALF_WIDTH_M;
    float aa = max(fwidth(vLine.x), fwidth(vLine.y) * HALF_WIDTH_M);
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    // Clear of the walker's feet at one end and of the target mark at the other.
    alpha *= smoothstep(0.28, 0.5, vLine.x) * (1.0 - smoothstep(uLength - 0.62, uLength - 0.46, vLine.x));
    gl_FragColor = vec4(uColor, alpha * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

interface Route {
  mesh: Mesh<BufferGeometry, ShaderMaterial>
  alpha: number
  endX: number
  endZ: number
}

interface Rig {
  figures: FigureCrowd
  routes: Route[]
  targets: FloorMarks
  clock: StepClock
  x: Float32Array
  z: Float32Array
  /** Where each person was drawn when the engine last reported, and where along the way they are now. */
  fx: Float32Array
  fz: Float32Array
  ix: Float32Array
  iz: Float32Array
  heading: Float32Array
  walk: Float32Array
  walked: Float32Array
  known: Uint8Array
  dispose: () => void
}

function createRig(): Rig {
  const figures = createFigureCrowd(MAX_STAFF)
  const routes: Route[] = SLOTS.map(() => {
    const material = new ShaderMaterial({
      vertexShader: routeVertex,
      fragmentShader: routeFragment,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uLength: { value: 0 }, uColor: { value: C.system } },
      transparent: true,
      depthWrite: false,
    })
    const mesh = new Mesh(createRibbonGeometry(MAX_ROUTE_POINTS), material)
    mesh.frustumCulled = false
    mesh.visible = false
    mesh.renderOrder = 5
    return { mesh, alpha: 0, endX: 0, endZ: 0 }
  })
  const targets = new FloorMarks(MAX_STAFF, 5)
  return {
    figures,
    routes,
    targets,
    clock: new StepClock(),
    x: new Float32Array(MAX_STAFF),
    z: new Float32Array(MAX_STAFF),
    fx: new Float32Array(MAX_STAFF),
    fz: new Float32Array(MAX_STAFF),
    ix: new Float32Array(MAX_STAFF),
    iz: new Float32Array(MAX_STAFF),
    heading: new Float32Array(MAX_STAFF),
    walk: new Float32Array(MAX_STAFF),
    walked: new Float32Array(MAX_STAFF),
    known: new Uint8Array(MAX_STAFF),
    dispose: () => {
      figures.dispose()
      targets.dispose()
      for (const r of routes) {
        r.mesh.geometry.dispose()
        r.mesh.material.dispose()
      }
    },
  }
}

function hasRoute(s: StaffView): boolean {
  return s.taskState !== 'working' && s.route.length > 0
}

function onDispatchedTask(s: StaffView): boolean {
  return s.taskState !== 'working' || s.incidentId !== null
}

// One reused object: the frame loop allocates nothing.
const figure: FigureInstance = { x: 0, z: 0, heading: 0, variant: 0, walk: 0, staff: true }
const routePts = new Float32Array(MAX_ROUTE_POINTS * 2)

/** Copies the walker's position and the remaining route into routePts, dropping points that coincide. Returns the point count. */
function collectRoute(x: number, z: number, route: [number, number][]): number {
  routePts[0] = x
  routePts[1] = z
  let n = 1
  for (let i = 0; i < route.length && n < MAX_ROUTE_POINTS; i++) {
    const px = route[i][0]
    const pz = route[i][1]
    if (Math.hypot(px - routePts[n * 2 - 2], pz - routePts[n * 2 - 1]) < 0.12) continue
    routePts[n * 2] = px
    routePts[n * 2 + 1] = pz
    n++
  }
  return n
}

export function Staff({ arm }: StaffProps): ReactNode {
  const rig = useMemo(createRig, [])
  const tagAnchors = useRef<(Group | null)[]>([])
  const tags = useRef<(HTMLDivElement | null)[]>([])
  const tagState = useMemo(() => SLOTS.map(() => ({ text: '', show: '', tone: '' })), [])
  useEffect(() => rig.dispose, [rig])
  const showRoutes = arm === 'main'

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const staff = snap.staff
    const t = ambientTime()
    const rate = useApp.getState().speed
    const clock = rig.clock
    clock.tick(snap.timeS, dt, rate)
    const smooth = 1 - Math.exp(-smoothLambda(rate) * dt)
    const turn = headingLambda(rate)
    const share = gaitShare(rate)
    const strength = gaitStrength(rate)
    const n = Math.min(staff.length, MAX_STAFF)
    rig.targets.begin(t)
    rig.figures.begin()
    for (let i = 0; i < n; i++) {
      const s = staff[i]
      const dx = s.x - rig.ix[i]
      const dz = s.z - rig.iz[i]
      if (!rig.known[i] || (clock.stepped && (clock.cut || dx * dx + dz * dz > clock.cutDistanceM * clock.cutDistanceM))) {
        rig.known[i] = 1
        rig.x[i] = s.x; rig.z[i] = s.z; rig.heading[i] = s.heading
        rig.ix[i] = s.x; rig.iz[i] = s.z; rig.fx[i] = s.x; rig.fz[i] = s.z
      } else if (clock.stepped) {
        rig.fx[i] = rig.ix[i]
        rig.fz[i] = rig.iz[i]
      }
      rig.ix[i] = rig.fx[i] + (s.x - rig.fx[i]) * clock.progress
      rig.iz[i] = rig.fz[i] + (s.z - rig.fz[i]) * clock.progress
      const mx = (rig.ix[i] - rig.x[i]) * smooth
      const mz = (rig.iz[i] - rig.z[i]) * smooth
      rig.x[i] += mx
      rig.z[i] += mz
      const stepM = Math.hypot(mx, mz)
      rig.walked[i] += stepM * share
      rig.heading[i] = dampAngle(rig.heading[i], s.heading, turn, dt)
      // Walking if the drawn figure is covering ground at more than a shuffle.
      const moving = stepM > 0.12 * dt * rate
      rig.walk[i] = damp(rig.walk[i], moving ? 1 : 0, 8, dt)
      figure.x = rig.x[i]
      figure.z = rig.z[i]
      figure.heading = rig.heading[i]
      figure.walk = rig.walk[i] * strength
      figure.walkedM = rig.walked[i]
      // Alternates the two staff bodies (apron, vest).
      figure.variant = i
      rig.figures.write(i, figure)

      const anchor = tagAnchors.current[i]
      if (anchor) anchor.position.set(rig.x[i], TAG_Y, rig.z[i])
      const tag = tags.current[i]
      if (tag) {
        const st = tagState[i]
        const show = showRoutes && onDispatchedTask(s) ? '1' : '0'
        const tone = s.taskState === 'assigned' ? 'asked' : 'going'
        if (st.text !== s.id) { st.text = s.id; tag.textContent = s.id }
        if (st.show !== show) { st.show = show; tag.dataset.show = show }
        if (st.tone !== tone) { st.tone = tone; tag.dataset.tone = tone }
      }

      const route = rig.routes[i]
      const active = showRoutes && hasRoute(s)
      route.alpha = damp(route.alpha, active ? 1 : 0, 7, dt)
      if (active) {
        const count = collectRoute(rig.x[i], rig.z[i], s.route)
        route.mesh.material.uniforms.uLength.value = writeRibbon(route.mesh.geometry, routePts, count, ROUTE_HALF_WIDTH_M, LAYER.route)
        route.endX = routePts[count * 2 - 2]
        route.endZ = routePts[count * 2 - 1]
      }
      route.mesh.visible = route.alpha > 0.01
      if (route.mesh.visible) {
        route.mesh.material.uniforms.uAlpha.value = route.alpha
        route.mesh.material.uniforms.uTime.value = t
        rig.targets.add(route.endX, LAYER.route, route.endZ, TARGET_RADIUS_M * (0.6 + 0.4 * route.alpha), C.system, route.alpha, MARK_TARGET, 0)
      }
    }
    for (let i = n; i < MAX_STAFF; i++) {
      rig.routes[i].mesh.visible = false
      const tag = tags.current[i]
      if (tag && tagState[i].show !== '0') { tagState[i].show = '0'; tag.dataset.show = '0' }
    }
    rig.targets.end()
    rig.figures.commit(t)
  })

  return (
    <>
      <primitive object={rig.figures.object} />
      {showRoutes && rig.routes.map((r, i) => <primitive key={i} object={r.mesh} />)}
      {showRoutes && <primitive object={rig.targets.mesh} />}
      {showRoutes && SLOTS.map((i) => (
        <group key={i} ref={(g) => { tagAnchors.current[i] = g }}>
          <Html zIndexRange={[0, 0]} calculatePosition={crispPosition} style={{ pointerEvents: 'none' }}>
            <div className="ofl-anchor">
              <div className="ofl-tag" data-show="0" data-tone="going" ref={(el) => { tags.current[i] = el }} />
            </div>
          </Html>
        </group>
      ))}
    </>
  )
}
