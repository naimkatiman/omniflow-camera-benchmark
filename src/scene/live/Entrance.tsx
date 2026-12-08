/**
 * The entrance people counter at work: a light curtain hanging from the
 * counter bar that flares each time someone is counted in or out, and, when
 * the Enter stage is selected, chevrons on the floor flowing in at the
 * entrance and out at the exit, each with its people-per-minute rate.
 */
import { LogIn, LogOut } from 'lucide-react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { BoxGeometry, DoubleSide, Mesh, MeshBasicMaterial, ShaderMaterial } from 'three'
import { ENTRANCE, ENTRANCE_SENSOR, EXIT, type Pt } from '../../sim/layout'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { createChevronPath, type ChevronPath } from './chevrons'
import { crispPosition } from './dom'
import { CUT_STORE_S } from './held'
import { C, GLSL_OUTPUT, LAYER, PROP, ambientTime, damp } from './shared'

export interface EntranceProps { arm: Arm }

const X0 = ENTRANCE.x0 + 0.06
const X1 = ENTRANCE.x1 - 0.06
const BEAM_Z = ENTRANCE_SENSOR[1]
/** The curtain is a thin slab of light, not a sheet: seen from the side it still has a body. */
const CURTAIN_DEPTH_M = 0.06
/** Below this height the curtain has thinned to nothing, so people walking through are not tinted. */
const CURTAIN_FOOT_Y = 1
/** Opacity of the curtain right under the bar at rest, and what a count adds for a moment. Two faces overlap, so each carries half. */
const CURTAIN_REST = 0.16
const CURTAIN_FLARE = 0.2
const LINE_M = 0.02
/** From just inside the counter to the middle of the walkway, north of the door lettering on the floor. */
const FLOW_FROM_Z = 9.3
const FLOW_TO_Z = 6.7
const IN_X = ENTRANCE.centre[0]
const OUT_X = EXIT.centre[0] + 0.8
const IN_PATH: Pt[] = [[IN_X, FLOW_FROM_Z], [IN_X, FLOW_TO_Z]]
const OUT_PATH: Pt[] = [[OUT_X, FLOW_TO_Z], [OUT_X, FLOW_FROM_Z]]
const RATE_Z = (FLOW_FROM_Z + FLOW_TO_Z) / 2
/** Time the chevrons take to run out across the floor when the Enter stage is picked. */
const FLOW_DRAW_S = 0.6
const NO_POINTER = { pointerEvents: 'none' } as const

const curtainVertex = /* glsl */ `
  varying float vY;
  void main() {
    vY = position.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const curtainFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uHalf;
  uniform float uFoot;
  varying float vY;
  void main() {
    // Strongest right under the bar, gone by about a metre above the floor.
    float t = clamp((vY + uHalf - uFoot) / (2.0 * uHalf - uFoot), 0.0, 1.0);
    gl_FragColor = vec4(uColor, uOpacity * t * t);
    if (gl_FragColor.a < 0.003) discard;
    ${GLSL_OUTPUT}
  }
`

interface Rig {
  curtain: Mesh<BoxGeometry, ShaderMaterial>
  line: Mesh<BoxGeometry, MeshBasicMaterial>
  sill: Mesh<BoxGeometry, MeshBasicMaterial>
  flowIn: ChevronPath
  flowOut: ChevronPath
  dispose: () => void
}

