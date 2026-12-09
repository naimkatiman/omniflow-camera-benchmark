/**
 * Builds the Snapshot the scene and interface read. Every call returns
 * fresh plain objects, except the typed arrays (shoppers, heat), which
 * belong to the sim and are refilled in place, and the event and incident
 * records, which are shared with earlier snapshots while unchanged and
 * must be treated as read-only.
 *
 * Two kinds of numbers leave here. Counts, queues, widths, forecasts and
 * crowd states are what the console observed over the simulated uplink:
 * they lag, and they freeze during an outage. Figures, staff, counters,
 * the sign and the metrics are the simulated store itself.
 */
import { arrivalProfile } from './arrivals'
import { averagePayWait, p90PayWait } from './checkout'
import { CAMERA_NODE_COUNT, NODE, type IncidentSim, type ObsSim } from './controlState'
import { recentEvents } from './events'
import { attendantOnDuty, averageFitWait } from './fitting'
import { STATE_LADDER } from './forecast'
import { copySeries } from './history'
import {
  HEAT_COLS, HEAT_ROWS, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, STORE_CAPACITY, WALKWAY_WIDTH_M,
  ZONES, ZONE_ORDER,
} from './layout'
import { currentRttMs, currentUpMbps, linkIsDown } from './link'
import { angleDelta, rectArea } from './geometry'
import { ageOfNode, observedFittingCount, oldestAgeS, qualityOfAge } from './observe'
import { MOVE, SENSE, WALK } from './params'
import { inThroughRoute } from './queues'
import { dispatchRoute } from './staff'
import { shownState, stageViews } from './stages'
import {
  MOTION_BLOCKING, MOTION_WAIT, MOTION_WALK,
  type CheckoutView, type FittingView, type Incident, type LinkView, type Metrics, type RoomState,
  type ShopperView, type Snapshot, type StaffView, type StoreView, type WalkwayView, type ZoneId, type ZoneView,
} from './types'
import { lightIndex, lightName } from './walkway'
import { PH, ZONE_C, ZONE_D, type World } from './world'
import { ZONE_NUMBER, totalOverCapS } from './zones'

export interface SnapshotBuffers {
  shoppers: ShopperView
  heat: Float32Array
  /** Last copy handed out per incident, reused until the incident changes. */
  incidents: Map<string, { rev: number; copy: Incident }>
}

function allocShoppers(capacity: number): ShopperView {
  return {
    count: 0,
    id: new Uint32Array(capacity), x: new Float32Array(capacity), z: new Float32Array(capacity),
    heading: new Float32Array(capacity), speed: new Float32Array(capacity), phase: new Uint8Array(capacity),
    motion: new Uint8Array(capacity), zone: new Uint8Array(capacity), variant: new Uint8Array(capacity),
  }
}

export function createBuffers(): SnapshotBuffers {
  return { shoppers: allocShoppers(256), heat: new Float32Array(HEAT_COLS * HEAT_ROWS), incidents: new Map() }
}

const CAM_OF_ZONE: Record<ZoneId, number> = { A: NODE.camA, B: NODE.camB, C: NODE.camC, D: NODE.camD }
const ROOM_STATE: Record<string, RoomState> = { f: 'free', o: 'occupied', r: 'reset' }
/** Bytes per second the camera nodes would send as continuous video. An assumption, shown as an estimate. */
const VIDEO_BYTES_PER_S = (CAMERA_NODE_COUNT * SENSE.videoMbpsPerCamera * 1e6) / 8

