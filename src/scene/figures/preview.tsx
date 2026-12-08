/**
 * Standalone preview of the figures, served at /figures-preview.html. It puts
 * the crowd on the product's floor under the product's light rig and post
 * chain, so what is judged here is what the store will show, without
 * mounting the store or the simulation.
 *
 * URL flags
 *   view=wide | close | sheet   overview distance (default), the queue at the pay shot's distance, each variant alone
 *   t=<seconds>                 freeze the animation at that time, for repeatable captures
 *   n=<count>                   number of figures (default 120)
 *   load=1                      everyone walking in rows: the frame-time case (use with n=300)
 *   perf=1                      measure frame intervals and show them; the page is ready when the measurement ends
 *   still=1                     force reduced motion on
 *   ghost=1                     draw everyone in the ghost look (areas the store cannot see)
 *   focus=<variant>, side=<degrees>, dist=<metres>, row=back, z=<metres>, y=<metres>, tilt=<degrees>   move the sheet camera in on one figure
 *
 * window.__ready turns true once the meshes are loaded and drawn.
 */
import { Component, StrictMode, Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import '@fontsource-variable/plus-jakarta-sans'
import { BoxGeometry, MeshStandardMaterial, NeutralToneMapping, PlaneGeometry, type PerspectiveCamera } from 'three'
import { STORE } from '../../sim/layout'
import { color, font } from '../../theme/tokens'
import { floorMaterial } from '../FloorMaterial'
import { Studio } from '../Studio'
import { SLAB, SLAB_RECT } from '../dims'
import { paint } from '../lighting'
import { createFigureCrowd, setFigureReducedMotion } from './crowd'
import { SHEET_COUNT, SHEET_PITCH_M, buildCast, writeCast, type PreviewView } from './previewCast'

// The product's post chain is being reworked in this wave; if it fails to load the preview falls back to a plain render.
const Effects = lazy(() => import('../Effects').then((m) => ({ default: m.Effects })))

const query = new URLSearchParams(window.location.search)
const viewParam = query.get('view')
const VIEW: PreviewView = viewParam === 'close' || viewParam === 'sheet' ? viewParam : 'wide'
const FROZEN_T = query.has('t') ? Number(query.get('t')) : null
const COUNT = Math.max(1, Math.min(600, Number(query.get('n') ?? 120) || 120))
const LOAD = query.get('load') === '1'
const PERF = query.get('perf') === '1'
const GHOST = query.get('ghost') === '1'
const READY_AFTER_FRAMES = 24
const PERF_FRAMES = 360

if (query.get('still') === '1') setFigureReducedMotion(true)

interface CameraPose {
  position: [number, number, number]
  target: [number, number, number]
  fov: number
}

/** What to look at, from which side (degrees east of due south), how high and how far back: the product's camera terms. */
function orbit(target: [number, number, number], azimuthDeg: number, elevationDeg: number, distance: number, fov: number): CameraPose {
  const az = (azimuthDeg * Math.PI) / 180
  const el = (elevationDeg * Math.PI) / 180
  return {
    position: [target[0] + distance * Math.sin(az) * Math.cos(el), target[1] + distance * Math.sin(el), target[2] + distance * Math.cos(az) * Math.cos(el)],
    target,
    fov,
  }
}

/** focus=<variant index, may be fractional> moves the sheet camera in on that part of the row; side=<degrees> walks round it. */
const FOCUS = query.has('focus') ? Number(query.get('focus')) : null
const SIDE = Number(query.get('side') ?? 1.5) || 0
/** dist=<metres> overrides how far back the focus camera stands, for looking at one joint. */
const DIST = Number(query.get('dist') ?? 7.4) || 7.4
/** y=<metres> is the height the focus camera looks at, tilt=<degrees> how far down it looks. */
const HEIGHT = Number(query.get('y') ?? 0.86) || 0.86
const TILT = Number(query.get('tilt') ?? 14) || 14
/** row=back aims the focus camera at the walking row instead of the standing one. */
const ROW_Z = query.has('z') ? Number(query.get('z')) || 0 : query.get('row') === 'back' ? -1.7 : 0.6

// The product fits its framings to the store at run time, so the preview keeps fixed copies: the overview's and the pay
// shot's angles from src/scene/camera.ts, at distances that draw a figure the size it has in those shots (about 50 and
// 230 pixels tall at 1080p).
const CAMERAS: Record<PreviewView, CameraPose> = {
  wide: orbit([1.9, 0, 1.9], 24, 38, 66, 24),
  close: orbit([10.0, 0.5, 3.7], -18, 40, 17.5, 22),
  // Low and level, like a model photographed from the table edge.
  sheet: FOCUS === null ? orbit([0, 0.78, -0.2], SIDE, 12, 20, 20) : orbit([(FOCUS - (SHEET_COUNT - 1) / 2) * SHEET_PITCH_M, HEIGHT, ROW_Z], SIDE, TILT, DIST, 20),
}

interface PerfResult { frames: number; meanMs: number; p95Ms: number; maxMs: number; writeMs: number }
interface PreviewWindow { __ready?: boolean; __perf?: PerfResult; __errors?: string[] }
const page = window as unknown as PreviewWindow

function Camera(): null {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const preset = CAMERAS[VIEW]
  useLayoutEffect(() => {
    camera.position.set(preset.position[0], preset.position[1], preset.position[2])
    camera.fov = preset.fov
    camera.near = 0.5
    camera.far = 400
    camera.lookAt(preset.target[0], preset.target[1], preset.target[2])
    camera.updateProjectionMatrix()
  }, [camera, preset])
  return null
}

/** The store's floor and base slab without the store on it. */
function Floor(): ReactNode {
  const floor = useMemo(() => new PlaneGeometry(STORE.x1 - STORE.x0, STORE.z1 - STORE.z0).rotateX(-Math.PI / 2), [])
  const slab = useMemo(() => new BoxGeometry(SLAB_RECT.x1 - SLAB_RECT.x0, SLAB.thickness, SLAB_RECT.z1 - SLAB_RECT.z0), [])
  const slabMaterial = useMemo(() => new MeshStandardMaterial({ color: paint(color.model), roughness: 0.9 }), [])
  return (
    <>
      <mesh geometry={floor} material={floorMaterial} receiveShadow />
      <mesh geometry={slab} material={slabMaterial} position={[0, SLAB.top - SLAB.thickness / 2, 0]} receiveShadow castShadow />
    </>
  )
}

interface FiguresProps { onPerf: (result: PerfResult) => void }

function Figures({ onPerf }: FiguresProps): ReactNode {
  const crowd = useMemo(() => createFigureCrowd(Math.max(COUNT, 32), GHOST ? { look: 'ghost' } : {}), [])
  const cast = useMemo(() => buildCast(VIEW, COUNT, LOAD), [])
  const frames = useRef(0)
  const intervals = useRef<number[]>([])
  const writeCost = useRef(0)
  useEffect(() => () => crowd.dispose(), [crowd])
  useEffect(() => {
    crowd.whenReady.catch((error: unknown) => {
      page.__errors = [...(page.__errors ?? []), `figures: ${error instanceof Error ? error.message : String(error)}`]
    })
  }, [crowd])

  useFrame((state, dt) => {
    const t = FROZEN_T ?? state.clock.elapsedTime
    const before = performance.now()
    writeCast(crowd, cast, t)
    const cost = performance.now() - before
    if (!crowd.ready) return
    frames.current++
    if (!PERF) {
      if (frames.current === READY_AFTER_FRAMES) page.__ready = true
      return
    }
    // Skip the first frames: shader compilation and the first shadow map are not steady state.
    if (frames.current <= 60) return
    intervals.current.push(dt * 1000)
    writeCost.current += cost
    if (intervals.current.length === PERF_FRAMES) {
      const sorted = [...intervals.current].sort((a, b) => a - b)
      const result: PerfResult = {
        frames: sorted.length,
        meanMs: sorted.reduce((sum, v) => sum + v, 0) / sorted.length,
        p95Ms: sorted[Math.floor(sorted.length * 0.95)],
        maxMs: sorted[sorted.length - 1],
        writeMs: writeCost.current / sorted.length,
      }
      page.__perf = result
      page.__ready = true
      onPerf(result)
    }
  })
  return <primitive object={crowd.object} />
}

interface BoundaryProps { fallback: ReactNode; children: ReactNode }
interface BoundaryState { failed: boolean }

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false }
  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }
  componentDidCatch(error: Error): void {
    page.__errors = [...(page.__errors ?? []), `preview: ${error.message}`]
  }
  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** The same tone curve as the post chain, straight on the canvas. */
