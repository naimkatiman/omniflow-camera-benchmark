import { useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three'
import { useApp } from '../state/store'
import { freeRect, layoutVersion } from '../ui/lib/layout'
import { CAMERA_PRESETS, GLIDE_SECONDS, ORBIT_LIMITS, choosePreset, frame, subjectAspect, type CameraPose, type PresetId, type Rect } from './camera'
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

interface Pose { tx: Spring; ty: Spring; tz: Spring; radius: Spring; polar: Spring; azimuth: Spring; fov: Spring }
/** Where the camera is heading: the solved view, and the same view as an orbit about its look-at point. */
interface Goal { pose: CameraPose; radius: number; polar: number; azimuth: number }

/**
 * The solved view of the current preset, for tools outside the page (the
 * offline renderer reads it to match the still). Position, look-at point and
 * vertical field of view describe it completely: no lens shift is used.
 */
interface PublishedCamera extends CameraPose { preset: PresetId; width: number; height: number; free: Rect }

const spring = (): Spring => ({ value: 0, velocity: 0 })
const scratch = new Vector3()
const sph = new Spherical()

/**
 * Owns the camera. It composes each preset for the window and the panels that
 * are open (see camera.ts), glides between views on a damped spring, cuts when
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

  const pose = useRef<Pose>({ tx: spring(), ty: spring(), tz: spring(), radius: spring(), polar: spring(), azimuth: spring(), fov: spring() })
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
    const free = freeRect(subjectAspect(framing), { width, height })
    const solved = frame(framing, width, height, free)
    const s = new Spherical().setFromVector3(
      scratch.set(solved.position[0] - solved.target[0], solved.position[1] - solved.target[1], solved.position[2] - solved.target[2]),
    )
    solvedFor.current = { layout: layoutVersion(), width: size.width, height: size.height }
    const published: PublishedCamera = { ...solved, preset: presetId, width, height, free }
    ;(window as unknown as { __camera?: PublishedCamera }).__camera = published
    return { pose: solved, radius: s.radius, polar: s.phi, azimuth: s.theta }
  }

  const apply = (): void => {
    const p = pose.current
    sph.set(p.radius.value, p.polar.value, p.azimuth.value)
    camera.position.setFromSpherical(sph).add(scratch.set(p.tx.value, p.ty.value, p.tz.value))
    camera.lookAt(p.tx.value, p.ty.value, p.tz.value)
    if (Math.abs(camera.fov - p.fov.value) > 1e-4) {
      camera.fov = p.fov.value
      camera.updateProjectionMatrix()
    }
    controls.current?.target.set(p.tx.value, p.ty.value, p.tz.value)
  }

  const cut = (g: Goal): void => {
    const p = pose.current
    const set = (sp: Spring, v: number): void => {
      sp.value = v
      sp.velocity = 0
    }
    set(p.tx, g.pose.target[0])
    set(p.ty, g.pose.target[1])
    set(p.tz, g.pose.target[2])
    set(p.radius, g.radius)
    set(p.polar, g.polar)
    set(p.azimuth, g.azimuth)
    set(p.fov, g.pose.fov)
    tilt.current.value = g.pose.tiltShift
    tilt.current.velocity = 0
    gliding.current = false
    apply()
    controls.current?.update()
  }

  /** Start the glide from wherever the camera is now, which may be where the user left it. */
  const depart = (): void => {
    const p = pose.current
    const target = controls.current?.target ?? scratch.set(0, 0, 0)
    p.tx.value = target.x
    p.ty.value = target.y
    p.tz.value = target.z
    sph.setFromVector3(scratch.copy(camera.position).sub(target))
    p.radius.value = sph.radius
    p.polar.value = sph.phi
    p.azimuth.value = sph.theta
    p.fov.value = camera.fov
    for (const s of Object.values(p)) s.velocity = 0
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
      else if (!userMoved.current && !gliding.current) depart()
    }

    const g = goal.current
    if (gliding.current && g) {
      const p = pose.current
      const smooth = GLIDE_SECONDS / 3.6
      // Go round the short way.
      let azimuth = g.azimuth
      while (azimuth - p.azimuth.value > Math.PI) azimuth -= Math.PI * 2
      while (azimuth - p.azimuth.value < -Math.PI) azimuth += Math.PI * 2
      settle(p.tx, g.pose.target[0], smooth, dt)
      settle(p.ty, g.pose.target[1], smooth, dt)
      settle(p.tz, g.pose.target[2], smooth, dt)
      settle(p.radius, g.radius, smooth, dt)
      settle(p.polar, g.polar, smooth, dt)
      settle(p.azimuth, azimuth, smooth, dt)
      settle(p.fov, g.pose.fov, smooth, dt)
      apply()
      const rest =
        Math.abs(p.radius.value - g.radius) < 0.01 && Math.abs(p.polar.value - g.polar) < 0.0005 &&
        Math.abs(p.azimuth.value - azimuth) < 0.0005 && Math.abs(p.tx.value - g.pose.target[0]) < 0.005 &&
        Math.abs(p.tz.value - g.pose.target[2]) < 0.005 && Math.abs(p.radius.velocity) < 0.01
      if (rest) gliding.current = false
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
