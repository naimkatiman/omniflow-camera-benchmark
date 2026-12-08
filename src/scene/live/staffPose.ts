/**
 * Where each staff figure is drawn this frame. Staff.tsx eases the figures
 * between engine reports and writes the result here; the dispatch layer reads
 * it so the ring it draws sits under the feet and the route starts at them,
 * not at the engine's position a step ahead.
 */
import type { Arm } from '../../state/store'

export const MAX_STAFF = 8

export interface StaffPose {
  x: Float32Array
  z: Float32Array
  /** 1 while the figure is held at its last seen place because the store cannot see right now. */
  held: Uint8Array
  /** Goes up once for every frame Staff.tsx has written. A reader that sees it stand still draws nothing. */
  stamp: number
}

function createPose(): StaffPose {
  return { x: new Float32Array(MAX_STAFF), z: new Float32Array(MAX_STAFF), held: new Uint8Array(MAX_STAFF), stamp: 0 }
}

const poses: Record<Arm, StaffPose> = { main: createPose(), shadow: createPose() }

export function staffPose(arm: Arm): StaffPose {
  return poses[arm]
}
