/**
 * Camera presets. One per journey stage, one for the comparison, and one per
 * capture shot in cook/SHOTS.md. All are framed for 16:9 with the interface in
 * mind: journey rail on the left edge, incident card on the right, timeline at
 * the bottom centre, brand top left. The store keeps the centre.
 *
 * Coordinates are world metres with the main store at the origin (in the
 * comparison the two stores sit either side of the origin).
 */
import type { StageId } from '../sim/types'

export type Vec3 = [number, number, number]

export interface CameraPreset {
  position: Vec3
  target: Vec3
  /** Vertical field of view in degrees. The art direction asks for a long lens, 22 to 30. */
  fov: number
  /** Miniature blur at the top and bottom of the frame, 0 (none) to 1. Overview framings only. */
  tiltShift: number
}

export const SHOT_IDS = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08'] as const
export type ShotId = (typeof SHOT_IDS)[number]
export type PresetId = 'overview' | StageId | 'compare' | ShotId

/**
 * A preset described the way a photographer would: what to look at, from
 * which side (degrees east of due south), how high (degrees above the floor)
 * and how far back.
 */
function orbit(target: Vec3, azimuthDeg: number, elevationDeg: number, distance: number, fov: number, tiltShift: number): CameraPreset {
  const az = (azimuthDeg * Math.PI) / 180
  const el = (elevationDeg * Math.PI) / 180
  const round = (v: number): number => Math.round(v * 1000) / 1000
  return {
    position: [
      round(target[0] + distance * Math.sin(az) * Math.cos(el)),
      round(target[1] + distance * Math.sin(el)),
      round(target[2] + distance * Math.cos(az) * Math.cos(el)),
    ],
    target,
    fov,
    tiltShift,
  }
}

const overview = orbit([1.9, 0, 1.9], 23, 39, 66, 24, 1)
const enter = orbit([-8.8, 0.6, 6.3], 14, 28, 27, 26, 0)
const browse = orbit([-1.2, 0.3, -1.6], 21, 46, 45, 24, 0.35)
const fit = orbit([-7.4, 0.9, -7.7], 15, 27, 25, 26, 0)
const pay = orbit([10.2, 0.5, 3.9], -29, 34, 29, 26, 0)
const staff = orbit([5.4, 0.4, 3.4], 14, 39, 39, 25, 0.2)
const compare = orbit([-0.9, 0, 2.9], 0, 52, 100, 24, 0.6)

export const CAMERA_PRESETS: Record<PresetId, CameraPreset> = {
  overview,
  enter,
  browse,
  fit,
  pay,
  staff,
  compare,
  // S01: no incident card in this shot, so the store can sit nearer the middle and a touch larger.
  S01: orbit([0.9, 0, 1.5], 27, 37, 58.5, 24, 1),
  S02: pay,
  S03: browse,
  S04: fit,
  S05: staff,
  S06: compare,
  // S07: the link chip opens top right, so the store shifts left and down a little.
  S07: orbit([2.6, 0, 0.6], 27, 37, 62, 24, 1),
  S08: enter,
}

function isShotId(value: string): value is ShotId {
  return (SHOT_IDS as readonly string[]).includes(value)
}

/** Shot wins, then the comparison, then the selected stage, then the overview. */
export function choosePreset(shot: string | null, compare: boolean, stage: StageId | null): PresetId {
  if (shot) {
    const id = shot.slice(0, 3).toUpperCase()
    if (isShotId(id)) return id
    if (shot in CAMERA_PRESETS) return shot as PresetId
  }
  if (compare) return 'compare'
  return stage ?? 'overview'
}

/** What the user may do with the pointer. The limits keep the model in view and the camera above the table. */
export const ORBIT_LIMITS = {
  minDistance: 9,
  maxDistance: 130,
  /** Radians from straight down. */
  minPolar: 0.1,
  maxPolar: 1.36,
  /** The look-at point may wander this far from the store centre. */
  panX: 17,
  panZ: 12,
  panY: 3,
} as const

/** Seconds for the damped spring to settle. The art direction asks for about 1.2 s. */
export const GLIDE_SECONDS = 1.2