function median(values: readonly number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function fillShoppers(w: World, buf: SnapshotBuffers): ShopperView {
  const list = w.shoppers
  if (list.length > buf.shoppers.id.length) buf.shoppers = allocShoppers(Math.max(list.length, buf.shoppers.id.length * 2))
  const v = buf.shoppers
  v.count = list.length
  for (let i = 0; i < list.length; i++) {
    const s = list[i]
    v.id[i] = s.id
    v.x[i] = s.x
    v.z[i] = s.z
    v.heading[i] = angleDelta(0, s.heading)
    v.speed[i] = Math.hypot(s.vx, s.vz)
    v.phase[i] = s.phase
    v.zone[i] = s.zn < 0 ? 0 : s.zn
    v.variant[i] = s.variant
    // Waiting means queueing and, by the research rule, nearly still for about 5 s.
    const still = s.speedAvg < MOVE.stationarySpeed
    const queueing = s.phase === PH.fitQueue || s.phase === PH.payQueue
    if (still && s.phase !== PH.fitting && inThroughRoute(s.x, s.z) && (queueing || s.path.length > 0)) v.motion[i] = MOTION_BLOCKING
    else v.motion[i] = still && queueing ? MOTION_WAIT : MOTION_WALK
  }
  return v
}

function fillHeat(w: World, buf: SnapshotBuffers): Float32Array {
  const out = buf.heat
  const src = w.heat
  for (let i = 0; i < out.length; i++) out[i] = src[i] > 1 ? 1 : src[i]
  return out
}

function zoneView(w: World, id: ZoneId, incidents: readonly Incident[]): ZoneView {
  const def = ZONES[id]
  const zn = ZONE_NUMBER[id]
  const obs = w.control.obs
  const count = zn === ZONE_C ? observedFittingCount(obs) : obs.count[zn]
  const area = rectArea(def.rect)
  const ageS = ageOfNode(w, CAM_OF_ZONE[id])
  const f = w.control.fc.zone[zn]
  return {
    id, count, trueCount: w.zones.counts[zn], capacity: def.capacity,
    waiting: zn === ZONE_C ? obs.fitQueue : zn === ZONE_D ? obs.payQueue : 0,
    basis: zn === ZONE_C ? 'queue' : zn === ZONE_D ? 'spill' : 'fill',
    // Never clear while an alert about this zone is open (stages.ts).
    state: shownState(id, STATE_LADDER[w.control.fc.state[zn]], incidents),
    quality: qualityOfAge(ageS), ageS, areaM2: area, m2PerPerson: area / Math.max(1, count),
    forecast: { h2: f.h2, h5: f.h5, h10: f.h10, lo5: f.lo5, hi5: f.hi5 }, overCapS: w.zones.overCapS[zn],
  }
}

function storeView(w: World, incidents: readonly Incident[]): StoreView {
  const { obs, fc } = w.control
  const ageS = ageOfNode(w, NODE.door)
  return {
    inside: obs.inside, capacity: STORE_CAPACITY, inPerMin: fc.storeIn, outPerMin: fc.storeOut,
    forecast5: fc.store5, forecastLo: fc.storeLo, forecastHi: fc.storeHi,
    state: shownState('store', STATE_LADDER[fc.state[0]], incidents), quality: qualityOfAge(ageS), ageS,
  }
}

function fittingView(w: World, obs: ObsSim): FittingView {
  let free = 0
  let inRooms = 0
  const rooms: FittingView['rooms'] = []
  for (let id = 0; id < obs.rooms.length; id++) {
    const state = ROOM_STATE[obs.rooms[id]] ?? 'free'
    if (state === 'free') free++
    else if (state === 'occupied') inRooms++
    rooms.push({ id, state, sinceS: Math.max(0, w.timeS - obs.roomSinceS[id]) })
  }
  // Whether an attendant is on post comes from the staff app, not from a sensor.
  return { rooms, free, queue: obs.fitQueue, inRooms, waitAvgS: obs.fitWaitS, attendant: attendantOnDuty(w) }
}

function checkoutView(w: World): CheckoutView {
  const c = w.checkout
  const { obs, fc } = w.control
  const layoutPath = c.layout === 'line' ? QUEUE_PATH_LINE : QUEUE_PATH_SERPENTINE
  return {
    counters: c.counters.map((k, i) => ({
      id: i + 1, state: k.state, staffId: k.state === 'closed' ? null : k.staffId, busy: k.shopperId !== 0,
    })),
    queue: obs.payQueue,
    atCounters: obs.lanesBusy,
    layout: c.layout,
    path: layoutPath.map((p) => [p[0], p[1]] as [number, number]),
    spill: obs.spill,
    waitAvgS: obs.payWaitS,
    q5: fc.q5, q5Lo: fc.q5Lo, q5Hi: fc.q5Hi,
    pSpill5: fc.pSpill5,
    lanesOpen: obs.lanesOpen,
    lanesNeeded: fc.lanesNeeded,
    arrivalPerMin: fc.payArrivalPerMin,
    servicePerMinPerLane: fc.servicePerMinPerLane,
  }
}

function walkwayView(w: World, obs: ObsSim): WalkwayView {
  return {
    clearWidthM: obs.clearWidthM, fullWidthM: WALKWAY_WIDTH_M, blockedPct: obs.overlapPct,
    light: lightName(lightIndex(obs.clearWidthM)),
    flowPerMinPerM: obs.passPerMin / Math.max(obs.clearWidthM, WALK.minGapM), blockedS: w.walkway.blockedS,
  }
}

function staffViews(w: World): StaffView[] {
  return w.staff.map((s) => ({
    id: s.id, x: s.x, z: s.z, heading: angleDelta(0, s.heading), task: s.task, taskState: s.taskState,
    cashier: s.cashier, fitting: s.fitting, incidentId: s.incidentId, route: dispatchRoute(s),
  }))
}

function linkView(w: World): LinkView {
  const ctl = w.control
  return {
    profile: ctl.link, down: linkIsDown(w), ageS: oldestAgeS(w), rttMs: currentRttMs(w), upMbps: currentUpMbps(w),
    bytesSent: ctl.net.bytesSent, bytesVideoEquivalent: VIDEO_BYTES_PER_S * w.timeS,
    messagesSent: ctl.net.messagesSent, messagesLost: ctl.net.messagesLost, backfilling: ctl.net.backfilling,
  }
}

function metricsOf(w: World): Metrics {
  const ctl = w.control
  return {
    served: w.tally.served, entered: w.tally.entered, left: w.tally.left,
    avgPayWaitS: averagePayWait(w.checkout), p90PayWaitS: p90PayWait(w.checkout), maxPayQueue: w.checkout.maxQueue,
    walkwayBlockedS: w.walkway.blockedS, avgFitWaitS: averageFitWait(w.fitting), overCapS: totalOverCapS(w.zones),
    staffMoves: w.tally.staffMoves, alertsRaised: ctl.alertsRaised, decisionMedianS: median(ctl.decisionS),
    obstructionToAlertS: median(ctl.onsetToAlertS),
  }
}

function copyIncident(i: Incident): Incident {
  return {
    ...i,
    evidence: { ...i.evidence },
    options: i.options.map((o) => ({ ...o, predicted: { ...o.predicted } })),
    receipt: i.receipt === null
      ? null
      : {
          predicted: i.receipt.predicted.slice(), noAction: i.receipt.noAction.slice(), actual: i.receipt.actual.slice(),
          lo: i.receipt.lo?.slice(), hi: i.receipt.hi?.slice(),
        },
    outcome: i.outcome === null ? null : { ...i.outcome },
  }
}

function incidentViews(list: readonly IncidentSim[], buf: SnapshotBuffers): Incident[] {
  if (list.length === 0 && buf.incidents.size > 0) buf.incidents.clear()
  return list.map((inc) => {
    const held = buf.incidents.get(inc.pub.id)
    if (held !== undefined && held.rev === inc.rev) return held.copy
    const copy = copyIncident(inc.pub)
    buf.incidents.set(inc.pub.id, { rev: inc.rev, copy })
    return copy
  })
}

export function buildSnapshot(w: World, buf: SnapshotBuffers): Snapshot {
  const obs = w.control.obs
  const incidents = incidentViews(w.control.incidents, buf)
  const store = storeView(w, incidents)
  const zones = {} as Record<ZoneId, ZoneView>
  for (const id of ZONE_ORDER) zones[id] = zoneView(w, id, incidents)
  return {
    timeS: w.timeS,
    durationS: w.config.durationS,
    seed: w.config.seed,
    policy: w.control.policy,
    shoppers: fillShoppers(w, buf),
    stages: stageViews(store, zones, incidents),
    store,
    zones,
    fitting: fittingView(w, obs),
    checkout: checkoutView(w),
    walkway: walkwayView(w, obs),
    staff: staffViews(w),
    sign: { active: w.sign.active, stockB: w.sign.stockB, divertedSoFar: w.sign.divertedSoFar },
    incidents,
    link: linkView(w),
    metrics: metricsOf(w),
    series: copySeries(w.series),
    heat: fillHeat(w, buf),
    events: recentEvents(w),
    arrivalProfile: arrivalProfile(w.config.durationS, w.config.demandScale),
  }
}
