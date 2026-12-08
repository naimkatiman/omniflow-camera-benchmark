/**
 * The count-over-limit gauges: one pill beside each zone, joined to it by a
 * short line, and one for the whole store at the entrance gate. They are the
 * only marker a place carries and they all speak the same way (mark of the
 * place, count over limit, state). The one whose alert is on the alert card
 * is on the page in every view, in the full form with its state word; every
 * other pill takes the one small form and keeps its state colour, whatever
 * stage is selected. They are screen-space DOM so the numerals stay sharp,
 * and they are updated by writing to elements directly from the frame loop.
 *
 * Also here, because this layer owns the projected obstacles: the check that
 * no marker lies on a person, a staff tag, a route, a sign or another marker
 * (overlayAudit.ts). It runs on pages opened by the capture harness and
 * fails a frozen still that breaks it.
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
import { pushPageError } from '../../harness/globals'
import { COUNTER_BAR_Y, CUBICLE } from '../dims'
import { obstaclesOf, updateObstacles } from './gaugeObstacles'
import { createGaugePlacer, markerBoxes, type GaugePlacer, type GaugeSubject } from './gaugePlace'
import { CUT_STORE_S } from './held'
import { auditMarkers, type AuditHit, type MarkerBox } from './overlayAudit'
import { shownState, type StateSubject } from './shownState'
import { GaugeCard, createSink, type GaugeMark, type GaugeSink } from './gaugeParts'
import {
  createMemo, heldCount, writeAge, writeArc, writeCapacity, writeCount, writeHide, writeLook, writeRank, writeTick, writeTravel,
  type GaugeMemo,
} from './gaugeWrite'
import { staffPose } from './staffPose'
import { cameraMotion, noteUserMove, noteViewChange, type CameraMotion } from './travel'

export interface ZoneGaugesProps { arm: Arm }

const NO_POINTER = { pointerEvents: 'none' } as const
/** Length of the line between a pill and the edge of its zone. */
const LEAD_PX = 22
const LEAD_COMPACT_PX = 12

interface Gauge { sink: GaugeSink; memo: GaugeMemo; place: GaugePlacer; priority: number; guarded: boolean; alert: boolean; compact: boolean }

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

/** One place's numbers, read from the snapshot into a reused object. The count is the last one delivered, ageS seconds ago. */
const reading = { count: 0, capacity: 0, forecast: 0, state: 'clear' as ZoneState, quality: 'good' as DataQuality, ageS: 0 }
function read(snap: Snapshot, id: StateSubject): void {
  if (id === 'store') {
    reading.count = snap.store.inside
    reading.capacity = snap.store.capacity
    reading.forecast = snap.store.forecast5
    reading.state = snap.store.state
    reading.quality = snap.store.quality
    reading.ageS = snap.store.ageS
    return
  }
  const zone = snap.zones[id]
  reading.count = zone.count
  reading.capacity = zone.capacity
  reading.forecast = zone.forecast.h5
  reading.state = zone.state
  reading.quality = zone.quality
  reading.ageS = zone.ageS
}

/** What the overlay check has seen on this page. Read by the capture probes. */
export interface OverlayReport {
  /** Frames checked. */
  frames: number
  /** Frames in which at least one marker lay on something. */
  bad: number
  /** Frames per finding ("Pay on person"), and the longest unbroken run of each. */
  hits: Record<string, number>
  longest: Record<string, number>
  /** The findings of the last frame checked. */
  now: string[]
}

declare global {
  interface Window { __overlay?: OverlayReport }
}

/** Only pages the capture harness opened are checked: a visitor's page does no work for it. */
const AUDITED = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('shot')
/** A finding that stands for this many frames of a frozen shot fails the still. */
const FROZEN_FRAMES = 20
const MARKER_NAME: Record<StateSubject, string> = { A: 'zone A', B: 'zone B', C: 'fitting', D: 'checkout', store: 'store' }
const auditBoxes: MarkerBox[] = []
const auditHits: AuditHit[] = []

interface AuditRun { runs: Map<string, number>; timeS: number; reported: Set<string> }

