/**
 * The camera, as the twin's CameraRig does it without React. A named view says what must be seen and from where;
 * the twin's own solver (scene/camera.ts frame()) decides where the camera stands for the window at hand, clear of
 * the page's cards. Moves between views are a timed ease along an orbit; the pointer takes over the moment it
 * touches the scene, inside the twin's limits.
 */
import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CAMERA_PRESETS, GLIDE_SECONDS, ORBIT_LIMITS, frame, type Box, type CameraPose, type ClearSpace, type Framing } from '../scene/camera'
import { SLAB_RECT, TABLE_Y, WALL } from '../scene/dims'
import { noteUserMove, noteViewChange } from '../scene/live/travel'
import { WALKWAY } from '../sim/layout'
import { reducedMotion, type Rect, type Vec3 } from './base'

export type { Box, Framing }

/** A view by what must be seen: the solver keeps every box whole and clear of the page's cards. */
export interface SubjectView {
  subject: readonly Box[]
  /** Side the camera stands on, in degrees east of due south (the shopfront). */
  azimuthDeg: number
  /** Degrees above the floor. */
  elevationDeg: number
  /** Vertical field of view. The twin uses 22 to 24. Default 24. */
  fov?: number
  /** Miniature blur at the top and bottom of the frame, 0 to 1. Wide views only. Default 0. */
  tiltShift?: number
  /** Share of the largest clear fit the subject is drawn at. Default 0.95. */
  fill?: number
  /** Where the subject rests when there is room to spare: [0, 0] top left, [1, 1] bottom right. Default the middle. */
  anchor?: readonly [number, number]
}

/** A free view: look at `target` from `distance` metres. */
export interface FreeView {
  target: Vec3
  distance: number
  azimuthDeg: number
  elevationDeg: number
  fov?: number
  tiltShift?: number
}

export type ViewSpec = string | SubjectView | FreeView

export interface FlyOptions {
  /** Cut instead of gliding. Reduced motion always cuts. */
  immediate?: boolean
  /** Seconds the move takes. Default 1.1, the twin's. */
  seconds?: number
}

export interface CameraRig {
  /** Glides to a view. Resolves when the camera rests there, or at once if the pointer takes over. */
  flyTo(view: ViewSpec, options?: FlyOptions): Promise<void>
  /** Adds or replaces a named view. */
  define(name: string, view: SubjectView | FreeView): void
  /** Names flyTo accepts. */
  names(): string[]
  /** True while a glide is under way. */
  readonly flying: boolean
  /** True once the visitor has moved the camera since the last flyTo. */
  readonly userMoved: boolean
  /** Drag to orbit, wheel or pinch to zoom, inside the twin's limits. */
  orbit: boolean
  /** Where the camera is now. */
  pose(): { position: Vec3; target: Vec3; fov: number }
  /** Called when a glide starts ('fly'), the pointer takes over ('user') and the camera comes to rest ('rest'). */
  onMove(fn: (what: 'fly' | 'user' | 'rest') => void): () => void
}

export interface RigInternal extends CameraRig {
  /** Once a frame. Returns true while the camera is being moved by the rig or is still coasting. */
  update(dt: number): boolean
  /** The window or the cards changed: compose the current view again unless the visitor has taken the camera. */
  recompose(): void
  readonly tiltShift: number
  dispose(): void
}

interface Orbit { tx: number; ty: number; tz: number; radius: number; polar: number; azimuth: number; fov: number }
const ORBIT_KEYS = ['tx', 'ty', 'tz', 'radius', 'polar', 'azimuth', 'fov'] as const
const RAD = Math.PI / 180
const easeInOut = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)
const TILT_NEAR = 26
const TILT_FAR = 46

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({ min: [x0, y0, z0], max: [x1, y1, z1] })

