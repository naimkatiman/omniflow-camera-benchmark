/**
 * The crowd: anonymous figures from scene/figures, drawn as two crowds (seen,
 * and frozen ghosts for areas the store cannot see right now), plus a red ring
 * on the floor around anyone standing in the walkway through-route. No labels,
 * no ids, no trails.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { createFigureCrowd, type FigureCrowd, type FigureInstance } from '../figures'
import { Crowd, MAX_SHOPPERS } from './crowd'
import { publishDiag } from './diag'
import { FloorMarks, MARK_STANDING } from './floorMarks'
import { C, LAYER, ambientTime, fillUncertain } from './shared'
import { gaitStrength } from './stepClock'

export interface ShoppersProps { arm: Arm }

/** Wide enough to clear the feet, so the ring reads as drawn around the person and not under them. */
const BLOCK_RING_M = 0.44

interface Rig {
  crowd: Crowd
  solid: FigureCrowd
  ghost: FigureCrowd
  marks: FloorMarks
  dispose: () => void
}

function createRig(): Rig {
  const solid = createFigureCrowd(MAX_SHOPPERS)
  const ghost = createFigureCrowd(MAX_SHOPPERS, { look: 'ghost', renderOrder: 6 })
  const marks = new FloorMarks(MAX_SHOPPERS, 4)
  return {
    crowd: new Crowd(),
    solid,
    ghost,
    marks,
    dispose: () => {
      solid.dispose()
      ghost.dispose()
      marks.dispose()
    },
  }
}

// One reused object: the frame loop allocates nothing.
const figure: FigureInstance = { x: 0, z: 0, heading: 0, variant: 0, walk: 0 }
const uncertain = new Uint8Array(6)

export function Shoppers({ arm }: ShoppersProps): ReactNode {
  const rig = useMemo(createRig, [])
  useEffect(() => rig.dispose, [rig])
  useEffect(() => {
    if (arm === 'main') publishDiag('__crowd', rig.crowd)
  }, [arm, rig])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const { crowd, solid, ghost, marks } = rig
    fillUncertain(snap, uncertain)
    const rate = useApp.getState().speed
    crowd.update(snap.shoppers, uncertain, dt, snap.timeS, rate)
    const strength = gaitStrength(rate)

    const t = ambientTime()
    solid.begin()
    ghost.begin()
    marks.begin(t)
    for (let s = 0; s < MAX_SHOPPERS; s++) {
      if (!crowd.alive[s]) continue
      const isGhost = crowd.ghost[s] === 1
      const blocking = crowd.blocking[s]
      figure.x = crowd.x[s]
      figure.z = crowd.z[s]
      figure.heading = crowd.heading[s]
      figure.variant = crowd.variant[s]
      figure.walk = crowd.walk[s] * strength
      figure.walkedM = crowd.walked[s]
      figure.scale = crowd.scale[s]
      figure.emphasis = blocking
      figure.bag = crowd.bag[s]
      ;(isGhost ? ghost : solid).write(s, figure)
      // An outline only: a filled disc under a group reads as a stain on the floor.
      if (blocking > 0.02 && !isGhost) {
        marks.add(crowd.x[s], LAYER.disc, crowd.z[s], BLOCK_RING_M * (0.7 + 0.3 * blocking), C.blocked, blocking, MARK_STANDING, 0)
      }
    }
    marks.end()
    solid.commit(t)
    ghost.commit(t)
  })

  return (
    <>
      <primitive object={rig.solid.object} />
      <primitive object={rig.ghost.object} />
      <primitive object={rig.marks.mesh} />
    </>
  )
}