/** Checks the markers of one store model as they were drawn last frame, against what was projected for that frame. */
function audit(arm: Arm, run: AuditRun, now: number, timeS: number, frozen: boolean, shot: string | null): void {
  const report = window.__overlay ?? (window.__overlay = { frames: 0, bad: 0, hits: {}, longest: {}, now: [] })
  const o = obstaclesOf(arm)
  auditBoxes.length = 0
  markerBoxes(o, now, auditBoxes)
  const lengthTag = o.lengthTag ?? -1
  if (lengthTag >= 0 && lengthTag < o.tagN) {
    const at = lengthTag * 4
    auditBoxes.push({ name: 'route length', left: o.tags[at], top: o.tags[at + 1], right: o.tags[at + 2], bottom: o.tags[at + 3], tag: lengthTag })
  }
  auditHits.length = 0
  auditMarkers(auditBoxes, o, auditHits)
  if (arm === 'main') {
    report.frames++
    report.now.length = 0
  }
  if (auditHits.length > 0) report.bad++
  const still = frozen && timeS === run.timeS
  run.timeS = timeS
  const seen = new Set<string>()
  for (const hit of auditHits) {
    const key = `${arm === 'shadow' ? 'baseline ' : ''}${hit.marker} on ${hit.on}`
    seen.add(key)
    report.now.push(key)
    report.hits[key] = (report.hits[key] ?? 0) + 1
    const length = (run.runs.get(key) ?? 0) + 1
    run.runs.set(key, length)
    if (length > (report.longest[key] ?? 0)) report.longest[key] = length
    if (still && length >= FROZEN_FRAMES && !run.reported.has(key)) {
      run.reported.add(key)
      pushPageError(`overlay: marker ${key}${shot === null ? '' : ` in ${shot}`}`)
    }
  }
  for (const key of run.runs.keys()) {
    if (!seen.has(key)) run.runs.delete(key)
  }
}

interface ControlsLike { addEventListener: (type: 'start', fn: () => void) => void; removeEventListener: (type: 'start', fn: () => void) => void }

export function ZoneGauges({ arm }: ZoneGaugesProps): ReactNode {
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null
  const root = useRef<Group>(null)
  const view = useMemo(() => ({
    motion: 'rest' as CameraMotion, timeS: 0, fresh: true,
    uiSnap: null as Snapshot | null, uiStage: null as StageId | null, alertStage: null as StageId | null, focus: null as StageId | null,
  }), [])
  const auditRun = useMemo<AuditRun>(() => ({ runs: new Map(), timeS: -1, reported: new Set() }), [])
  const gauges = useMemo(() => {
    const gauge = (id: StateSubject): Gauge => {
      const sink = createSink()
      const g: Gauge = { sink, memo: createMemo(), priority: 1, guarded: false, alert: false, compact: true, place: null as unknown as GaugePlacer }
      g.place = createGaugePlacer(sink, PLACES[id], {
        name: MARKER_NAME[id],
        leadPx: () => (g.compact ? LEAD_COMPACT_PX : LEAD_PX),
        obstacles: () => obstaclesOf(arm), priority: () => g.priority, motion: () => view.motion, guarded: () => g.guarded,
        neighbour: () => (useApp.getState().compare ? obstaclesOf(arm === 'main' ? 'shadow' : 'main') : null),
        // The alert's own marker is on the page in every view.
        insists: () => g.alert,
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
    // A change of view the camera glides through keeps every marker's seat for when it rests. Where the picture
    // cuts instead (a capture shot, the split into two stores), the seats are chosen afresh.
    if (s.shot !== null || s.shot !== prev.shot || s.compare !== prev.compare) view.fresh = true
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
    if (AUDITED && view.motion === 'rest') audit(arm, auditRun, now, snap.timeS, !app.playing, app.shot)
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
      writeCount(sink, memo, count, dt)
      writeCapacity(sink, memo, reading.capacity)
      writeAge(sink, memo, reading.ageS, blind)
      writeArc(sink, memo, count, reading.capacity, blind)
      writeTick(sink, memo, count, reading.forecast, reading.capacity, blind)
      const alert = place.owns !== null && place.owns === view.alertStage
      // A gauge leaves the model while the card that shows the same numbers in full is open, unless the open alert is
      // about its place: that one stays in every view.
      writeHide(sink, memo, place.owns !== null && place.owns === stage && !alert)
      const focused = view.focus !== null && place.stage === view.focus
      g.alert = alert
      g.compact = app.compare || !alert
      writeRank(sink, memo, alert, g.compact)
      writeTravel(sink, memo, view.motion === 'travel')
      g.priority = alert ? 0 : focused ? 2 : 3
      g.guarded = focused
      memo.primed = true
    }
  })

  return (
    <group ref={root}>
      {ORDER.map((id) => (
        <Html key={id} position={ORIGIN} zIndexRange={[0, 0]} calculatePosition={gauges[id].place.place} style={NO_POINTER}>
          <GaugeCard sink={gauges[id].sink} mark={PLACES[id].mark} />
        </Html>
      ))}
    </group>
  )
}
