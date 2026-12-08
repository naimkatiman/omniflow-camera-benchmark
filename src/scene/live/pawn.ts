/** The anonymous figure: a turned wooden pawn about 1.7 m tall. Rounded body, sphere head, no face, no limbs. */
import { BufferGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, Vector2 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const PAWN_HEIGHT = 1.7
const HEAD_RADIUS = 0.165
/** Shoulders are wider than the body is deep, so a turned figure reads as turned even without a face. */
const BODY_DEPTH = 0.78

/** Radius and height pairs of the body profile, floor to neck. */
const PROFILE: [number, number][] = [
  [0, 0], [0.18, 0], [0.212, 0.012], [0.232, 0.045], [0.236, 0.11], [0.228, 0.38], [0.214, 0.72], [0.204, 1.0],
  [0.198, 1.14], [0.186, 1.23], [0.158, 1.305], [0.118, 1.355], [0.078, 1.385], [0.045, 1.4], [0, 1.405],
]

export function createPawnGeometry(): BufferGeometry {
  const body = new LatheGeometry(PROFILE.map(([r, y]) => new Vector2(r, y)), 24)
  body.scale(1, 1, BODY_DEPTH)
  const head = new SphereGeometry(HEAD_RADIUS, 22, 16)
  head.translate(0, PAWN_HEIGHT - HEAD_RADIUS, 0)
  const merged = mergeGeometries([body, head])
  body.dispose()
  head.dispose()
  if (!merged) throw new Error('pawn geometry could not be merged')
  merged.computeBoundingSphere()
  return merged
}

/** The white collar band that marks staff. Sits on the shoulder slope of the pawn profile. */
export function createCollarGeometry(): BufferGeometry {
  const band = new CylinderGeometry(0.183, 0.204, 0.085, 24, 1, true)
  band.translate(0, 1.205, 0)
  band.scale(1, 1, BODY_DEPTH)
  return band
}
