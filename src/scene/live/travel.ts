/**
 * Whether the camera is at rest, being moved by the user, or travelling by
 * itself to another view. A pill that tracked its zone through a glide would
 * slide across the model and the cards, so pills fade out for a glide and
 * come back at rest. While the user drags or zooms they stay, each in the
 * seat it had, so nothing hops under the pointer.
 */
import { Matrix4, type Camera, type PerspectiveCamera } from 'three'

export type CameraMotion = 'rest' | 'user' | 'travel'

/** The camera counts as still again once it has not moved for this long. */
const STILL_MS = 170
/** Movement of the camera in one frame below this is a spring settling, not travel: metres, and matrix terms for a turn. */
const MOVE_EPS_M = 0.012
const TURN_EPS = 0.00035
const FOV_EPS = 0.02

const last = new Matrix4()
let lastFov = 0
let frame = -1
let movedAt = -Infinity
let byUser = false
let motion: CameraMotion = 'rest'

/** The user took hold of the camera (orbit, pan or zoom started). */
export function noteUserMove(): void {
  byUser = true
}

/** The view was changed by the interface (a stage picked, compare switched): what follows is a glide, whoever moved last. */
export function noteViewChange(): void {
  byUser = false
}

/** Call once a frame from any layer; further calls in the same frame return the same answer. */
export function cameraMotion(camera: Camera, renderFrame: number, nowMs: number): CameraMotion {
  if (renderFrame === frame) return motion
  frame = renderFrame
  const a = camera.matrixWorld.elements
  const b = last.elements
  let turned = 0
  for (let i = 0; i < 11; i++) if (i !== 3 && i !== 7) turned = Math.max(turned, Math.abs(a[i] - b[i]))
  const moved = Math.max(Math.abs(a[12] - b[12]), Math.abs(a[13] - b[13]), Math.abs(a[14] - b[14]))
  const fov = (camera as PerspectiveCamera).fov ?? 0
  if (moved > MOVE_EPS_M || turned > TURN_EPS || Math.abs(fov - lastFov) > FOV_EPS) movedAt = nowMs
  last.copy(camera.matrixWorld)
  lastFov = fov
  if (nowMs - movedAt > STILL_MS) {
    motion = 'rest'
    byUser = false
  } else {
    motion = byUser ? 'user' : 'travel'
  }
  return motion
}
