// The live store stage behind every slide: the Blender-assembled store model in the product's light rig, camera
// glides between named poses, state painted on the floor, OmniFlow's blue routes, the lit sale sign, a paper veil
// and the Blender choreography driven step by step. Plain three, no framework. Contract: src/contracts.ts.
import {
  Color, Euler, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type Material, type Object3D,
} from 'three'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { AnchorName, CreateStage, ScreenPoint, Stage, StageApplyOptions, StageCue } from '../contracts'
import { CameraRig, OVERVIEW, parsePoses, type Poses } from './camera'
import { Choreography, parseChoreo, type ChoreoSpec } from './choreo'
import { Fade } from './fade'
import { Heat, WalkwayHatch, ZoneFloors, densityFromFigures } from './floor'
import { ANCHORS, DISPATCH_FALLBACK, ZONES, type Pt } from './layout'
import { PostChain } from './post'
import { applyBakedSky, createRig, installShadowFilter, loadSky, type RigNumbers } from './rig'
import { Chevrons, Dispatch, Journey } from './routes'
import { FONT_FAMILY, SignFace } from './sign'

/** Multisample count of the scene target (the product's own setting). */
const SAMPLES = 4
/** Upper bound on the device pixel ratio outside still mode: the budget is 60 fps at 1080p on an integrated GPU. */
const MAX_PIXEL_RATIO = 1.25
/** Lantern sway: about a degree and a half (the product's Festive.tsx). */
const SWAY = 0.028
const FONT_TIMEOUT_MS = 2500

export interface StageDebug {
  groups: string[]
  lanterns: number
  figures: number
  drawCalls: number
  triangles: number
  pixelRatio: number
  shadowFilter: boolean
  dispatchFromTrack: boolean
}

const json = async (url: string): Promise<unknown> => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return r.json()
}

async function loadFont(url: string): Promise<void> {
  if (typeof FontFace === 'undefined' || !document.fonts) return
  try {
    const face = new FontFace('Plus Jakarta Sans', `url(${url})`, { weight: '200 800', style: 'normal' })
    document.fonts.add(face)
    await Promise.race([face.load(), new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS))])
    await Promise.race([document.fonts.load(`700 40px ${FONT_FAMILY}`), new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS))])
  } catch {
    // The sign falls back to the system face: still a usable sign.
  }
}

/** Every node that carries a figure: the merged crowd and the figures cut out for choreography. */
const isFigure = (o: Object3D): boolean => /fig_/.test(o.name)

/**
 * Re-spaces a sampled walk evenly along its length. The walk eases in and out, so time samples bunch up at both
 * ends; bunched points give the ribbon tiny legs whose mitres fold over. Blender's walks are already smooth curves.
 */
const ROUTE_SPACING_M = 0.4

