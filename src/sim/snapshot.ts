/**
 * Builds the Snapshot the scene and interface read. Every call returns
 * fresh plain objects, except the typed arrays (shoppers, heat), which
 * belong to the sim and are refilled in place.
 *
 * The fields owned by the sensing, uplink, forecasting and incident layers
 * are filled with honest neutral values here: the observed count is the
 * true count, data is fresh, a forecast is the present value with no band,
 * there are no incidents and no bytes sent. They are gathered at the
 * bottom of this file so those layers can replace them in one place.
 */
import { arrivalProfile } from './arrivals'
import { averagePayWait, openCounterCount, p90PayWait } from './checkout'
import { attendantOnDuty, averageFitWait, freeRoomCount } from './fitting'
import { copySeries, perMinute } from './history'
import {
  HEAT_COLS, HEAT_ROWS, LINK_PROFILES, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, STORE_CAPACITY, WALKWAY_WIDTH_M,
  ZONES, ZONE_ORDER,
} from './layout'
import { angleDelta, rectArea } from './geometry'
import { CHECKOUT, MOVE, SERIES } from './params'
import { inThroughRoute } from './queues'
import { dispatchRoute } from './staff'
import {
  MOTION_BLOCKING, MOTION_WAIT, MOTION_WALK,
  type CheckoutView, type FittingView, type LinkView, type Metrics, type ShopperView, type Snapshot,
  type StaffView, type StoreView, type WalkwayView, type ZoneForecast, type ZoneId, type ZoneView,
} from './types'
import { flowPerMinPerM, lightName } from './walkway'
import { PH, type World } from './world'
import { ZONE_NUMBER, checkoutState, fillState, fittingState, storeState, totalOverCapS, zoneAt } from './zones'

export interface SnapshotBuffers {
  shoppers: ShopperView
  heat: Float32Array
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
  return { shoppers: allocShoppers(256), heat: new Float32Array(HEAT_COLS * HEAT_ROWS) }
}

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0
  let sum = 0
  for (const v of values) sum += v
  return sum / values.length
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
    v.zone[i] = zoneAt(s.x, s.z)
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

function zoneView(w: World, id: ZoneId): ZoneView {
  const def = ZONES[id]
  const trueCount = w.zones.counts[ZONE_NUMBER[id]]
  const count = observedCount(trueCount)
  const area = rectArea(def.rect)
  const state = id === 'C'
    ? fittingState(w.fitting.queue.length)
    : id === 'D'
      ? checkoutState(w.checkout.queue.length, w.walkway.spill, w.walkway.light === 2, w.control.spillThreshold)
      : fillState(count, def.capacity)
  return {
    id, count, trueCount, capacity: def.capacity, state, quality: 'good', ageS: 0, areaM2: area,
    m2PerPerson: area / Math.max(1, count), forecast: flatForecast(count), overCapS: w.zones.overCapS[ZONE_NUMBER[id]],
  }
}

function storeView(w: World): StoreView {
  const inside = w.shoppers.length
  return {
    inside, capacity: STORE_CAPACITY,
    inPerMin: perMinute(w.tally.entryTimes, w.timeS, SERIES.rateWindowS),
    outPerMin: perMinute(w.tally.exitTimes, w.timeS, SERIES.rateWindowS),
    forecast5: inside, forecastLo: inside, forecastHi: inside,
    state: storeState(inside), quality: 'good', ageS: 0,
  }
}

function fittingView(w: World): FittingView {
  const f = w.fitting
  return {
    rooms: f.rooms.map((r, id) => ({ id, state: r.state, sinceS: w.timeS - r.sinceS })),
    free: freeRoomCount(w),
    queue: f.queue.length,
    waitAvgS: f.recentWaits.length > 0 ? mean(f.recentWaits) : averageFitWait(f),
    attendant: attendantOnDuty(w),
  }
}

