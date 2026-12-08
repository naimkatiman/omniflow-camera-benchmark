/**
 * The crowd: anonymous figures from scene/figures, drawn as two crowds (seen,
 * and grey ghosts held at their last seen place for areas the store cannot
 * see right now), plus a red ring on the floor around anyone standing in the
 * walkway through-route and a grey one under each ghost. No labels, no ids,
 * no trails.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { createFigureCrowd, setFigureGaitStrength, type FigureCrowd, type FigureInstance } from '../figures'
import { Crowd, MAX_SHOPPERS } from './crowd'
import { publishDiag } from './diag'
import { FloorMarks, MARK_LAST_SEEN, MARK_STANDING } from './floorMarks'
import { C, LAYER, ambientTime, fillUncertain } from './shared'
import { gaitStrength, standingTime, tickStandingClock } from './stepClock'

export interface ShoppersProps { arm: Arm }

/**
 * A ring at the feet. People in a line stand 0.75 m apart: at this radius two neighbours' rings stay apart, so a
 * line across the walkway is still a row of people that can be counted, on top of the hatch that marks the spill.
 */
const BLOCK_RING_M = 0.28
/** The ring is there at full strength or not at all: it grows into place and is never drawn half faded. */
const BLOCK_RING_FROM = 0.3
/** The ring under someone held at their last seen place. */
const LAST_SEEN_RING_M = 0.42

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

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const { crowd, solid, ghost, marks } = rig
    fillUncertain(snap, uncertain)
    const app = useApp.getState()
    const rate = app.speed
    crowd.update(snap.shoppers, uncertain, dt, snap.timeS, rate, snap.checkout.layout, app.playing)
    tickStandingClock(state.gl.info.render.frame, dt, app.playing, snap.timeS)
    setFigureGaitStrength(gaitStrength(rate))

    const t = ambientTime()
    const standing = standingTime()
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
      figure.person = crowd.person[s]
      figure.walk = crowd.walk[s]
      figure.walkedM = crowd.walked[s]
      figure.speed = crowd.pace[s]
      figure.activity = crowd.activity[s]
      figure.fade = crowd.shown[s]
      figure.emphasis = blocking
      figure.bag = crowd.bag[s]
      ;(isGhost ? ghost : solid).write(s, figure)
      // An outline only: a filled disc under a group reads as a stain on the floor.
      if (blocking > BLOCK_RING_FROM && !isGhost) {
        marks.add(crowd.x[s], LAYER.disc, crowd.z[s], BLOCK_RING_M * (0.7 + 0.3 * blocking), C.blocked, 1, MARK_STANDING, 0)
      }
      if (isGhost) marks.add(crowd.x[s], LAYER.disc, crowd.z[s], LAST_SEEN_RING_M, C.uncertain, 1, MARK_LAST_SEEN, 0.1)
    }
    marks.end()
    solid.commit(standing)
    ghost.commit(standing)
  })

  return (
    <>
      <primitive object={rig.solid.object} />
      <primitive object={rig.ghost.object} />
      <primitive object={rig.marks.mesh} />
    </>
  )
}
