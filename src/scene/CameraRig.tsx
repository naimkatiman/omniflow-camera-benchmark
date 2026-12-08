import { useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Spherical, Vector3, type PerspectiveCamera } from 'three'
import { useApp } from '../state/store'
import { CAMERA_PRESETS, GLIDE_SECONDS, ORBIT_LIMITS, choosePreset, type CameraPreset } from './camera'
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

const spring = (): Spring => ({ value: 0, velocity: 0 })
const scratch = new Vector3()
const sph = new Spherical()

/** Radius, polar and azimuth of a preset about its own target. */
function sphericalOf(p: CameraPreset): Spherical {
  return new Spherical().setFromVector3(scratch.set(p.position[0] - p.target[0], p.position[1] - p.target[1], p.position[2] - p.target[2]))
}

/**
 * Owns the camera: glides between presets on a damped spring, cuts when a
 * capture shot is set, and hands control to the pointer the moment the user
 * touches the scene.
 */
export function CameraRig(): ReactNode {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const shot = useApp((s) => s.shot)
  const compare = useApp((s) => s.compare)
  const stage = useApp((s) => s.stage)
  const presetId = choosePreset(shot, compare, stage)

  const pose = useRef<Pose>({ tx: spring(), ty: spring(), tz: spring(), radius: spring(), polar: spring(), azimuth: spring(), fov: spring() })
  const gliding = useRef(false)
  const first = useRef(true)
  const tilt = useRef<Spring>({ value: CAMERA_PRESETS[presetId].tiltShift, velocity: 0 })

  /** Narrow windows pull back so the framed width stays what the preset was designed for. */
  const fitFactor = (): number => Math.max(1, 16 / 9 / Math.max(0.4, camera.aspect))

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

  useLayoutEffect(() => {
    // Tighter depth range than the canvas default: better precision for the floor decals and the occlusion pass.
    camera.near = 1.5
    camera.far = 520
    camera.updateProjectionMatrix()
  }, [camera])

  useLayoutEffect(() => {
    const preset = CAMERA_PRESETS[presetId]
    const p = pose.current
    const cut = first.current || shot !== null
    first.current = false
    if (cut) {
      const s = sphericalOf(preset)
      const set = (sp: Spring, v: number): void => {
        sp.value = v
        sp.velocity = 0
      }
      set(p.tx, preset.target[0])
      set(p.ty, preset.target[1])
      set(p.tz, preset.target[2])
      set(p.radius, s.radius * fitFactor())
      set(p.polar, s.phi)
      set(p.azimuth, s.theta)
      set(p.fov, preset.fov)
      tilt.current.value = preset.tiltShift
      tilt.current.velocity = 0
      gliding.current = false
      apply()
      controls.current?.update()
      return
    }
    // Start the glide from wherever the user left the camera.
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
    // Runs when the chosen preset changes; the pose itself lives in refs.
  }, [presetId, shot])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const preset = CAMERA_PRESETS[presetId]
    const c = controls.current
    if (gliding.current) {
      const goal = sphericalOf(preset)
      const p = pose.current
      const smooth = GLIDE_SECONDS / 3.6
      // Go round the short way.
      let azimuth = goal.theta
      while (azimuth - p.azimuth.value > Math.PI) azimuth -= Math.PI * 2
      while (azimuth - p.azimuth.value < -Math.PI) azimuth += Math.PI * 2
      settle(p.tx, preset.target[0], smooth, dt)
      settle(p.ty, preset.target[1], smooth, dt)
      settle(p.tz, preset.target[2], smooth, dt)
      settle(p.radius, goal.radius * fitFactor(), smooth, dt)
      settle(p.polar, goal.phi, smooth, dt)
      settle(p.azimuth, azimuth, smooth, dt)
      settle(p.fov, preset.fov, smooth, dt)
      apply()
      const rest =
        Math.abs(p.radius.value - goal.radius * fitFactor()) < 0.01 && Math.abs(p.polar.value - goal.phi) < 0.0005 &&
        Math.abs(p.azimuth.value - azimuth) < 0.0005 && Math.abs(p.tx.value - preset.target[0]) < 0.005 &&
        Math.abs(p.tz.value - preset.target[2]) < 0.005 && Math.abs(p.radius.velocity) < 0.01
      if (rest) gliding.current = false
    } else if (c) {
      // Keep the look-at point over the table: slide camera and target together so the view does not swing.
      const limitX = ORBIT_LIMITS.panX + (compare ? COMPARE_HALF_GAP : 0)
      const cx = MathUtils.clamp(c.target.x, -limitX, limitX)
      const cy = MathUtils.clamp(c.target.y, 0, ORBIT_LIMITS.panY)
      const cz = MathUtils.clamp(c.target.z, -ORBIT_LIMITS.panZ, ORBIT_LIMITS.panZ)
      if (cx !== c.target.x || cy !== c.target.y || cz !== c.target.z) {
        camera.position.x += cx - c.target.x
        camera.position.y += cy - c.target.y
        camera.position.z += cz - c.target.z
        c.target.set(cx, cy, cz)
      }
    }

    // Miniature blur belongs to wide framings only; it also lets go as the user zooms in.
    const distance = c ? camera.position.distanceTo(c.target) : TILT_FAR
    const wide = MathUtils.smoothstep(distance, TILT_NEAR, TILT_FAR)
    if (shot !== null) {
      tilt.current.value = preset.tiltShift * wide
      tilt.current.velocity = 0
    } else {
      settle(tilt.current, preset.tiltShift * wide, 0.3, dt)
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
      }}
    />
  )
}