function createRig(): Rig {
  const barY = PROP.counterBarY
  const curtainGeometry = new BoxGeometry(X1 - X0, barY, CURTAIN_DEPTH_M)
  const curtainMaterial = new ShaderMaterial({
    vertexShader: curtainVertex,
    fragmentShader: curtainFragment,
    uniforms: { uColor: { value: C.system }, uOpacity: { value: 0 }, uHalf: { value: barY / 2 }, uFoot: { value: CURTAIN_FOOT_Y } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })
  const curtain = new Mesh(curtainGeometry, curtainMaterial)
  curtain.position.set((X0 + X1) / 2, barY / 2, BEAM_Z)
  curtain.renderOrder = 7
  // The bright line where the light leaves the bar.
  const lineGeometry = new BoxGeometry(X1 - X0, LINE_M, LINE_M)
  const lineMaterial = new MeshBasicMaterial({ color: C.system, transparent: true, opacity: 0.9, depthWrite: false })
  const line = new Mesh(lineGeometry, lineMaterial)
  line.position.set((X0 + X1) / 2, barY - LINE_M / 2, BEAM_Z)
  line.renderOrder = 7
  const sillGeometry = new BoxGeometry(X1 - X0, 0.004, 0.045)
  const sillMaterial = new MeshBasicMaterial({ color: C.system, transparent: true, opacity: 0.7, depthWrite: false })
  const sill = new Mesh(sillGeometry, sillMaterial)
  sill.position.set((X0 + X1) / 2, LAYER.route, BEAM_Z)

  const flowIn = createChevronPath(IN_PATH)
  const flowOut = createChevronPath(OUT_PATH)
  return {
    curtain, line, sill, flowIn, flowOut,
    dispose: () => {
      curtainGeometry.dispose()
      lineGeometry.dispose()
      sillGeometry.dispose()
      curtainMaterial.dispose()
      lineMaterial.dispose()
      sillMaterial.dispose()
      flowIn.dispose()
      flowOut.dispose()
    },
  }
}

export function Entrance({ arm }: EntranceProps): ReactNode {
  const enter = useApp((s) => s.stage === 'enter')
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({ primed: false, passed: -1, flash: 0, flow: 0, shownIn: -1, shownOut: -1, seen: 1, timeS: 0 }), [])
  const rateIn = useRef<HTMLSpanElement>(null)
  const rateOut = useRef<HTMLSpanElement>(null)
  useEffect(() => rig.dispose, [rig])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    // The first frame, and the frame after a jump in the store clock, show things as they are, with nothing in transit.
    const first = !anim.primed || Math.abs(snap.timeS - anim.timeS) > CUT_STORE_S
    anim.primed = true
    anim.timeS = snap.timeS

    // Every person counted in or out makes the curtain flare once.
    const passed = snap.metrics.entered + snap.metrics.left
    if (!first && passed !== anim.passed) anim.flash = 1
    if (first) anim.flash = 0
    anim.passed = passed
    anim.flash = damp(anim.flash, 0, 7, dt)
    const seen = snap.store.quality === 'good' ? 1 : 0.25
    anim.seen = first ? seen : damp(anim.seen, seen, 6, dt)
    rig.curtain.material.uniforms.uOpacity.value = ((CURTAIN_REST + CURTAIN_FLARE * anim.flash) / 2) * anim.seen
    rig.line.material.opacity = (0.75 + 0.25 * anim.flash) * anim.seen
    rig.sill.material.opacity = (0.6 + 0.4 * anim.flash) * anim.seen

    anim.flow = first ? (enter ? 1 : 0) : Math.min(Math.max(anim.flow + (enter ? dt : -dt) / FLOW_DRAW_S, 0), 1)
    const time = ambientTime()
    rig.flowIn.update(anim.flow, time)
    rig.flowOut.update(anim.flow, time)

    const inRate = Math.round(snap.store.inPerMin)
    const outRate = Math.round(snap.store.outPerMin)
    if (rateIn.current && inRate !== anim.shownIn) { anim.shownIn = inRate; rateIn.current.textContent = String(inRate) }
    if (rateOut.current && outRate !== anim.shownOut) { anim.shownOut = outRate; rateOut.current.textContent = String(outRate) }
  })

  return (
    <>
      <primitive object={rig.curtain} />
      <primitive object={rig.line} />
      <primitive object={rig.sill} />
      <primitive object={rig.flowIn.mesh} />
      <primitive object={rig.flowOut.mesh} />
      {/* The same icons as the In and Out rows of the Entrance card, so the number needs no unit of its own here. */}
      <Html position={[IN_X + 1.05, 0.05, RATE_Z]} zIndexRange={[0, 0]} calculatePosition={crispPosition} style={NO_POINTER}>
        <div className="ofl-anchor">
          <div className="ofl-rate" data-show={enter ? '1' : '0'}>
            <LogIn size={15} strokeWidth={2.2} />
            <span ref={rateIn} />
          </div>
        </div>
      </Html>
      <Html position={[OUT_X - 1.05, 0.05, RATE_Z]} zIndexRange={[0, 0]} calculatePosition={crispPosition} style={NO_POINTER}>
        <div className="ofl-anchor">
          <div className="ofl-rate" data-show={enter ? '1' : '0'}>
            <LogOut size={15} strokeWidth={2.2} />
            <span ref={rateOut} />
          </div>
        </div>
      </Html>
    </>
  )
}
