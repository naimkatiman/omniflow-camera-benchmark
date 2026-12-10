// Named camera poses and the glide between them. Ported from the product's CameraRig.tsx: a glide interpolates the
// view as an orbit about its look-at point (target, radius, polar, azimuth, field of view), eased in and out, so the
// camera swings round the model instead of cutting through it.
import { Spherical, Vector3, type PerspectiveCamera } from 'three'
import type { PoseName } from '../contracts'

export interface Pose {
  position: [number, number, number]
  target: [number, number, number]
  fov: number
  /** Strength of the miniature blur (the product's tilt-shift), 0 to 1. */
  tilt: number
}

export type Poses = Record<PoseName, Pose>

export const POSE_NAMES: readonly PoseName[] = ['overview', 'journey', 'enter', 'browse', 'fit', 'pay', 'staff', 'loop', 'backdrop']

/** The product's S01 framing. The Blender title clip ends on it, so it is fixed here as well as in poses.json. */
export const OVERVIEW: Pose = { position: [19.998, 30.048, 47.145], target: [0.439, 0, 3.215], fov: 24, tilt: 1 }

export const GLIDE_SECONDS = 1.2
const NEAR_SHARE = 0.3
const FAR_REACH = 320

interface Orbit { tx: number; ty: number; tz: number; radius: number; polar: number; azimuth: number; fov: number; tilt: number }

const easeInOut = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)
const sph = new Spherical()
const offset = new Vector3()

function orbitOf(p: Pose): Orbit {
  offset.set(p.position[0] - p.target[0], p.position[1] - p.target[1], p.position[2] - p.target[2])
  sph.setFromVector3(offset)
  return { tx: p.target[0], ty: p.target[1], tz: p.target[2], radius: sph.radius, polar: sph.phi, azimuth: sph.theta, fov: p.fov, tilt: p.tilt }
}

/** Reads and checks poses.json. Any pose that is missing or malformed falls back to the overview. */
export function parsePoses(raw: unknown): Poses {
  const source = (raw && typeof raw === 'object' && 'poses' in raw ? (raw as { poses: unknown }).poses : raw) as Record<string, unknown> | null
  const out = {} as Poses
  for (const name of POSE_NAMES) {
    const p = source?.[name] as Partial<Pose> | undefined
    const ok = p && Array.isArray(p.position) && p.position.length === 3 && Array.isArray(p.target) && p.target.length === 3 && typeof p.fov === 'number'
    out[name] = ok
      ? { position: [...(p.position as number[])] as Pose['position'], target: [...(p.target as number[])] as Pose['target'], fov: p.fov as number, tilt: typeof p.tilt === 'number' ? p.tilt : 0 }
      : { ...OVERVIEW }
  }
  // The title clip hands over to this exact framing.
  out.overview = { ...OVERVIEW, tilt: out.overview.tilt }
  return out
}

export class CameraRig {
  private current: Orbit
  private from: Orbit
  private to: Orbit
  private elapsed = GLIDE_SECONDS
  /** Miniature blur strength of the current view. */
  tilt = 0

  constructor(private readonly camera: PerspectiveCamera, start: Pose) {
    this.current = orbitOf(start)
    this.from = { ...this.current }
    this.to = { ...this.current }
    this.write()
  }

  get gliding(): boolean {
    return this.elapsed < GLIDE_SECONDS
  }

  /** Seconds left of the glide under way. */
  get remaining(): number {
    return Math.max(0, GLIDE_SECONDS - this.elapsed)
  }

  /** Heads for a pose: a glide from wherever the camera is now, or a cut when immediate. */
  go(pose: Pose, immediate: boolean): void {
    const target = orbitOf(pose)
    const same = (Object.keys(target) as (keyof Orbit)[]).every((k) => Math.abs(target[k] - this.to[k]) < 1e-6)
    if (immediate) {
      this.current = target
      this.from = { ...target }
      this.to = { ...target }
      this.elapsed = GLIDE_SECONDS
      this.write()
      return
    }
    if (same) return
    this.from = { ...this.current }
    this.to = target
    // Take the short way round.
    while (this.to.azimuth - this.from.azimuth > Math.PI) this.to.azimuth -= Math.PI * 2
    while (this.to.azimuth - this.from.azimuth < -Math.PI) this.to.azimuth += Math.PI * 2
    this.elapsed = 0
  }

  /** Advances the glide. Returns true when the view changed. */
  update(dt: number): boolean {
    if (this.elapsed >= GLIDE_SECONDS) return false
    this.elapsed = Math.min(GLIDE_SECONDS, this.elapsed + dt)
    const k = easeInOut(this.elapsed / GLIDE_SECONDS)
    const c = this.current
    const a = this.from
    const b = this.to
    c.tx = a.tx + (b.tx - a.tx) * k
    c.ty = a.ty + (b.ty - a.ty) * k
    c.tz = a.tz + (b.tz - a.tz) * k
    // Radius in log space, so a long pull-back does not rush at its start.
    c.radius = Math.exp(Math.log(a.radius) + (Math.log(b.radius) - Math.log(a.radius)) * k)
    c.polar = a.polar + (b.polar - a.polar) * k
    c.azimuth = a.azimuth + (b.azimuth - a.azimuth) * k
    c.fov = a.fov + (b.fov - a.fov) * k
    c.tilt = a.tilt + (b.tilt - a.tilt) * k
    this.write()
    return true
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()
  }

  private write(): void {
    const c = this.current
    sph.set(c.radius, c.polar, c.azimuth)
    this.camera.position.setFromSpherical(sph).add(offset.set(c.tx, c.ty, c.tz))
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(c.tx, c.ty, c.tz)
    // The near plane moves out with the camera. With it fixed at 0.3 m the depth buffer has only millimetres to
    // spare 150 m away (the loop pose), and the store's coplanar floor layers fight in grey stripes. Nothing of the
    // model comes nearer than about half the orbit radius in any pose; the table reaches 260 m out.
    const near = Math.max(0.3, c.radius * NEAR_SHARE)
    const far = c.radius + FAR_REACH
    if (this.camera.fov !== c.fov || this.camera.near !== near || this.camera.far !== far) {
      this.camera.fov = c.fov
      this.camera.near = near
      this.camera.far = far
      this.camera.updateProjectionMatrix()
    }
    this.camera.updateMatrixWorld()
    this.tilt = c.tilt
  }
}
