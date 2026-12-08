/**
 * The shared staff pool: staff figures from scene/figures in system blue.
 * While the store cannot see (stale or lost data) they are held at their last
 * seen place and drawn as ghosts, the same as shoppers. Each frame the drawn
 * positions go to staffPose.ts, where the dispatch layer (Dispatch.tsx) picks
 * them up for the route, the ring and the role tag.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { createFigureCrowd, setFigureGaitStrength, type FigureCrowd, type FigureInstance } from '../figures'
import { damp, dampAngle, isUncertain } from './shared'
import { MAX_STAFF, staffPose } from './staffPose'
import { StepClock, gaitShare, gaitStrength, headingLambda, smoothLambda, standingTime, tickStandingClock } from './stepClock'

export interface StaffProps { arm: Arm }

/** The pace a member of staff on the way to a task is drawn at when nothing drawn says otherwise, m/s. */
const ON_THE_WAY_MPS = 1.2
/** Further than this from the held place when sight returns, a figure reappears where it is instead of sliding there. */
const REAPPEAR_BEYOND_M = 1

interface Rig {
  figures: FigureCrowd
  /** Staff held at their last seen place while the store cannot see. */
  ghosts: FigureCrowd
  clock: StepClock
  x: Float32Array
  z: Float32Array
  /** Where each person was drawn when the engine last reported, and where along the way they are now. */
  fx: Float32Array
  fz: Float32Array
  ix: Float32Array
  iz: Float32Array
  heading: Float32Array
  walk: Float32Array
  walked: Float32Array
  /** Drawn pace in metres per simulated second, eased: sets the length of the step. */
  pace: Float32Array
  /** 0 to 1, eased: serving a customer at a till. */
  activity: Float32Array
  known: Uint8Array
  held: Uint8Array
  dispose: () => void
}

function createRig(): Rig {
  const figures = createFigureCrowd(MAX_STAFF)
  const ghosts = createFigureCrowd(MAX_STAFF, { look: 'ghost', renderOrder: 6 })
  return {
    figures,
    ghosts,
    clock: new StepClock(),
    x: new Float32Array(MAX_STAFF),
    z: new Float32Array(MAX_STAFF),
    fx: new Float32Array(MAX_STAFF),
    fz: new Float32Array(MAX_STAFF),
    ix: new Float32Array(MAX_STAFF),
    iz: new Float32Array(MAX_STAFF),
    heading: new Float32Array(MAX_STAFF),
    walk: new Float32Array(MAX_STAFF),
    walked: new Float32Array(MAX_STAFF),
    pace: new Float32Array(MAX_STAFF),
    activity: new Float32Array(MAX_STAFF),
    known: new Uint8Array(MAX_STAFF),
    held: new Uint8Array(MAX_STAFF),
    dispose: () => {
      figures.dispose()
      ghosts.dispose()
    },
  }
}

// One reused object: the frame loop allocates nothing.
const figure: FigureInstance = { x: 0, z: 0, heading: 0, variant: 0, walk: 0, staff: true }

