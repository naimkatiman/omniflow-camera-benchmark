/**
 * The count-over-limit gauges: one pill beside each zone, joined to it by a
 * short line, and one for the whole store at the entrance gate. They are the
 * only marker a place carries, they all speak the same way (mark of the
 * place, count over limit, state), and the one whose alert is on the alert
 * card is drawn first and strongest. They are screen-space DOM so the
 * numerals stay sharp, and they are updated by writing to elements directly
 * from the frame loop.
 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import type { Group } from 'three'
import { ENTRANCE, STORE, ZONES } from '../../sim/layout'
import type { DataQuality, Snapshot, StageId, ZoneState } from '../../sim/types'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { stageIcon } from '../../ui/lib/copy'
import { phoneIncident, pickIncident } from '../../ui/lib/derive'
import { COUNTER_BAR_Y, CUBICLE } from '../dims'
import { obstaclesOf, updateObstacles } from './gaugeObstacles'
import { createGaugePlacer, type GaugePlacer, type GaugeSubject } from './gaugePlace'
import { CUT_STORE_S } from './held'
import { shownState, type StateSubject } from './shownState'
import { GaugeCard, createSink, type GaugeMark, type GaugeSink } from './gaugeParts'
import {
  createMemo, heldCount, writeArc, writeCapacity, writeCount, writeHide, writeLook, writeRank, writeTick, writeTravel,
  type GaugeMemo,
} from './gaugeWrite'
import { staffPose } from './staffPose'
import { cameraMotion, noteUserMove, noteViewChange, type CameraMotion } from './travel'

export interface ZoneGaugesProps { arm: Arm }

const NO_POINTER = { pointerEvents: 'none' } as const
/** Length of the line between a pill and the edge of its zone. */
const LEAD_PX = 22
const LEAD_COMPACT_PX = 12

interface Gauge { sink: GaugeSink; memo: GaugeMemo; place: GaugePlacer; priority: number; guarded: boolean }

interface Place extends GaugeSubject {
  mark: GaugeMark
  /** The stage this place belongs to: with another stage selected its pill steps back. */
  stage: StageId
  /** The stage whose alerts are about this place, and whose card shows this place's numbers in full when open. */
  owns: StageId | null
}

const ORDER: readonly StateSubject[] = ['A', 'B', 'C', 'D', 'store']

/**
 * What each gauge describes, how it is marked and where its pill would rather sit, as seen on screen (right,
 * upper right, above, upper left, left, lower left, below, lower right; 0 is the favourite). Every camera looks in
 * from the shopfront, so "right of zone A" is the centre aisle and "left of the checkout" is the open floor before
 * it. The two sale zones carry their letter, as the alert and the sign do; a place that is a stage of its own
 * carries that stage's icon from the rail.
 */
const PLACES: Record<StateSubject, Place> = {
  // Left of zone A is the wall above the entrance gate, which is where the store's own pill belongs.
  A: { rect: ZONES.A.rect, height: 0, sides: [0, 14, 30, 22, 26, 16, 22, 12], mark: { letter: 'A' }, stage: 'browse', owns: 'browse' },
  B: { rect: ZONES.B.rect, height: 0, sides: [0, 25, 40, 30, 12, 10, 8, 6], mark: { letter: 'B' }, stage: 'browse', owns: null },
  // The cubicles stand on this zone, so its outline is the block they make and the pill floats above their roofs.
  C: { rect: ZONES.C.rect, height: CUBICLE.height, sides: [14, 8, 0, 6, 12, 30, 40, 30], mark: { icon: stageIcon.fit }, stage: 'fit', owns: 'fit' },
  D: { rect: ZONES.D.rect, height: 0, sides: [40, 30, 10, 6, 0, 14, 40, 40], mark: { icon: stageIcon.pay }, stage: 'pay', owns: 'pay' },
  // The entrance gate under its counter bar. The pill sits over the gate, on the store's floor, not out in front of the plinth.
  store: {
    rect: { x0: ENTRANCE.x0, z0: STORE.z1 - 1.1, x1: ENTRANCE.x1, z1: STORE.z1 },
    height: COUNTER_BAR_Y,
    sides: [12, 6, 0, 6, 12, 34, 44, 34],
    mark: { icon: stageIcon.enter },
    stage: 'enter',
    owns: 'enter',
  },
}

const ORIGIN: [number, number, number] = [0, 0, 0]

/** One place's numbers, read from the snapshot into a reused object. */
const reading = { count: 0, capacity: 0, forecast: 0, state: 'clear' as ZoneState, quality: 'good' as DataQuality }
function read(snap: Snapshot, id: StateSubject): void {
  if (id === 'store') {
    reading.count = snap.store.inside
    reading.capacity = snap.store.capacity
    reading.forecast = snap.store.forecast5
    reading.state = snap.store.state
    reading.quality = snap.store.quality
    return
  }
  const zone = snap.zones[id]
  reading.count = zone.count
  reading.capacity = zone.capacity
  reading.forecast = zone.forecast.h5
  reading.state = zone.state
  reading.quality = zone.quality
}