function checkoutView(w: World): CheckoutView {
  const c = w.checkout
  const queue = c.queue.length
  const lanesOpen = openCounterCount(w)
  const arrivalPerMin = perMinute(c.joinTimes, w.timeS, CHECKOUT.rateWindowS)
  const servicePerMinPerLane = 60 / CHECKOUT.serviceMeanS
  const layoutPath = c.layout === 'line' ? QUEUE_PATH_LINE : QUEUE_PATH_SERPENTINE
  return {
    counters: c.counters.map((k, i) => ({
      id: i + 1, state: k.state, staffId: k.state === 'closed' ? null : k.staffId, busy: k.shopperId !== 0,
    })),
    queue,
    layout: c.layout,
    path: layoutPath.map((p) => [p[0], p[1]] as [number, number]),
    spill: w.walkway.spill,
    waitAvgS: mean(c.recentWaits),
    q5: queue, q5Lo: queue, q5Hi: queue,
    pSpill5: w.walkway.spill >= w.control.spillThreshold ? 1 : 0,
    lanesOpen,
    lanesNeeded: Math.min(c.counters.length, Math.max(1, Math.ceil(arrivalPerMin / servicePerMinPerLane - 1e-9))),
    arrivalPerMin,
    servicePerMinPerLane,
  }
}

function walkwayView(w: World): WalkwayView {
  const wk = w.walkway
  return {
    clearWidthM: wk.clearWidthM, fullWidthM: WALKWAY_WIDTH_M, blockedPct: wk.blockedPct, light: lightName(wk.light),
    flowPerMinPerM: flowPerMinPerM(wk), blockedS: wk.blockedS,
  }
}

function staffViews(w: World): StaffView[] {
  return w.staff.map((s) => ({
    id: s.id, x: s.x, z: s.z, heading: angleDelta(0, s.heading), task: s.task, taskState: s.taskState,
    cashier: s.cashier, fitting: s.fitting, incidentId: s.incidentId, route: dispatchRoute(s),
  }))
}

function metricsOf(w: World): Metrics {
  return {
    served: w.tally.served, entered: w.tally.entered, left: w.tally.left,
    avgPayWaitS: averagePayWait(w.checkout), p90PayWaitS: p90PayWait(w.checkout), maxPayQueue: w.checkout.maxQueue,
    walkwayBlockedS: w.walkway.blockedS, avgFitWaitS: averageFitWait(w.fitting), overCapS: totalOverCapS(w.zones),
    staffMoves: w.tally.staffMoves, alertsRaised: 0, decisionMedianS: 0, obstructionToAlertS: 0,
  }
}

export function buildSnapshot(w: World, buf: SnapshotBuffers): Snapshot {
  const zones = {} as Record<ZoneId, ZoneView>
  for (const id of ZONE_ORDER) zones[id] = zoneView(w, id)
  return {
    timeS: w.timeS,
    durationS: w.config.durationS,
    seed: w.config.seed,
    policy: w.control.policy,
    shoppers: fillShoppers(w, buf),
    store: storeView(w),
    zones,
    fitting: fittingView(w),
    checkout: checkoutView(w),
    walkway: walkwayView(w),
    staff: staffViews(w),
    sign: { active: w.sign.active, stockB: w.sign.stockB, divertedSoFar: w.sign.divertedSoFar },
    incidents: [],
    link: linkView(w),
    metrics: metricsOf(w),
    series: copySeries(w.series),
    heat: fillHeat(w, buf),
    events: [],
    arrivalProfile: arrivalProfile(w.config.durationS, w.config.demandScale),
  }
}

// ---- neutral values for the layers that are not built yet ----

/** What the manager is shown for a zone. Until the sensing layer lands this is the truth, with no delay. */
function observedCount(trueCount: number): number {
  return trueCount
}

/** A forecast that claims nothing: the present value at every horizon, with a band of zero width. */
function flatForecast(count: number): ZoneForecast {
  return { h2: count, h5: count, h10: count, lo5: count, hi5: count }
}

/** The chosen profile with nothing sent yet. `down` follows a recorded dropLink request. */
function linkView(w: World): LinkView {
  return {
    profile: w.control.link, down: w.timeS < w.control.linkDownUntilS, ageS: 0,
    rttMs: LINK_PROFILES[w.control.link].rttMs, bytesSent: 0, bytesVideoEquivalent: 0, messagesSent: 0,
    messagesLost: 0, backfilling: false,
  }
}
