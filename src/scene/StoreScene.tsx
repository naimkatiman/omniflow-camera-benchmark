import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { Group, PerspectiveCamera } from 'three'
import { useApp, type Arm } from '../state/store'
import { CameraRig } from './CameraRig'
import { Effects } from './Effects'
import { StoreModel } from './StoreModel'
import { Studio } from './Studio'
import { GLIDE_SECONDS } from './camera'
import { compareState } from './compareState'
import { COMPARE_HALF_GAP } from './dims'

// Loaded on its own, like the parts in App: a broken live layer must not take the model down with it.
const LiveLayers = lazy(() => import('./live/LiveLayers').then((m) => ({ default: m.LiveLayers })))

/** How far off to the left the baseline store waits before it glides in. */
const BASELINE_TRAVEL = 46

interface LiveSlotProps { arm: Arm }
interface LiveSlotState { failed: boolean }

/**
 * Mounts the live layers for one store. If they throw, the static model
 * stays up and the failure is reported to the capture harness, the same way
 * the app-level boundaries do it.
 */
class LiveSlot extends Component<LiveSlotProps, LiveSlotState> {
  state: LiveSlotState = { failed: false }
  static getDerivedStateFromError(): LiveSlotState {
    return { failed: true }
  }
  componentDidCatch(error: Error): void {
    const w = window as unknown as { __errors?: string[] }
    w.__errors = [...(w.__errors ?? []), `live(${this.props.arm}): ${error.message}`]
  }
  render(): ReactNode {
    if (this.state.failed) return null
    return (
      <Suspense fallback={null}>
        <LiveLayers arm={this.props.arm} />
      </Suspense>
    )
  }
}

const wantsReadyFlag = new URLSearchParams(window.location.search).get('ready') === '1'
const wantsExport = import.meta.env.DEV && new URLSearchParams(window.location.search).get('export') === '1'

/**
 * Hands the scene to the Blender export (scripts/blender-*.mjs). The module is
 * only ever requested from the dev server, so it is absent from a build.
 */
function DevExport(): null {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    if (import.meta.env.DEV) void import('./bake/exportScene').then((m) => m.installExport(gl, scene, camera as PerspectiveCamera))
  }, [gl, scene, camera])
  return null
}
/** Frames to let fonts, shaders and the shadow map settle before a preview capture. */
const READY_AFTER_FRAMES = 24

/**
 * The scale model and everything that frames it: studio, light, camera, post
 * effects, and one or two stores on the table. In the comparison the baseline
 * store glides in on the left and the OmniFlow store moves right to make room.
 */
export function StoreScene(): ReactNode {
  const compare = useApp((s) => s.compare)
  const shot = useApp((s) => s.shot)
  const [baselineMounted, setBaselineMounted] = useState(compare)
  const main = useRef<Group>(null)
  const baseline = useRef<Group>(null)
  const glide = useRef({ value: compare ? 1 : 0, velocity: 0 })
  const frames = useRef(0)

  useEffect(() => {
    if (compare) setBaselineMounted(true)
  }, [compare])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const g = glide.current
    const goal = compare ? 1 : 0
    if (shot !== null) {
      g.value = goal
      g.velocity = 0
    } else {
      // The same critically damped spring as the camera, so store and camera arrive together.
      const omega = 2 / (GLIDE_SECONDS / 3.6)
      const x = omega * dt
      const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
      const change = g.value - goal
      const temp = (g.velocity + omega * change) * dt
      g.velocity = (g.velocity - omega * temp) * decay
      g.value = goal + (change + temp) * decay
    }
    const t = g.value
    const mainX = COMPARE_HALF_GAP * t
    const baselineX = -COMPARE_HALF_GAP - (1 - t) * BASELINE_TRAVEL
    if (main.current) main.current.position.x = mainX
    if (baseline.current) baseline.current.position.x = baselineX
    compareState.t = t
    compareState.mainX = mainX
    compareState.baselineX = baselineX
    compareState.baselineMounted = baseline.current !== null
    if (!compare && baselineMounted && t < 0.002) setBaselineMounted(false)

    if (wantsReadyFlag && frames.current < READY_AFTER_FRAMES) {
      frames.current++
      if (frames.current === READY_AFTER_FRAMES) (window as unknown as { __ready?: boolean }).__ready = true
    }
  })

  return (
    <>
      <Studio onTableClick={() => useApp.getState().setStage(null)} />
      <CameraRig />
      <group ref={main}>
        <StoreModel label="OmniFlow" plateSide="right">
          <LiveSlot arm="main" />
        </StoreModel>
      </group>
      {baselineMounted && (
        <group ref={baseline} position={[-COMPARE_HALF_GAP - BASELINE_TRAVEL, 0, 0]}>
          <StoreModel label="Baseline" plateSide="left">
            <LiveSlot arm="shadow" />
          </StoreModel>
        </group>
      )}
      <Effects />
      {wantsExport && <DevExport />}
    </>
  )
}