/** A floor area as a grid of boxes, so a card may sit in the corner the model leaves empty (see scene/camera.ts). */
export function tiles(r: Rect, y0: number, y1: number, nx: number, nz: number): Box[] {
  const out: Box[] = []
  for (let i = 0; i < nx; i++) {
    for (let k = 0; k < nz; k++) {
      out.push(box(r.x0 + ((r.x1 - r.x0) * i) / nx, y0, r.z0 + ((r.z1 - r.z0) * k) / nz, r.x0 + ((r.x1 - r.x0) * (i + 1)) / nx, y1, r.z0 + ((r.z1 - r.z0) * (k + 1)) / nz))
    }
  }
  return out
}

/** The twin's views under the names the pages use, plus the two the twin has no stage for. */
function storeViews(): Record<string, SubjectView> {
  const p = CAMERA_PRESETS
  // The twin rests each subject where its own cards leave room. A page has other cards, or none: the subject rests
  // in the middle of whatever space is clear.
  const centred = (framing: Framing): SubjectView => ({ ...framing, anchor: [0.5, 0.5] })
  return {
    overview: centred(p.overview),
    checkout: centred(p.pay),
    entrance: centred(p.enter),
    browse: centred(p.browse),
    fitting: centred(p.fit),
    staff: centred(p.staff),
    // The through-route from door to door, with the people standing in it and the shopfront edge below.
    walkway: {
      subject: [box(WALKWAY.x0, 0, WALKWAY.z0 - 0.6, WALKWAY.x1, 2.0, WALKWAY.z1), box(WALKWAY.x0, TABLE_Y, WALKWAY.z1, WALKWAY.x1, 0.4, SLAB_RECT.z1)],
      // Low in the frame: the store behind the route fills the space above it.
      azimuthDeg: 8, elevationDeg: 42, fov: 22, tiltShift: 0.2, fill: 0.96, anchor: [0.5, 0.7],
    },
    // The whole model from above: as steep as the orbit limit allows, so a drag starts from where the view is.
    plan: { subject: tiles(SLAB_RECT, TABLE_Y, WALL.height, 6, 4), azimuthDeg: 0, elevationDeg: PLAN_ELEVATION_DEG, fov: 24, tiltShift: 0, fill: 0.97, anchor: [0.5, 0.5] },
  }
}

/** Just inside the steepest angle the pointer may reach (ORBIT_LIMITS.minPolar). */
export const PLAN_ELEVATION_DEG = 90 - (ORBIT_LIMITS.minPolar / RAD) - 0.4

function groundViews(slab: Rect, height: number): Record<string, SubjectView> {
  const subject = tiles(slab, TABLE_Y, height, 4, 3)
  return {
    overview: { subject, azimuthDeg: 24, elevationDeg: 32, fov: 24, tiltShift: 1, fill: 0.95, anchor: [0.5, 0.5] },
    plan: { subject, azimuthDeg: 0, elevationDeg: PLAN_ELEVATION_DEG, fov: 24, tiltShift: 0, fill: 0.97, anchor: [0.5, 0.5] },
  }
}

export interface RigSetup {
  camera: PerspectiveCamera
  dom: HTMLElement
  store: boolean
  /** Outer footprint of the slab, and the height of what stands on it. */
  slab: Rect
  height: number
  orbit: boolean
  /** Size of the canvas in CSS pixels. */
  size: () => { width: number; height: number }
  /** What the views are composed around. */
  clear: () => ClearSpace
  wake: () => void
}

const scratch = new Vector3()
const sph = new Spherical()