export function Staff({ arm }: StaffProps): ReactNode {
  const rig = useMemo(createRig, [])
  useEffect(() => rig.dispose, [rig])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const staff = snap.staff
    const app = useApp.getState()
    const rate = app.speed
    tickStandingClock(state.gl.info.render.frame, dt, app.playing, snap.timeS)
    const t = standingTime()
    const clock = rig.clock
    clock.tick(snap.timeS, dt, rate)
    const smooth = 1 - Math.exp(-smoothLambda(rate) * dt)
    const turn = headingLambda(rate)
    const share = gaitShare(rate)
    setFigureGaitStrength(gaitStrength(rate))
    const simFrameS = dt * Math.max(rate, 1)
    const n = Math.min(staff.length, MAX_STAFF)
    const pose = staffPose(arm)
    const unseen = isUncertain(snap.store.quality)
    rig.figures.begin()
    rig.ghosts.begin()
    for (let i = 0; i < n; i++) {
      const s = staff[i]
      if (unseen && rig.known[i]) {
        // Held where they were last drawn, standing still.
        rig.held[i] = 1
        rig.walk[i] = 0
        rig.pace[i] = 0
        figure.x = rig.x[i]
        figure.z = rig.z[i]
        figure.heading = rig.heading[i]
        figure.walk = 0
        figure.walkedM = rig.walked[i]
        figure.activity = 0
        figure.variant = i
        rig.ghosts.write(i, figure)
        pose.x[i] = rig.x[i]
        pose.z[i] = rig.z[i]
        pose.held[i] = 1
        continue
      }
      const dx = s.x - rig.ix[i]
      const dz = s.z - rig.iz[i]
      if (rig.held[i] === 1) {
        // Seen again: far from the held place they reappear where they are, otherwise they walk on from it.
        rig.held[i] = 0
        if (dx * dx + dz * dz > REAPPEAR_BEYOND_M * REAPPEAR_BEYOND_M) rig.known[i] = 0
      }
      if (!rig.known[i] || (clock.stepped && (clock.cut || dx * dx + dz * dz > clock.cutDistanceM * clock.cutDistanceM))) {
        rig.known[i] = 1
        rig.x[i] = s.x; rig.z[i] = s.z; rig.heading[i] = s.heading
        rig.ix[i] = s.x; rig.iz[i] = s.z; rig.fx[i] = s.x; rig.fz[i] = s.z
        // Nothing drawn before to go by: on the way to a task they are walking, otherwise standing.
        const onTheWay = s.taskState === 'moving' && s.route.length > 0
        rig.walk[i] = onTheWay ? 1 : 0
        rig.pace[i] = onTheWay ? ON_THE_WAY_MPS : 0
      } else if (clock.stepped) {
        rig.fx[i] = rig.ix[i]
        rig.fz[i] = rig.iz[i]
      }
      rig.ix[i] = rig.fx[i] + (s.x - rig.fx[i]) * clock.progress
      rig.iz[i] = rig.fz[i] + (s.z - rig.fz[i]) * clock.progress
      const mx = (rig.ix[i] - rig.x[i]) * smooth
      const mz = (rig.iz[i] - rig.z[i]) * smooth
      rig.x[i] += mx
      rig.z[i] += mz
      const stepM = Math.hypot(mx, mz)
      rig.walked[i] += stepM * share
      rig.heading[i] = dampAngle(rig.heading[i], s.heading, turn, dt)
      // Walking if the drawn figure is covering ground at more than a shuffle. Paused, nothing drawn moves:
      // a paused store is a frozen moment, and whoever was walking stays in mid stride.
      if (app.playing) {
        const moving = stepM > 0.12 * dt * rate
        rig.walk[i] = damp(rig.walk[i], moving ? 1 : 0, 8, dt)
        rig.pace[i] = damp(rig.pace[i], stepM / simFrameS, 7, dt)
      }
      figure.x = rig.x[i]
      figure.z = rig.z[i]
      figure.heading = rig.heading[i]
      figure.walk = rig.walk[i]
      figure.walkedM = rig.walked[i]
      figure.speed = rig.pace[i]
      // A cashier with a customer at the till looks down and reaches across the counter now and then: the sale
      // is the one thing at the checkout that is always happening, and it is drawn.
      let serving = false
      if (s.taskState === 'working') for (const k of snap.checkout.counters) if (k.busy && k.staffId === s.id) serving = true
      rig.activity[i] = damp(rig.activity[i], serving ? 1 - rig.walk[i] : 0, 3, dt)
      figure.activity = rig.activity[i]
      // Alternates the two staff bodies (apron, vest).
      figure.variant = i
      rig.figures.write(i, figure)
      pose.x[i] = rig.x[i]
      pose.z[i] = rig.z[i]
      pose.held[i] = 0
    }
    pose.stamp++
    rig.figures.commit(t)
    rig.ghosts.commit(t)
  })

  return (
    <>
      <primitive object={rig.figures.object} />
      <primitive object={rig.ghosts.object} />
    </>
  )
}
