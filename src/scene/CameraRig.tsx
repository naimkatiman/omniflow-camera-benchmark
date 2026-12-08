import { useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three'
import { useApp } from '../state/store'
import { clearSpace, layoutVersion } from '../ui/lib/layout'
import { CAMERA_PRESETS, GLIDE_SECONDS, ORBIT_LIMITS, choosePreset, frame, type CameraPose, type PresetId } from './camera'
import { COMPARE_HALF_GAP } from './dims'

/** Read by the post effects each frame. Lives outside React so the glide never re-renders anything. */
export const rigState = { tiltShift: 0 }

/** Distance over which the miniature blur fades out as the user zooms in. */
const TILT_NEAR = 26
const TILT_FAR = 46

interface Spring { value: number; velocity: number }

/** Critically damped spring step: no overshoot, settles in roughly four smooth times. */
function settle(s: Spring, goal: number, smoothTime: number, dt: number): number {
  const omega = 2 / smoothTime
  const x = omega * dt
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const change = s.value - goal
  const temp = (s.velocity + omega * change) * dt
  s.velocity = (s.velocity - omega * temp) * decay
  s.value = goal + (change + temp) * decay
  return s.value
}

/** A view as an orbit about its look-at point: what the glide interpolates. */
interface Orbit { tx: number; ty: number; tz: number; radius: number; polar: number; azimuth: number; fov: number }
const ORBIT_KEYS = ['tx', 'ty', 'tz', 'radius', 'polar', 'azimuth', 'fov'] as const
const orbit = (): Orbit => ({ tx: 0, ty: 0, tz: 0, radius: 1, polar: 1, azimuth: 0, fov: 24 })

/** Slow out of the old view, slow into the new one, and at rest when the time is up: no creeping tail. */
const easeInOut = (k: number): number => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)
/** A goal that moves this early in a glide (the cards of the new view being measured) is taken over without a restart. */
const RETARGET_FREE_S = 0.12
/** Where the camera is heading: the solved view, and the same view as an orbit about its look-at point. */
interface Goal { pose: CameraPose; radius: number; polar: number; azimuth: number }

/**
 * The solved view of the current preset, for tools outside the page (the
 * offline renderer reads it to match the still). Position, look-at point and
 * vertical field of view describe it completely: no lens shift is used.
 */
interface PublishedCamera extends CameraPose { preset: PresetId; width: number; height: number }

const scratch = new Vector3()
const sph = new Spherical()

/**
 * Owns the camera. It composes each preset for the window and the panels that
 * are open (see camera.ts), glides between views on a timed ease, cuts when
 * a capture shot is set, and hands control to the pointer the moment the user
 * touches the scene.
 */
