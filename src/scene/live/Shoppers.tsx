/**
 * The crowd: anonymous pawns drawn as two instanced batches (seen, and frozen
 * ghosts for areas the store cannot see right now) plus the discs under the
 * feet of anyone standing still. No labels, no ids, no trails.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3,
  type BufferGeometry, type Color,
} from 'three'
import { liveSnapshot, type Arm } from '../../state/store'
import { Crowd, MAX_SHOPPERS } from './crowd'
import { FloorMarks, MARK_STANDING } from './floorMarks'
import { createPawnGeometry } from './pawn'
import { LAYER, LIT, ambientTime, fillUncertain } from './shared'

export interface ShoppersProps { arm: Arm }

/** Height multiplier per look variant: about 1.55 m to 1.82 m. */
const HEIGHT = [0.95, 1.0, 1.04, 0.975, 1.07, 0.915, 1.02, 0.99]
/** How far each look variant sits from ink toward soft ink. */
const TONE_MIX = [0.0, 0.2, 0.42, 0.1, 0.62, 0.8, 0.3, 0.95]
const TONES: Color[] = TONE_MIX.map((t) => LIT.ink.clone().lerp(LIT.inkSoft, t))

const BOB_M = 0.028
const LEAN_RAD = 0.07
const STRIDE_RAD_PER_S = 6.6
/** A standing figure shifts its weight a little. Frozen with the ambient clock during captures. */
const IDLE_TURN_RAD = 0.09
const WAIT_DISC_M = 0.36
const BLOCK_DISC_M = 0.46

interface Rig {
  crowd: Crowd
  solid: InstancedMesh<BufferGeometry, MeshStandardMaterial>
  ghost: InstancedMesh<BufferGeometry, MeshStandardMaterial>
  marks: FloorMarks
  dispose: () => void
}

function createRig(): Rig {
  const geometry = createPawnGeometry()
  const solidMaterial = new MeshStandardMaterial({ roughness: 0.58, metalness: 0 })
  // Pale and see-through, and it casts no shadow: a figure the store remembers but cannot see.
  const ghostMaterial = new MeshStandardMaterial({
    color: LIT.uncertain.clone().lerp(LIT.white, 0.5), roughness: 1, metalness: 0, transparent: true, opacity: 0.5,
  })
  const solid = new InstancedMesh(geometry, solidMaterial, MAX_SHOPPERS)
  const ghost = new InstancedMesh(geometry, ghostMaterial, MAX_SHOPPERS)
  for (const mesh of [solid, ghost]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    // Instances move every frame, so the bounds computed at creation would cull them wrongly.
    mesh.frustumCulled = false
  }
  solid.castShadow = true
  solid.setColorAt(0, TONES[0])
  solid.instanceColor?.setUsage(DynamicDrawUsage)
  ghost.renderOrder = 6
  const marks = new FloorMarks(MAX_SHOPPERS, 4)
  return {
    crowd: new Crowd(),
    solid,
    ghost,
    marks,
    dispose: () => {
      geometry.dispose()
      solidMaterial.dispose()
      ghostMaterial.dispose()
      marks.dispose()
    },
  }
}

const position = new Vector3()
const rotation = new Quaternion()
const scale = new Vector3()
const euler = new Euler(0, 0, 0, 'YXZ')
const matrix = new Matrix4()
const uncertain = new Uint8Array(6)

export function Shoppers({ arm }: ShoppersProps): ReactNode {
  const rig = useMemo(createRig, [])
  useEffect(() => rig.dispose, [rig])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const { crowd, solid, ghost, marks } = rig
    fillUncertain(snap, uncertain)
    crowd.update(snap.shoppers, uncertain, dt)

    const t = ambientTime()
    const tones = solid.instanceColor?.array as Float32Array | undefined
    let nSolid = 0
    let nGhost = 0
    marks.begin(t)
    for (let s = 0; s < MAX_SHOPPERS; s++) {
      if (!crowd.alive[s]) continue
      const walk = crowd.walk[s]
      const phase = crowd.phase[s]
      const isGhost = crowd.ghost[s] === 1
      const size = HEIGHT[crowd.variant[s]] * crowd.scale[s]
      const stride = Math.abs(Math.sin(t * STRIDE_RAD_PER_S + phase))
      const idle = isGhost ? 0 : Math.sin(t * 0.55 + phase) * IDLE_TURN_RAD * (1 - walk)
      position.set(crowd.x[s], walk * BOB_M * stride, crowd.z[s])
      euler.set(walk * LEAN_RAD, crowd.heading[s] + idle, 0)
      rotation.setFromEuler(euler)
      scale.setScalar(size)
      matrix.compose(position, rotation, scale)
      if (isGhost) {
        matrix.toArray(ghost.instanceMatrix.array, nGhost++ * 16)
      } else {
        matrix.toArray(solid.instanceMatrix.array, nSolid * 16)
        if (tones) {
          const tone = TONES[crowd.variant[s]]
          tones[nSolid * 3] = tone.r; tones[nSolid * 3 + 1] = tone.g; tones[nSolid * 3 + 2] = tone.b
        }
        nSolid++
      }
      const mark = crowd.mark[s]
      if (mark > 0.02 && !isGhost) {
        const blocking = crowd.blocking[s]
        const radius = (WAIT_DISC_M + (BLOCK_DISC_M - WAIT_DISC_M) * blocking) * (0.7 + 0.3 * mark)
        marks.addRgb(
          crowd.x[s], LAYER.disc, crowd.z[s], radius,
          crowd.markR[s], crowd.markG[s], crowd.markB[s], mark, MARK_STANDING, 0.3 + 0.32 * blocking,
        )
      }
    }
    marks.end()
    solid.count = nSolid
    ghost.count = nGhost
    solid.instanceMatrix.needsUpdate = true
    ghost.instanceMatrix.needsUpdate = true
    if (solid.instanceColor) solid.instanceColor.needsUpdate = true
  })

  return (
    <>
      <primitive object={rig.solid} />
      <primitive object={rig.ghost} />
      <primitive object={rig.marks.mesh} />
    </>
  )
}
