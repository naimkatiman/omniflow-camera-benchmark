/**
 * createWorld(): one canvas, the twin's studio on it, and either the whole twin store or a bare slab to build on.
 * Everything a page draws in 3D goes through the object this returns: the camera (world.view), people
 * (world.crowd), floor frames (world.zone), fixtures (world.parts) and the page's own HTML held beside a place
 * (world.pin).
 *
 * The loop draws only when something changed. A camera move, an easing zone or a page callback that returns true
 * runs it at the display's rate; lanterns swaying and people shifting their weight run it at half that; with
 * nothing moving, off screen, or under reduced motion, it does not run at all.
 */
import { Group, NeutralToneMapping, PerspectiveCamera, Plane, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three'
import type { ClearSpace } from '../scene/camera'
import { FESTIVE, SLAB_RECT } from '../scene/dims'
import { loadFigureAssets } from '../scene/figures'
import { PostChain } from '../scene/live/post'
import { ResolutionGovernor } from '../scene/live/resolution'
import { cameraMotion } from '../scene/live/travel'
import { HERE, WorldUnavailable, reducedMotion, type Rect, type Vec3 } from './base'
import { createWorldCrowd, type CrowdInternal, type CrowdOptions, type WorldCrowd } from './crowd'
import { createFloor, createParts, createSlab, slabRectFor, type Parts } from './parts'
import { PinLayer, type Pin, type PinOptions, type ScreenBox } from './pin'
import { createRig, type CameraRig, type ViewSpec } from './rig'
import { mountStore, type Store, type StoreInternal } from './store'
import { createStudio } from './studio'
import { ZoneLayer, type Zone, type ZoneOptions } from './zones'

export interface WorldOptions {
  /** True mounts the whole twin store. False (default) gives a bare slab and floor to build on with world.parts. */
  store?: boolean
  /** Bare slab only: the floor's rectangle in metres. Default 16 by 10 about the origin. */
  ground?: Rect
  /** Bare slab only: up to four lighter bands inlaid in the floor (a walkway, a lane). */
  bands?: readonly Rect[]
  /** Bare slab only: height of the tallest thing you will stand on it, for the views and the shadow. Default 2.4. */
  height?: number
  /** The view the first frame is drawn from. Default 'overview'. */
  view?: ViewSpec
  /** Drag to orbit, wheel or pinch to zoom. Default true. */
  orbit?: boolean
  /** Default true. */
  shadows?: boolean
  /**
   * True (default) draws as the twin does: one multisampled half-float pass, the miniature blur of the wide views,
   * the neutral tone curve. False draws straight to the canvas with the same tone curve and no blur.
   */
  post?: boolean
  /** Lanterns swaying and standing people shifting their weight. Default true. Reduced motion always stills them. */
  ambient?: boolean
  /** A fixed pixel ratio. Default: the twin's governor, which starts at the device's ratio capped at 1.5 and steps down while frames run late. */
  pixelRatio?: number
  /**
   * The page's own pieces that lie over the canvas: the camera composes every named view in the space they leave
   * free, and no pin lands on one. A selector or a list of elements. Default '[data-panel]'.
   */
  avoid?: string | readonly Element[]
  /**
   * Store only: the baked sky light. Default true: sky.png from beside the module, used only when sky.json beside it
   * says the bake was made from the geometry this module was built with. False for the plain hemisphere; a string
   * for the address of another .png with its .json beside it.
   */
  skyLight?: boolean | string
  /** Folder figures.glb and figures.json are fetched from, with its closing slash. Default: beside the module. */
  figures?: string
}

export interface WorldCheck {
  /** True while the canvas has a live WebGL 2 context. */
  webgl: boolean
  /** Frames drawn since createWorld. 0 means nothing has reached the screen. */
  frames: number
  /** Draw calls and triangles of the last frame. */
  calls: number
  triangles: number
  /** Figures on the floor in the last frame, all crowds together. */
  figures: number
  /** Pins that have a seat right now, and pins made. */
  pinsShown: number
  pins: number
  /** True once the baked sky light is on the store. Always false on a bare slab. */
  skyLight: boolean
  /** Pixel ratio the last frame was drawn at. */
  pixelRatio: number
  /** True while the loop is asleep. */
  asleep: boolean
  /** True after the context was lost and before it came back. */
  lost: boolean
}

export interface World {
  readonly canvas: HTMLCanvasElement
  readonly renderer: WebGLRenderer
  readonly scene: Scene
  readonly camera: PerspectiveCamera
  /** Add your own three.js objects here: it is the model's space, metres, y up. Call invalidate() after changing them. */
  readonly root: Group
  /** The slab's outer footprint. */
  readonly slab: Rect
  /** Resolves when the first frame is on the canvas. */
  readonly ready: Promise<void>
  readonly view: CameraRig
  /** The twin store, when createWorld was called with store: true. */
  readonly store: Store | null
  readonly parts: Parts
  /** A crowd of the twin's figures. Shoppers and staff may share one crowd. */
  crowd(options?: CrowdOptions): WorldCrowd
  /** A frame on the floor in a state colour, with or without the hatch. */
  zone(options: ZoneOptions): Zone
  /** Holds an element of the page beside a place in the model. */
  pin(element: HTMLElement, at: Vec3, options?: PinOptions): Pin
  /** Runs before every frame. Return true to ask for the next frame too; return nothing and the loop may sleep. */
  onFrame(fn: (dt: number, t: number) => boolean | void): () => void
  /** Ask for one frame: call it after changing anything the world cannot see for itself. */
  invalidate(): void
  /** Measure the page's pieces again (see options.avoid) and compose the view for them. Resizes do this by themselves. */
  relayout(): void
  /** Resolves when the figure meshes, the sky light and the typeface have arrived and a frame has been drawn with them. */
  settled(): Promise<void>
  /** A point of the model in CSS pixels from the canvas's top left. `visible` is false behind the camera or off the canvas. */
  project(at: Vec3): { x: number; y: number; visible: boolean }
  /** The point of the floor under a pointer event's clientX and clientY, or null above the horizon. */
  floorAt(clientX: number, clientY: number): [number, number] | null
  check(): WorldCheck
  dispose(): void
}

const DEFAULT_GROUND: Rect = { x0: -8, z0: -5, x1: 8, z1: 5 }
/** The twin's own settings (scene/Effects.tsx). */
const SAMPLES = 4
const FOCUS = 0.52
const BAND = 0.27
const PRECOMPILE_AT_FRAMES = [2, 45, 180]
/** The twin's margins (ui/lib/layout.ts): clear space to the canvas edge, and between the subject and a card. */
const SAFE_MARGIN_PX = 20
const SAFE_GAP_PX = 16
/** The loop stays up this long after a pin last moved, so its glide to a new seat is not cut short. */
const PIN_SETTLE_S = 0.6
const MAX_DT_S = 0.1

/** True when this browser can give a WebGL 2 context. Costs one throwaway canvas. */
export function webglAvailable(): boolean {
  try {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return gl !== null
  } catch {
    return false
  }
}

const ndc = new Vector2()
const v3 = new Vector3()
const floorPlane = new Plane(new Vector3(0, 1, 0), 0)
const ray = new Raycaster()

export function createWorld(canvas: HTMLCanvasElement, options: WorldOptions = {}): World {
  if (!(canvas instanceof HTMLCanvasElement)) throw new WorldUnavailable('createWorld needs a canvas element')
  const usePost = options.post !== false
  const hasStore = options.store === true

  let context: WebGL2RenderingContext | null = null
  try {
    context = canvas.getContext('webgl2', { antialias: !usePost, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' })
  } catch {
    context = null
  }
  if (!context) throw new WorldUnavailable('this browser gave no WebGL 2 context')
  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({ canvas, context })
  } catch (cause) {
    throw new WorldUnavailable(`the renderer could not start (${cause instanceof Error ? cause.message : String(cause)})`)
  }
  renderer.info.autoReset = false
  if (!usePost) renderer.toneMapping = NeutralToneMapping

  const scene = new Scene()
  const camera = new PerspectiveCamera(24, 1, 1.5, 520)
  const root = new Group()
  root.name = 'model'
  scene.add(root)

  let disposed = false
  let lost = false
  let visible = true
  let needs = true
  let raf = 0
  const wake = (): void => {
    needs = true
    schedule()
  }

  const ground = options.ground ?? DEFAULT_GROUND
  const slab: Rect = hasStore ? { ...SLAB_RECT } : slabRectFor(ground)
  const tallest = hasStore ? FESTIVE.postHeight : options.height ?? 2.4

  const studio = createStudio(renderer, scene, { shadows: options.shadows !== false })
  studio.fit(slab, tallest)

  const zones = new ZoneLayer(root, wake)
  const parts = createParts(root, wake)
  let store: StoreInternal | null = null
  const bare: { dispose(): void }[] = []
  if (hasStore) {
    const sky = options.skyLight === false ? null : typeof options.skyLight === 'string' ? options.skyLight : `${HERE}sky.png`
    store = mountStore(root, zones, { festive: true, skyLight: sky }, wake)
  } else {
    const slabMesh = createSlab(slab)
    const floorMesh = createFloor(ground, options.bands ?? [])
    root.add(slabMesh, floorMesh)
    for (const mesh of [slabMesh, floorMesh]) {
      bare.push({
        dispose: () => {
          mesh.removeFromParent()
          mesh.geometry.dispose()
        },
      })
    }
  }

  // The page's own pieces over the canvas, in canvas pixels.
  const size = { width: 0, height: 0 }
  let cards: ScreenBox[] = []
  const pins = new PinLayer(canvas, root, wake)
  const avoid = options.avoid ?? '[data-panel]'
  const watched = new Set<Element>()
  const measure = (): boolean => {
    const frame = canvas.getBoundingClientRect()
    const found: Element[] = typeof avoid === 'string' ? Array.from(document.querySelectorAll(avoid)) : Array.from(avoid)
    const next: ScreenBox[] = []
    for (const el of found) {
      if (pins.layer.contains(el) || el === canvas) continue
      if (!watched.has(el)) {
        watched.add(el)
        sizes?.observe(el)
      }
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      const box = { left: r.left - frame.left, top: r.top - frame.top, right: r.right - frame.left, bottom: r.bottom - frame.top }
      if (box.right <= 0 || box.bottom <= 0 || box.left >= frame.width || box.top >= frame.height) continue
      next.push(box)
    }
    const same = next.length === cards.length && next.every((b, i) => {
      const a = cards[i]
      return Math.abs(a.left - b.left) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.right - b.right) < 0.5 && Math.abs(a.bottom - b.bottom) < 0.5
    })
    cards = next
    return !same
  }
  const clear = (): ClearSpace => ({
    bounds: { left: SAFE_MARGIN_PX, top: SAFE_MARGIN_PX, right: size.width - SAFE_MARGIN_PX, bottom: size.height - SAFE_MARGIN_PX },
    blocks: cards.map((c) => ({ left: c.left - SAFE_GAP_PX, top: c.top - SAFE_GAP_PX, right: c.right + SAFE_GAP_PX, bottom: c.bottom + SAFE_GAP_PX })),
  })

  const rig = createRig({
    camera, dom: canvas, store: hasStore, slab, height: tallest, orbit: options.orbit !== false,
    size: () => size, clear, wake,
  })

  // Resolution: fixed when asked, and in an automated browser so captures repeat; otherwise the twin's governor.
  const automated = typeof navigator !== 'undefined' && navigator.webdriver === true
  const governor = options.pixelRatio === undefined ? new ResolutionGovernor(window.devicePixelRatio || 1) : null
  let ratio = options.pixelRatio ?? governor?.ratio ?? 1
  const chain = usePost ? new PostChain({ samples: SAMPLES, focus: FOCUS, band: BAND }) : null
  // Building shader programs ahead of use only pays where the browser can link them off the main thread; asking
  // for it elsewhere just logs a warning (a software renderer has no such extension).
  const canPrecompile = renderer.extensions.has('KHR_parallel_shader_compile')

  const resize = (): boolean => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (width === size.width && height === size.height && renderer.getPixelRatio() === ratio) return false
    size.width = width
    size.height = height
    pins.fit(canvas)
    if (width === 0 || height === 0) return false
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    return true
  }
  const relayout = (): void => {
    const sized = resize()
    const moved = measure()
    if (sized || moved) {
      rig.recompose()
      pins.nudge()
    }
    wake()
  }
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => relayout())
  sizes?.observe(canvas)
  window.addEventListener('resize', relayout)
  // A card fixed to the window moves over a canvas that scrolls: the pins must give way to where it is now.
  const onScroll = (): void => {
    if (pins.count > 0 && measure()) wake()
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  const seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting
    if (visible) wake()
  })
  seen?.observe(canvas)

  const onLost = (event: Event): void => {
    event.preventDefault()
    lost = true
  }
  const onRestored = (): void => {
    lost = false
    wake()
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  resize()
  measure()
  void rig.flyTo(options.view ?? 'overview', { immediate: true })

  const crowds = new Set<CrowdInternal>()
  const frameFns = new Set<(dt: number, t: number) => boolean | void>()
  const afterFrame: (() => void)[] = []
  const pending = new Set<Promise<unknown>>()
  const track = (p: Promise<unknown>): void => {
    const done = p.then(() => undefined, () => undefined)
    pending.add(done)
    void done.then(() => pending.delete(done))
  }
  if (store) track(store.loaded)
  if (typeof document !== 'undefined' && document.fonts) track(document.fonts.ready)

  let frames = 0
  let t = 0
  let last = 0
  let ambientFrame = 0
  let pinAwake = 0
  let wasBusy = false
  let slept = true
  let figuresDrawn = 0
  let resolveReady: () => void = () => undefined
  const ready = new Promise<void>((resolve) => { resolveReady = resolve })

  function schedule(): void {
    if (disposed || raf !== 0 || !visible) return
    raf = requestAnimationFrame(tick)
  }

  function tick(now: number): void {
    raf = 0
    if (disposed) return
    // The first frame after a sleep is one ordinary frame long, however long the sleep was.
    const dt = slept ? 1 / 60 : Math.min((now - last) / 1000, MAX_DT_S)
    last = now
    slept = true
    if (lost || size.width === 0 || size.height === 0) {
      // Nothing can be drawn; the next resize or the restored context wakes the loop.
      resize()
      return
    }
    const still = reducedMotion()
    const ambient = options.ambient !== false && !still
    let busy = needs
    needs = false

    // The clock of everything that sways or breathes only runs while the loop does.
    if (ambient || busy) t += dt
    for (const fn of frameFns) if (fn(dt, t) === true) busy = true
    if (rig.update(dt)) busy = true
    // Reduced motion: a zone changes state at once instead of easing.
    if (zones.update(still ? 10 : dt)) busy = true
    let alive = parts.tick(t)
    if (store) {
      const level = store.tick(still ? 10 : dt, t, camera, size.height)
      if (level === 2) busy = true
      else if (level === 1) alive = true
    }
    figuresDrawn = 0
    for (const crowd of crowds) {
      if (crowd.tick(t)) alive = true
      figuresDrawn += crowd.spotCount
    }
    if (!ambient) alive = false

    // Half rate while only the ambient motion is running: every other frame is skipped whole.
    if (!busy && alive && pinAwake <= 0) {
      ambientFrame++
      if (ambientFrame % 2 === 1) {
        wasBusy = false
        slept = false
        schedule()
        return
      }
    }

    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    const motion = cameraMotion(camera, frames, now)
    if (pins.update(camera, size, motion, cards, crowds)) pinAwake = PIN_SETTLE_S
    // The camera counts as at rest a moment after it last moved; the pins come back on the frame that says so.
    if (motion !== 'rest') busy = true

    renderer.info.reset()
    if (chain) {
      if (canPrecompile && PRECOMPILE_AT_FRAMES.includes(frames)) chain.precompile(renderer, scene, camera)
      chain.render(renderer, scene, camera, rig.tiltShift)
    } else {
      renderer.render(scene, camera)
    }
    frames++
    if (frames === 1) resolveReady()
    if (afterFrame.length > 0) for (const done of afterFrame.splice(0)) done()

    // The governor only hears about frames that followed one another at full rate; a frame after a sleep says nothing.
    if (governor && (automated || (wasBusy && busy))) {
      governor.frame(dt, automated)
      if (governor.ratio !== ratio) {
        ratio = governor.ratio
        resize()
        needs = true
      }
    }

    if (pinAwake > 0) {
      pinAwake -= dt
      busy = true
    }
    wasBusy = busy
    if (busy || needs || alive) {
      slept = false
      schedule()
    }
  }

  const world: World = {
    canvas, renderer, scene, camera, root, slab, ready,
    view: rig,
    store,
    parts,
    crowd: (crowdOptions = {}) => {
      // Told where the figure files are before the first crowd asks for them.
      const loading = loadFigureAssets(options.figures ?? HERE)
      track(loading)
      const crowd = createWorldCrowd(crowdOptions, () => t, wake, (c) => {
        crowds.delete(c)
        wake()
      })
      root.add(crowd.object)
      crowds.add(crowd)
      track(crowd.whenReady)
      wake()
      return crowd
    },
    zone: (zoneOptions) => zones.create(zoneOptions),
    pin: (element, at, pinOptions) => pins.create(element, at, pinOptions),
    onFrame: (fn) => {
      frameFns.add(fn)
      wake()
      return () => { frameFns.delete(fn) }
    },
    invalidate: wake,
    relayout,
    settled: async () => {
      await ready
      // Loads may start other loads (a crowd made while the sky light is on its way): wait until none is left.
      while (pending.size > 0) await Promise.all([...pending])
      await new Promise<void>((resolve) => {
        afterFrame.push(resolve)
        wake()
        // Off screen the loop does not run, and nothing would ever resolve this.
        if (!visible) resolve()
      })
    },
    project: (at) => {
      v3.set(at[0], at[1], at[2]).applyMatrix4(root.matrixWorld).project(camera)
      const x = (v3.x * 0.5 + 0.5) * size.width
      const y = (-v3.y * 0.5 + 0.5) * size.height
      return { x, y, visible: v3.z > -1 && v3.z < 1 && x >= 0 && y >= 0 && x <= size.width && y <= size.height }
    },
    floorAt: (clientX, clientY) => {
      const frame = canvas.getBoundingClientRect()
      if (frame.width === 0 || frame.height === 0) return null
      ndc.set(((clientX - frame.left) / frame.width) * 2 - 1, -((clientY - frame.top) / frame.height) * 2 + 1)
      camera.updateMatrixWorld()
      ray.setFromCamera(ndc, camera)
      const hit = ray.ray.intersectPlane(floorPlane, v3)
      return hit ? [hit.x, hit.z] : null
    },
    check: () => ({
      webgl: !lost && !renderer.getContext().isContextLost(),
      frames,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      figures: figuresDrawn,
      pinsShown: pins.shown,
      pins: pins.count,
      skyLight: store?.skyLit ?? false,
      pixelRatio: renderer.getPixelRatio(),
      asleep: raf === 0,
      lost,
    }),
    dispose: () => {
      if (disposed) return
      disposed = true
      if (raf !== 0) cancelAnimationFrame(raf)
      raf = 0
      sizes?.disconnect()
      seen?.disconnect()
      window.removeEventListener('resize', relayout)
      window.removeEventListener('scroll', onScroll)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      frameFns.clear()
      for (const done of afterFrame.splice(0)) done()
      pins.dispose()
      for (const crowd of crowds) crowd.dispose()
      crowds.clear()
      rig.dispose()
      store?.dispose()
      parts.dispose()
      zones.dispose()
      for (const piece of bare) piece.dispose()
      studio.dispose()
      chain?.dispose()
      renderer.dispose()
    },
  }
  schedule()
  return world
}