function resample(points: readonly Pt[]): Pt[] {
  if (points.length < 2) return points.slice()
  const cumulative = [0]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Pt
    const b = points[i] as Pt
    cumulative.push((cumulative[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  const total = cumulative[cumulative.length - 1] ?? 0
  const count = Math.max(1, Math.round(total / ROUTE_SPACING_M))
  const out: Pt[] = []
  let j = 1
  for (let k = 0; k <= count; k++) {
    const d = (total * k) / count
    while (j < points.length - 1 && (cumulative[j] ?? 0) < d) j++
    const a = points[j - 1] as Pt
    const b = points[j] as Pt
    const d0 = cumulative[j - 1] ?? 0
    const span = (cumulative[j] ?? 0) - d0
    const t = span > 1e-6 ? Math.min(1, Math.max(0, (d - d0) / span)) : 0
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  }
  return out
}

interface Live {
  scene: Scene
  post: PostChain
  zones: ZoneFloors
  heat: Heat
  hatch: WalkwayHatch
  journey: Journey
  dispatch: Dispatch
  chevrons: Chevrons
  sign: SignFace
  choreo: Choreography
  /** The staff member the dispatch route follows, when the model carries one. */
  walker: Object3D | null
  lanterns: { node: Object3D; base: Euler; phase: number; phase2: number }[]
  disposeRig: () => void
  gltf: GLTF
}

export const createStage: CreateStage = (options) => {
  const { canvas, still } = options
  const reduced = options.reducedMotion
  const base = options.assetBase.endsWith('/') ? options.assetBase : `${options.assetBase}/`
  const listeners = new Set<() => void>()
  const camera = new PerspectiveCamera(OVERVIEW.fov, 16 / 9, 0.3, 900)
  const rig = new CameraRig(camera, OVERVIEW)
  const veil = new Fade(0, 6)
  const point = new Vector3()
  const debug: StageDebug = { groups: [], lanterns: 0, figures: 0, drawCalls: 0, triangles: 0, pixelRatio: 1, shadowFilter: false, dispatchFromTrack: false }

  let renderer: WebGLRenderer | null = null
  let live: Live | null = null
  let poses: Poses | null = null
  let pending: { cue: StageCue; immediate: boolean } | null = null
  let dirty = true
  let animating = false
  let disposed = false
  let raf = 0
  let last = 0
  let clock = 0
  let shadowsDirty = true

  const size = (): { w: number; h: number } => ({
    w: Math.max(1, canvas.clientWidth || canvas.width || window.innerWidth),
    h: Math.max(1, canvas.clientHeight || canvas.height || window.innerHeight),
  })

  function resize(): void {
    const { w, h } = size()
    if (renderer) {
      renderer.setPixelRatio(still ? 1 : Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
      renderer.setSize(w, h, false)
      debug.pixelRatio = renderer.getPixelRatio()
    }
    rig.setAspect(w / h)
    dirty = true
  }

  function applyNow(cue: StageCue, requested: boolean): void {
    if (!live || !poses) return
    const immediate = requested || still || reduced
    rig.go(poses[cue.pose] ?? poses.overview, immediate)
    const wait = rig.gliding ? rig.remaining : 0
    live.zones.apply(cue.zones, immediate)
    live.heat.apply(cue.heat, live.zones.heatTintOfA(), immediate)
    live.sign.apply(Boolean(cue.signOn), immediate)
    live.chevrons.apply(Boolean(cue.signOn), immediate)
    const route = cue.route ?? 'none'
    live.journey.apply(route === 'journey', route === 'journey' ? (cue.journeyProgress ?? 0) : 0, immediate)
    live.dispatch.apply(route === 'dispatch', immediate)
    live.choreo.apply(cue.choreo, immediate, wait)
    // The hatch follows the line: it changes as the played queue segment ends, not when the step starts.
    live.hatch.apply(cue.walkwayHatch, immediate, live.choreo.remaining('queue') - 0.4)
    veil.set(Math.min(1, Math.max(0, cue.veil ?? 0)), immediate)
    shadowsDirty = true
    dirty = true
    // Lay the immediate state down at once, so a capture right after apply sees it.
    step(0)
  }

  /** Advances everything by dt seconds. Returns true while anything is still in motion. */
  function step(dt: number): boolean {
    if (!live) return false
    let moving = rig.update(dt)
    if (live.zones.update(dt)) moving = true
    if (live.heat.update(dt)) moving = true
    if (live.hatch.update(dt)) moving = true
    if (live.sign.update(dt)) moving = true
    if (live.chevrons.update(dt, still || reduced ? null : clock)) moving = true
    if (live.journey.update(dt)) moving = true
    if (live.choreo.update(dt)) {
      moving = true
      shadowsDirty = true
    }
    const walker = live.walker
    let at: Pt | null = null
    if (walker) {
      walker.getWorldPosition(point)
      at = [point.x, point.z]
    }
    if (live.dispatch.update(dt, at)) moving = true
    if (veil.step(dt)) moving = true
    if (moving) dirty = true
    return moving
  }

  function render(): void {
    if (!renderer || !live) return
    renderer.shadowMap.needsUpdate = shadowsDirty
    shadowsDirty = false
    // Counted over the whole frame (shadow pass, scene, post quad), not just the last draw.
    renderer.info.reset()
    live.post.render(renderer, live.scene, camera, rig.tilt, veil.value)
    debug.drawCalls = renderer.info.render.calls
    debug.triangles = renderer.info.render.triangles
    dirty = false
    for (const listener of listeners) listener()
  }

  function frame(now: number): void {
    if (disposed) return
    raf = requestAnimationFrame(frame)
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0
    last = now
    clock += dt
    if (!live) return
    animating = step(dt)
    // Ambient motion: the lanterns sway a little. Off in still mode and for reduced motion.
    if (!still && !reduced) {
      for (const l of live.lanterns) {
        l.node.rotation.set(l.base.x + Math.sin(clock * 1.05 + l.phase) * SWAY, l.base.y, l.base.z + Math.sin(clock * 0.83 + l.phase2) * SWAY * 0.7)
      }
      if (live.lanterns.length) dirty = true
    }
    if (dirty) render()
  }

  async function load(): Promise<void> {
    try {
      renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false })
    } catch (e) {
      throw new Error(`WebGL is not available: ${String(e)}`)
    }
    if (!renderer.getContext()) throw new Error('WebGL is not available')
    debug.shadowFilter = installShadowFilter()
    renderer.toneMapping = NeutralToneMapping
    renderer.outputColorSpace = SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    // The key light's shadow is drawn again only when something that casts one has moved.
    renderer.shadowMap.autoUpdate = false
    renderer.info.autoReset = false
    resize()

    const draco = new DRACOLoader().setDecoderPath(`${base}vendor/draco/`)
    const loader = new GLTFLoader().setDRACOLoader(draco)
    const [rigNumbers, poseData, choreoData, gltf, sky] = await Promise.all([
      json(`${base}models/rig.json`) as Promise<RigNumbers & { backdrop?: [number, number, number] }>,
      json(`${base}models/poses.json`).catch(() => null),
      json(`${base}models/choreo.json`).catch(() => null),
      loader.loadAsync(`${base}models/store.glb`),
      loadSky(`${base}models/sky.png`).catch(() => null),
      loadFont(`${base}fonts/plus-jakarta-sans-latin-wght-normal.woff2`),
    ])
    draco.dispose()
    if (disposed) return
    poses = parsePoses(poseData)

    const scene = new Scene()
    const bd = rigNumbers.backdrop
    scene.background = bd ? new Color().setRGB(bd[0], bd[1], bd[2]) : new Color('#F4F5F7')
    const studio = createRig(scene, rigNumbers)

    // Shadow flags and the baked sky, as blender-probe/web/main.js proved them.
    const sizeCount = new Map<object, number>()
    gltf.scene.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const material = mesh.material as Material
      const unlit = (material as MeshBasicMaterial).isMeshBasicMaterial === true
      const noShadow = /^ns__/.test(o.name) || /^ns__/.test(String(o.userData.name ?? ''))
      mesh.castShadow = !unlit && !material.transparent && !noShadow && o.name !== 'floor'
      mesh.receiveShadow = !unlit
      if (sky && (o.name === 'shell_matte' || o.name === 'shell_satin')) applyBakedSky(material as MeshStandardMaterial, sky)
      sizeCount.set(mesh.geometry, (sizeCount.get(mesh.geometry) ?? 0) + 1)
      if (isFigure(o)) debug.figures++
    })
    scene.add(gltf.scene)

    // Lanterns: one mesh hung many times over the walkway, each from its own origin (checked in the GLB).
    const lanterns: Live['lanterns'] = []
    gltf.scene.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh || (sizeCount.get(mesh.geometry) ?? 0) < 6 || o.position.y < 3) return
      lanterns.push({ node: o, base: o.rotation.clone(), phase: lanterns.length * 1.7, phase2: lanterns.length * 2.3 + 0.4 })
    })
    debug.lanterns = lanterns.length

    const layers = new Group()
    layers.name = 'stage_layers'
    scene.add(layers)
    const spec: ChoreoSpec = parseChoreo(choreoData)
    const choreo = new Choreography(gltf.scene, gltf.animations, spec)
    debug.groups = choreo.names

    // Heat from where the people of zone A stand at rest.
    const density = densityFromFigures(gltf.scene, isFigure, ZONES.A.rect)
    // The dispatch route is the staff figure's own walk when the model carries one.
    const walker = choreo.mover('staff', 'staff_dispatch')
    const walked = walker ? choreo.samplePath('staff', 'staff_dispatch', walker, 120) : null
    const route = walked ? resample(walked) : null
    debug.dispatchFromTrack = Boolean(route && route.length >= 2 && Math.hypot((route[0] as Pt)[0] - (route[route.length - 1] as Pt)[0], (route[0] as Pt)[1] - (route[route.length - 1] as Pt)[1]) > 1)

    const sign = new SignFace(layers)
    live = {
      scene,
      post: new PostChain(SAMPLES),
      zones: new ZoneFloors(layers),
      heat: new Heat(layers, density),
      hatch: new WalkwayHatch(layers),
      journey: new Journey(layers),
      dispatch: new Dispatch(layers, debug.dispatchFromTrack && route ? route : DISPATCH_FALLBACK),
      chevrons: new Chevrons(layers),
      sign,
      choreo,
      walker,
      lanterns,
      disposeRig: studio.dispose,
      gltf,
    }
    applyNow(pending?.cue ?? { pose: 'overview' }, true)
    pending = null
    // Compile every program now (hidden layers included), so the first glide does not stall on a shader.
    await renderer.compileAsync(scene, camera)
    if (disposed) return
    render()
    raf = requestAnimationFrame(frame)
  }

  const ready = load()
  ready.catch(() => undefined)

  const stage: Stage & { debug: () => StageDebug } = {
    ready,
    apply(cue: StageCue, opts: StageApplyOptions): void {
      if (!live) {
        pending = { cue, immediate: true }
        return
      }
      applyNow(cue, opts.immediate)
      if (still || reduced || opts.immediate) render()
    },
    project(anchor: AnchorName): ScreenPoint {
      const a = ANCHORS[anchor]
      const { w, h } = size()
      if (!a) return { x: 0, y: 0, visible: false }
      point.set(a[0], a[1], a[2]).project(camera)
      const x = (point.x * 0.5 + 0.5) * w
      const y = (-point.y * 0.5 + 0.5) * h
      const visible = point.z > -1 && point.z < 1 && x >= 0 && x <= w && y >= 0 && y <= h
      return { x, y, visible }
    },
    onFrame(listener: () => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    isSettled(): boolean {
      if (!live) return false
      return !animating && !dirty && !rig.gliding && !live.choreo.playing && step(0) === false
    },
    resize,
    dispose(): void {
      disposed = true
      cancelAnimationFrame(raf)
      listeners.clear()
      if (live) {
        live.zones.dispose()
        live.heat.dispose()
        live.hatch.dispose()
        live.journey.dispose()
        live.dispatch.dispose()
        live.chevrons.dispose()
        live.sign.dispose()
        live.choreo.dispose()
        live.post.dispose()
        live.disposeRig()
        live.gltf.scene.traverse((o) => {
          const mesh = o as Mesh
          if (!mesh.isMesh) return
          mesh.geometry.dispose()
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const m of materials) {
            for (const v of Object.values(m)) if (v && typeof v === 'object' && 'isTexture' in v) (v as { dispose: () => void }).dispose()
            m.dispose()
          }
        })
        live = null
      }
      renderer?.dispose()
      renderer = null
    },
    debug: () => ({ ...debug }),
  }


  return stage
}