function PlainRender(): null {
  const gl = useThree((s) => s.gl)
  useLayoutEffect(() => {
    gl.toneMapping = NeutralToneMapping
  }, [gl])
  return null
}

function Preview(): ReactNode {
  const [perf, setPerf] = useState<PerfResult | null>(null)
  const preset = CAMERAS[VIEW]
  return (
    <div style={{ position: 'fixed', inset: 0, background: color.paper }}>
      <Canvas shadows dpr={[1, 2]} gl={{ antialias: true, powerPreference: 'high-performance' }} camera={{ position: preset.position, fov: preset.fov, near: 0.5, far: 400 }}>
        <Camera />
        <Studio onTableClick={() => undefined} />
        <Floor />
        <Figures onPerf={setPerf} />
        <Boundary fallback={<PlainRender />}>
          <Suspense fallback={null}>
            <Effects />
          </Suspense>
        </Boundary>
      </Canvas>
      {perf && (
        <div style={{ position: 'fixed', left: 24, top: 24, padding: '14px 18px', background: color.card, border: `1px solid ${color.line}`, borderRadius: 16, fontFamily: font.family, fontSize: 15, fontWeight: 500, color: color.ink, fontVariantNumeric: 'tabular-nums' }}>
          {COUNT} figures: frame {perf.meanMs.toFixed(1)} ms mean, {perf.p95Ms.toFixed(1)} ms p95, {perf.maxMs.toFixed(1)} ms max over {perf.frames} frames. Writing the crowd: {perf.writeMs.toFixed(2)} ms per frame.
        </div>
      )}
    </div>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('root element missing')
createRoot(root).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
)