export function createRig(setup: RigSetup): RigInternal {
  const { camera, dom } = setup
  const views: Record<string, SubjectView | FreeView> = setup.store ? storeViews() : groundViews(setup.slab, setup.height)
  const listeners = new Set<(what: 'fly' | 'user' | 'rest') => void>()
  const emit = (what: 'fly' | 'user' | 'rest'): void => listeners.forEach((fn) => fn(what))

  camera.near = 1.5
  camera.far = 520
  camera.updateProjectionMatrix()

  const controls = new OrbitControls(camera, dom)
  controls.enableDamping = true
  controls.dampingFactor = 0.085
  controls.rotateSpeed = 0.55
  controls.zoomSpeed = 0.85
  controls.panSpeed = 0.8
  controls.screenSpacePanning = false
  controls.zoomToCursor = true
  controls.minDistance = ORBIT_LIMITS.minDistance
  controls.maxDistance = ORBIT_LIMITS.maxDistance
  controls.minPolarAngle = ORBIT_LIMITS.minPolar
  controls.maxPolarAngle = ORBIT_LIMITS.maxPolar
  controls.enabled = setup.orbit

  const pose: Orbit = { tx: 0, ty: 0, tz: 0, radius: 40, polar: 1, azimuth: 0, fov: 24 }
  let from: Orbit = { ...pose }
  let goal: { orbit: Orbit; tiltShift: number } | null = null
  let current: ViewSpec = 'overview'
  let gliding = false
  let elapsed = 0
  let seconds = GLIDE_SECONDS
  let userMoved = false
  let coasting = 0
  let tilt = 0
  let settle: (() => void) | null = null

  // The look-at point may wander as far as the twin allows about its store, or a little past a smaller slab.
  const panX = setup.store ? ORBIT_LIMITS.panX : (setup.slab.x1 - setup.slab.x0) / 2 + 2
  const panZ = setup.store ? ORBIT_LIMITS.panZ : (setup.slab.z1 - setup.slab.z0) / 2 + 2
  const midX = setup.store ? 0 : (setup.slab.x0 + setup.slab.x1) / 2
  const midZ = setup.store ? 0 : (setup.slab.z0 + setup.slab.z1) / 2

  const isFree = (v: SubjectView | FreeView): v is FreeView => 'target' in v

  const solve = (spec: ViewSpec): { orbit: Orbit; tiltShift: number } => {
    const view = typeof spec === 'string' ? views[spec] : spec
    if (!view) throw new Error(`OmniFlow world: no view named "${String(spec)}". Known: ${Object.keys(views).join(', ')}`)
    if (isFree(view)) {
      return {
        orbit: {
          tx: view.target[0], ty: view.target[1], tz: view.target[2], radius: view.distance,
          polar: (90 - view.elevationDeg) * RAD, azimuth: view.azimuthDeg * RAD, fov: view.fov ?? 24,
        },
        tiltShift: view.tiltShift ?? 0,
      }
    }
    const framing: Framing = {
      subject: view.subject, azimuthDeg: view.azimuthDeg, elevationDeg: view.elevationDeg, fov: view.fov ?? 24,
      tiltShift: view.tiltShift ?? 0, fill: view.fill ?? 0.95, anchor: view.anchor ?? [0.5, 0.5],
    }
    const size = setup.size()
    const solved: CameraPose = frame(framing, Math.max(1, size.width), Math.max(1, size.height), setup.clear())
    sph.setFromVector3(scratch.set(solved.position[0] - solved.target[0], solved.position[1] - solved.target[1], solved.position[2] - solved.target[2]))
    return {
      orbit: { tx: solved.target[0], ty: solved.target[1], tz: solved.target[2], radius: sph.radius, polar: sph.phi, azimuth: sph.theta, fov: solved.fov },
      tiltShift: solved.tiltShift,
    }
  }

  const apply = (): void => {
    sph.set(pose.radius, pose.polar, pose.azimuth)
    camera.position.setFromSpherical(sph).add(scratch.set(pose.tx, pose.ty, pose.tz))
    camera.lookAt(pose.tx, pose.ty, pose.tz)
    if (Math.abs(camera.fov - pose.fov) > 1e-4) {
      camera.fov = pose.fov
      camera.updateProjectionMatrix()
    }
    controls.target.set(pose.tx, pose.ty, pose.tz)
  }

  const finish = (): void => {
    const done = settle
    settle = null
    done?.()
  }

  const cut = (g: { orbit: Orbit; tiltShift: number }): void => {
    Object.assign(pose, g.orbit)
    tilt = g.tiltShift
    gliding = false
    apply()
    controls.update()
    finish()
    setup.wake()
  }

  /** Start the glide from wherever the camera is now, which may be where the visitor left it. */
  const depart = (): void => {
    const target = controls.target
    sph.setFromVector3(scratch.copy(camera.position).sub(target))
    Object.assign(pose, { tx: target.x, ty: target.y, tz: target.z, radius: sph.radius, polar: sph.phi, azimuth: sph.theta, fov: camera.fov })
    from = { ...pose }
    elapsed = 0
    gliding = true
    noteViewChange()
    emit('fly')
    setup.wake()
  }

  const onStart = (): void => {
    if (gliding) finish()
    gliding = false
    userMoved = true
    noteUserMove()
    emit('user')
    setup.wake()
  }
  const onChange = (): void => {
    coasting = 0.6
    setup.wake()
  }
  controls.addEventListener('start', onStart)
  controls.addEventListener('change', onChange)

  const rig: RigInternal = {
    flyTo: (view, options) => {
      finish()
      current = view
      userMoved = false
      const g = solve(view)
      goal = g
      seconds = options?.seconds ?? GLIDE_SECONDS
      if (options?.immediate || reducedMotion() || seconds <= 0) {
        noteViewChange()
        cut(g)
        return Promise.resolve()
      }
      depart()
      return new Promise<void>((resolve) => { settle = resolve })
    },
    define: (name, view) => { views[name] = view },
    names: () => Object.keys(views),
    get flying() { return gliding },
    get userMoved() { return userMoved },
    get orbit() { return controls.enabled },
    set orbit(on: boolean) { controls.enabled = on },
    pose: () => ({
      position: [camera.position.x, camera.position.y, camera.position.z],
      target: [controls.target.x, controls.target.y, controls.target.z],
      fov: camera.fov,
    }),
    onMove: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    get tiltShift() { return tilt },
    recompose: () => {
      if (userMoved) return
      const g = solve(current)
      goal = g
      // A window that changes size is not a journey: the view is simply composed for the new size.
      if (!gliding) cut(g)
    },
    update: (dt) => {
      let moving = false
      if (gliding && goal) {
        elapsed += dt
        const k = easeInOut(Math.min(1, elapsed / seconds))
        const to = { ...goal.orbit }
        // Go round the short way.
        while (to.azimuth - from.azimuth > Math.PI) to.azimuth -= Math.PI * 2
        while (to.azimuth - from.azimuth < -Math.PI) to.azimuth += Math.PI * 2
        for (const key of ORBIT_KEYS) pose[key] = from[key] + (to[key] - from[key]) * k
        apply()
        moving = true
        if (elapsed >= seconds) {
          gliding = false
          controls.update()
          finish()
          emit('rest')
        }
      } else {
        if (controls.enabled) controls.update()
        // Keep the look-at point over the slab: slide camera and target together so the view does not swing.
        const c = controls.target
        const limitX = Math.max(panX, Math.abs((goal?.orbit.tx ?? midX) - midX) + 1)
        const limitZ = Math.max(panZ, Math.abs((goal?.orbit.tz ?? midZ) - midZ) + 1)
        const cx = MathUtils.clamp(c.x, midX - limitX, midX + limitX)
        const cy = MathUtils.clamp(c.y, 0, ORBIT_LIMITS.panY)
        const cz = MathUtils.clamp(c.z, midZ - limitZ, midZ + limitZ)
        if (cx !== c.x || cy !== c.y || cz !== c.z) {
          camera.position.x += cx - c.x
          camera.position.y += cy - c.y
          camera.position.z += cz - c.z
          c.set(cx, cy, cz)
        }
        if (coasting > 0) {
          coasting -= dt
          moving = true
          if (coasting <= 0) emit('rest')
        }
      }
      // Miniature blur belongs to wide framings only; it also lets go as the visitor zooms in.
      const wanted = (goal?.tiltShift ?? 0) * MathUtils.smoothstep(camera.position.distanceTo(controls.target), TILT_NEAR, TILT_FAR)
      const next = gliding || moving ? tilt + (wanted - tilt) * (1 - Math.exp(-dt / 0.12)) : wanted
      if (Math.abs(next - tilt) > 0.002) moving = true
      tilt = next
      return moving
    },
    dispose: () => {
      controls.removeEventListener('start', onStart)
      controls.removeEventListener('change', onChange)
      controls.dispose()
      listeners.clear()
    },
  }
  return rig
}