interface ControlsLike { addEventListener: (type: 'start', fn: () => void) => void; removeEventListener: (type: 'start', fn: () => void) => void }

export function ZoneGauges({ arm }: ZoneGaugesProps): ReactNode {
  const compact = useApp((s) => s.compare)
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null
  const root = useRef<Group>(null)
  const view = useMemo(() => ({
    motion: 'rest' as CameraMotion, timeS: 0, fresh: true,
    uiSnap: null as Snapshot | null, uiStage: null as StageId | null, alertStage: null as StageId | null, focus: null as StageId | null,
  }), [])
  const gauges = useMemo(() => {
    const lead = (): number => (useApp.getState().compare ? LEAD_COMPACT_PX : LEAD_PX)
    const gauge = (id: StateSubject): Gauge => {
      const sink = createSink()
      const g: Gauge = { sink, memo: createMemo(), priority: 1, guarded: false, place: null as unknown as GaugePlacer }
      g.place = createGaugePlacer(sink, PLACES[id], {
        leadPx: lead, obstacles: () => obstaclesOf(arm), priority: () => g.priority, motion: () => view.motion, guarded: () => g.guarded,
        neighbour: () => (useApp.getState().compare ? obstaclesOf(arm === 'main' ? 'shadow' : 'main') : null),
      })
      return g
    }
    return { A: gauge('A'), B: gauge('B'), C: gauge('C'), D: gauge('D'), store: gauge('store') }
  }, [arm, view])
  useEffect(() => () => {
    for (const g of Object.values(gauges)) g.place.release()
  }, [gauges])
  useEffect(() => {
    if (!controls) return undefined
    controls.addEventListener('start', noteUserMove)
    return () => controls.removeEventListener('start', noteUserMove)
  }, [controls])
  useEffect(() => useApp.subscribe((s, prev) => {
    if (s.stage === prev.stage && s.compare === prev.compare && s.panel === prev.panel && s.shot === prev.shot) return
    noteViewChange()
    view.fresh = true
  }), [view])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const now = performance.now()
    const nowS = now / 1000
    const snap = liveSnapshot(arm)
    const app = useApp.getState()
    const stage = app.stage
    // A capture shot cuts the camera into place: nothing travels, so nothing hides.
    view.motion = app.shot !== null ? 'rest' : cameraMotion(state.camera, state.gl.info.render.frame, now)
    if (root.current) updateObstacles(arm, state.camera, state.size, root.current.matrixWorld, snap, staffPose(arm))

    // Which place the alert card is about, and which place the selected stage is about. Read from the interface's
    // own copy of the snapshot, so the pill that ranks first is the one the card names.
    if (app.snap !== view.uiSnap || stage !== view.uiStage) {
      view.uiSnap = app.snap
      view.uiStage = stage
      view.alertStage = arm === 'main' ? pickIncident(app.snap, stage).incident?.stage ?? null : null
      view.focus = stage === 'staff' ? phoneIncident(app.snap)?.stage ?? null : stage
    }
    // After a cut in the store clock the numbers held from the moment before mean nothing: take the new ones at once.
    const cut = Math.abs(snap.timeS - view.timeS) > CUT_STORE_S
    view.timeS = snap.timeS
    const fresh = view.fresh || cut
    view.fresh = false

    for (const id of ORDER) {
      const g = gauges[id]
      const { sink, memo } = g
      if (!sink.root) continue
      const place = PLACES[id]
      if (cut) memo.held.primed = false
      if (fresh) g.place.reset()
      read(snap, id)
      const blind = writeLook(sink, memo, shownState(arm, id, reading.state, snap.timeS), reading.quality)
      const count = heldCount(memo, reading.count, nowS)
      writeCount(sink, memo, count, blind, dt)
      writeCapacity(sink, memo, reading.capacity)
      writeArc(sink, memo, count, reading.capacity, blind)
      writeTick(sink, memo, count, reading.forecast, reading.capacity, blind)
      // A gauge leaves the model while the card that shows the same numbers in full is open.
      writeHide(sink, memo, place.owns !== null && place.owns === stage)
      const alert = place.owns !== null && place.owns === view.alertStage
      const dim = view.focus !== null && place.stage !== view.focus
      writeRank(sink, memo, alert, dim)
      writeTravel(sink, memo, view.motion === 'travel')
      g.priority = alert ? 0 : dim ? 2 : 1
      g.guarded = view.focus !== null && place.stage === view.focus
      memo.primed = true
    }
  })

  return (
    <group ref={root}>
      {ORDER.map((id) => (
        <Html key={id} position={ORIGIN} zIndexRange={[0, 0]} calculatePosition={gauges[id].place.place} style={NO_POINTER}>
          <GaugeCard sink={gauges[id].sink} compact={compact} mark={PLACES[id].mark} />
        </Html>
      ))}
    </group>
  )
}