export function CameraRig(): ReactNode {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const shot = useApp((s) => s.shot)
  const compare = useApp((s) => s.compare)
  const stage = useApp((s) => s.stage)
  const presetId = choosePreset(shot, compare, stage)

  const pose = useRef<Orbit>(orbit())
  /** Where the glide in progress set out from, and how long it has run. */
  const from = useRef<Orbit>(orbit())
  const elapsed = useRef(0)
  const goal = useRef<Goal | null>(null)
  const gliding = useRef(false)
  const first = useRef(true)
  /** Once the user has moved the camera, a panel opening or closing no longer pulls it back. */
  const userMoved = useRef(false)
  const solvedFor = useRef({ layout: -1, width: 0, height: 0 })
  const tilt = useRef<Spring>({ value: CAMERA_PRESETS[presetId].tiltShift, velocity: 0 })

  const solve = (): Goal => {
    const framing = CAMERA_PRESETS[presetId]
    const width = Math.max(1, size.width)
    const height = Math.max(1, size.height)
    const solved = frame(framing, width, height, clearSpace({ width, height }))
    const s = new Spherical().setFromVector3(
      scratch.set(solved.position[0] - solved.target[0], solved.position[1] - solved.target[1], solved.position[2] - solved.target[2]),
    )
    solvedFor.current = { layout: layoutVersion(), width: size.width, height: size.height }
    const published: PublishedCamera = { ...solved, preset: presetId, width, height }
    ;(window as unknown as { __camera?: PublishedCamera }).__camera = published
    return { pose: solved, radius: s.radius, polar: s.phi, azimuth: s.theta }
  }

  const apply = (): void => {
    const p = pose.current
    sph.set(p.radius, p.polar, p.azimuth)
    camera.position.setFromSpherical(sph).add(scratch.set(p.tx, p.ty, p.tz))
    camera.lookAt(p.tx, p.ty, p.tz)
    if (Math.abs(camera.fov - p.fov) > 1e-4) {
      camera.fov = p.fov
      camera.updateProjectionMatrix()
    }
    controls.current?.target.set(p.tx, p.ty, p.tz)
  }

  const orbitOf = (g: Goal): Orbit => ({ tx: g.pose.target[0], ty: g.pose.target[1], tz: g.pose.target[2], radius: g.radius, polar: g.polar, azimuth: g.azimuth, fov: g.pose.fov })

  const cut = (g: Goal): void => {
    pose.current = orbitOf(g)
    tilt.current.value = g.pose.tiltShift
    tilt.current.velocity = 0
    gliding.current = false
    apply()
    controls.current?.update()
  }

  /** Start the glide from wherever the camera is now, which may be where the user left it. */
  const depart = (): void => {
    const target = controls.current?.target ?? scratch.set(0, 0, 0)
    const start: Orbit = { ...pose.current, tx: target.x, ty: target.y, tz: target.z, fov: camera.fov }
    sph.setFromVector3(scratch.copy(camera.position).sub(target))
    start.radius = sph.radius
    start.polar = sph.phi
    start.azimuth = sph.theta
    pose.current = start
    from.current = { ...start }
    elapsed.current = 0
    gliding.current = true
  }

  useLayoutEffect(() => {
    // Tighter depth range than the canvas default: better precision for the floor decals and the occlusion pass.
    camera.near = 1.5
    camera.far = 520
    camera.updateProjectionMatrix()
  }, [camera])

  useLayoutEffect(() => {
    const g = solve()
    goal.current = g
    userMoved.current = false
    const wasFirst = first.current
    first.current = false
    if (wasFirst || shot !== null) cut(g)
    else depart()
    // Runs when the chosen preset changes; the pose itself lives in refs.
  }, [presetId, shot])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const c = controls.current

    // A panel opened, closed or grew, or the window changed: the free rectangle moved, so the view is composed again.
    const seen = solvedFor.current
    if (seen.layout !== layoutVersion() || seen.width !== size.width || seen.height !== size.height) {
      const g = solve()
      goal.current = g
      if (shot !== null) cut(g)
      // A goal that moves once a glide is under way would make the camera jump: set out again from where it is now.
      else if (!userMoved.current && (!gliding.current || elapsed.current > RETARGET_FREE_S)) depart()
    }

    const g = goal.current
    if (gliding.current && g) {
      elapsed.current += dt
      const k = easeInOut(Math.min(1, elapsed.current / GLIDE_SECONDS))
      const to = orbitOf(g)
      // Go round the short way.
      while (to.azimuth - from.current.azimuth > Math.PI) to.azimuth -= Math.PI * 2
      while (to.azimuth - from.current.azimuth < -Math.PI) to.azimuth += Math.PI * 2
      for (const key of ORBIT_KEYS) pose.current[key] = from.current[key] + (to[key] - from.current[key]) * k
      apply()
      if (elapsed.current >= GLIDE_SECONDS) gliding.current = false
    } else if (c) {
      // Keep the look-at point over the table: slide camera and target together so the view does not swing.
      // A composed view may look past the store's edge, so the limit always includes the current goal.
      const limitX = Math.max(ORBIT_LIMITS.panX + (compare ? COMPARE_HALF_GAP : 0), Math.abs(g?.pose.target[0] ?? 0) + 1)
      const limitZ = Math.max(ORBIT_LIMITS.panZ, Math.abs(g?.pose.target[2] ?? 0) + 1)
      const cx = MathUtils.clamp(c.target.x, -limitX, limitX)
      const cy = MathUtils.clamp(c.target.y, 0, ORBIT_LIMITS.panY)
      const cz = MathUtils.clamp(c.target.z, -limitZ, limitZ)
      if (cx !== c.target.x || cy !== c.target.y || cz !== c.target.z) {
        camera.position.x += cx - c.target.x
        camera.position.y += cy - c.target.y
        camera.position.z += cz - c.target.z
        c.target.set(cx, cy, cz)
      }
    }

    // Miniature blur belongs to wide framings only; it also lets go as the user zooms in.
    const wanted = g?.pose.tiltShift ?? 0
    const distance = c ? camera.position.distanceTo(c.target) : TILT_FAR
    const wide = MathUtils.smoothstep(distance, TILT_NEAR, TILT_FAR)
    if (shot !== null) {
      tilt.current.value = wanted * wide
      tilt.current.velocity = 0
    } else {
      settle(tilt.current, wanted * wide, 0.3, dt)
    }
    rigState.tiltShift = tilt.current.value
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.085}
      rotateSpeed={0.55}
      zoomSpeed={0.85}
      panSpeed={0.8}
      screenSpacePanning={false}
      zoomToCursor
      minDistance={ORBIT_LIMITS.minDistance}
      maxDistance={ORBIT_LIMITS.maxDistance}
      minPolarAngle={ORBIT_LIMITS.minPolar}
      maxPolarAngle={ORBIT_LIMITS.maxPolar}
      onStart={() => {
        gliding.current = false
        userMoved.current = true
      }}
    />
  )
}
