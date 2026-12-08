/**
 * A hand-made Snapshot for previewing the scene and interface before the
 * engine exists (open the app with ?fixture=1). It shows the peak of the
 * surge: zone A over its limit, a fitting queue, and the checkout line
 * standing in the walkway with one open incident. Not used in production paths.
 */
import {
  COUNTERS, FITTING_QUEUE_PATH, HEAT_COLS, HEAT_ROWS, QUEUE_PATH_LINE, QUEUE_SPACING_M,
  RACKS, SCENARIO_DURATION_S, STAFF_POSTS, STORE, WALKWAY, ZONES, fittingRoomCentre, type Pt, type Rect,
} from '../sim/layout'
import {
  MOTION_BLOCKING, MOTION_WAIT, MOTION_WALK, SHOPPER_PHASES,
  type Incident, type RoomState, type ShopperPhase, type Snapshot, type ZoneId, type ZoneView,
} from '../sim/types'
import { stageViews } from '../sim/stages'

function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function alongPath(path: Pt[], dist: number): Pt {
  let left = dist
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i]
    const [bx, bz] = path[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    if (left <= len) return [ax + ((bx - ax) * left) / len, az + ((bz - az) * left) / len]
    left -= len
  }
  return path[path.length - 1]
}

function insideRack(x: number, z: number): boolean {
  return RACKS.some((r) => Math.abs(x - r.x) < r.w / 2 + 0.35 && Math.abs(z - r.z) < r.d / 2 + 0.35)
}

const phaseIndex = (p: ShopperPhase): number => SHOPPER_PHASES.indexOf(p)
const zoneIndex: Record<ZoneId | 'W' | 'none', number> = { none: 0, A: 1, B: 2, C: 3, D: 4, W: 5 }

export function fixtureSnapshot(): Snapshot {
  const rand = rng(7)
  const max = 256
  const s = {
    count: 0,
    id: new Uint32Array(max), x: new Float32Array(max), z: new Float32Array(max), heading: new Float32Array(max),
    speed: new Float32Array(max), phase: new Uint8Array(max), motion: new Uint8Array(max), zone: new Uint8Array(max),
    variant: new Uint8Array(max),
  }
  const add = (x: number, z: number, phase: ShopperPhase, motion: number, zone: number, heading = rand() * Math.PI * 2): void => {
    const i = s.count++
    s.id[i] = i + 1; s.x[i] = x; s.z[i] = z; s.heading[i] = heading
    s.speed[i] = motion === MOTION_WALK ? 0.9 + rand() * 0.4 : 0
    s.phase[i] = phaseIndex(phase); s.motion[i] = motion; s.zone[i] = zone; s.variant[i] = Math.floor(rand() * 8)
  }
  const scatter = (rect: Rect, n: number, zone: number): void => {
    let placed = 0
    while (placed < n) {
      const x = rect.x0 + 0.5 + rand() * (rect.x1 - rect.x0 - 1)
      const z = rect.z0 + 0.5 + rand() * (rect.z1 - rect.z0 - 1)
      if (insideRack(x, z)) continue
      add(x, z, 'browsing', rand() < 0.6 ? MOTION_WAIT : MOTION_WALK, zone)
      placed++
    }
  }
  scatter(ZONES.A.rect, 30, zoneIndex.A)
  scatter(ZONES.B.rect, 8, zoneIndex.B)
  for (let i = 0; i < 10; i++) {
    const [x, z] = alongPath(FITTING_QUEUE_PATH, i * QUEUE_SPACING_M)
    add(x, z, 'fitQueue', MOTION_WAIT, zoneIndex.C, -Math.PI / 2)
  }
  const roomStates: RoomState[] = ['occupied', 'occupied', 'reset', 'occupied', 'free', 'occupied', 'reset', 'occupied']
  roomStates.forEach((st, i) => {
    if (st !== 'occupied') return
    const [x, z] = fittingRoomCentre(i)
    add(x, z, 'fitting', MOTION_WAIT, zoneIndex.C)
  })
  const queueLen = 14
  let spill = 0
  for (let i = 0; i < queueLen; i++) {
    const [x, z] = alongPath(QUEUE_PATH_LINE, i * QUEUE_SPACING_M)
    const inWalkway = z >= WALKWAY.z0
    if (inWalkway) spill++
    add(x, z, 'payQueue', inWalkway ? MOTION_BLOCKING : MOTION_WAIT, inWalkway ? zoneIndex.W : zoneIndex.D, Math.PI)
  }
  add(COUNTERS[0].serve[0], COUNTERS[0].serve[1], 'paying', MOTION_WAIT, zoneIndex.D, Math.PI / 2)
  add(COUNTERS[1].serve[0], COUNTERS[1].serve[1], 'paying', MOTION_WAIT, zoneIndex.D, Math.PI / 2)
  for (let i = 0; i < 9; i++) add(WALKWAY.x0 + 2 + rand() * 20, WALKWAY.z0 + 0.4 + rand() * 2.2, 'entering', MOTION_WALK, zoneIndex.W, Math.PI / 2)

  const zone = (id: ZoneId, count: number, state: ZoneView['state'], h5: number): ZoneView => {
    const d = ZONES[id]
    const area = (d.rect.x1 - d.rect.x0) * (d.rect.z1 - d.rect.z0)
    return {
      id, count, trueCount: count, capacity: d.capacity, state, quality: 'good', ageS: 0.4, areaM2: area,
      m2PerPerson: area / Math.max(1, count),
      forecast: { h2: Math.round((count + h5) / 2), h5, h10: h5 + 2, lo5: h5 - 3, hi5: h5 + 4 }, overCapS: state === 'blocked' ? 140 : 0,
    }
  }

  const heat = new Float32Array(HEAT_COLS * HEAT_ROWS)
  for (let i = 0; i < s.count; i++) {
    const cx = Math.floor(((s.x[i] - STORE.x0) / (STORE.x1 - STORE.x0)) * HEAT_COLS)
    const cz = Math.floor(((s.z[i] - STORE.z0) / (STORE.z1 - STORE.z0)) * HEAT_ROWS)
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const x = cx + dx, z = cz + dz
      if (x < 0 || z < 0 || x >= HEAT_COLS || z >= HEAT_ROWS) continue
      heat[z * HEAT_COLS + x] = Math.min(1, heat[z * HEAT_COLS + x] + 0.16 * Math.exp(-(dx * dx + dz * dz) / 5))
    }
  }

  const incident: Incident = {
    id: 'inc-pay-1', stage: 'pay', area: 'W', status: 'new', confidence: 'high', rule: 'queue_in_walkway_10s',
    raisedAtS: 742, decidedAtS: null, actionedAtS: null, clearedAtS: null, onsetToAlertS: 11,
    evidence: { waiting: queueLen, blockedPct: 62, sustainedS: 14 },
    options: [
      { id: 'open_counter_3', feasible: true, blocker: null, predicted: { blockedS: 35, waitS: 150, peak: 9 }, staffMoves: 1, recommended: true, noGain: null },
      { id: 'reorganise_queue', feasible: true, blocker: null, predicted: { blockedS: 60, waitS: 290, peak: 17 }, staffMoves: 1, recommended: false, noGain: null },
      { id: 'no_action', feasible: true, blocker: null, predicted: { blockedS: 300, waitS: 340, peak: 19 }, staffMoves: 0, recommended: false, noGain: null },
    ],
    compare: 'blockedS', chosen: null, staffId: null, declined: false, withheld: false, receipt: null, outcome: null,
  }

  const n = 76
  const t = Array.from({ length: n }, (_, i) => i * 10)
  const bump = (i: number, peak: number, at: number, width: number): number => Math.round(peak * Math.exp(-((i - at) ** 2) / (2 * width * width)))

  const store: Snapshot['store'] = { inside: 86, capacity: 120, inPerMin: 12, outPerMin: 5, forecast5: 121, forecastLo: 112, forecastHi: 130, state: 'building', quality: 'good', ageS: 0.4 }
  const zones: Snapshot['zones'] = { A: zone('A', 30, 'blocked', 33), B: zone('B', 8, 'clear', 9), C: zone('C', 12, 'spilling', 13), D: zone('D', 16, 'blocked', 19) }

  return {
    timeS: 756, durationS: SCENARIO_DURATION_S, seed: 7, policy: 'manual', shoppers: s,
    stages: stageViews(store, zones, [incident]),
    store,
    zones,
    fitting: { rooms: roomStates.map((state, id) => ({ id, state, sinceS: 40 + id * 9 })), free: 1, queue: 10, waitAvgS: 310, attendant: false },
    checkout: {
      counters: [
        { id: 1, state: 'open', staffId: 'S5', busy: true },
        { id: 2, state: 'open', staffId: 'S6', busy: true },
        { id: 3, state: 'closed', staffId: null, busy: false },
      ],
      queue: queueLen, layout: 'line', path: QUEUE_PATH_LINE, spill, waitAvgS: 290,
      q5: 19, q5Lo: 15, q5Hi: 23, pSpill5: 0.94, lanesOpen: 2, lanesNeeded: 3, arrivalPerMin: 2.4, servicePerMinPerLane: 0.8,
    },
    walkway: { clearWidthM: 1.1, fullWidthM: 3, blockedPct: 62, light: 'red', flowPerMinPerM: 24, blockedS: 96 },
    staff: [
      { id: 'S1', x: STAFF_POSTS[0][0], z: STAFF_POSTS[0][1], heading: 0.4, task: 'floor', taskState: 'working', cashier: true, fitting: false, incidentId: null, route: [] },
      { id: 'S2', x: STAFF_POSTS[1][0], z: STAFF_POSTS[1][1], heading: 2.1, task: 'floor', taskState: 'working', cashier: false, fitting: true, incidentId: null, route: [] },
      { id: 'S3', x: STAFF_POSTS[2][0], z: STAFF_POSTS[2][1], heading: 1.2, task: 'floor', taskState: 'working', cashier: false, fitting: true, incidentId: null, route: [] },
      { id: 'S4', x: STAFF_POSTS[3][0], z: STAFF_POSTS[3][1], heading: 3.0, task: 'floor', taskState: 'working', cashier: true, fitting: false, incidentId: null, route: [] },
      { id: 'S5', x: COUNTERS[0].cashier[0], z: COUNTERS[0].cashier[1], heading: -Math.PI / 2, task: 'counter1', taskState: 'working', cashier: true, fitting: false, incidentId: null, route: [] },
      { id: 'S6', x: COUNTERS[1].cashier[0], z: COUNTERS[1].cashier[1], heading: -Math.PI / 2, task: 'counter2', taskState: 'working', cashier: true, fitting: false, incidentId: null, route: [] },
    ],
    sign: { active: false, stockB: 46, divertedSoFar: 0 },
    incidents: [incident],
    link: { profile: '5g', down: false, ageS: 0.4, rttMs: 31, bytesSent: 151200, bytesVideoEquivalent: 189000000, messagesSent: 756, messagesLost: 0, backfilling: false },
    metrics: {
      served: 41, entered: 152, left: 66, avgPayWaitS: 212, p90PayWaitS: 330, maxPayQueue: 14, walkwayBlockedS: 96, avgFitWaitS: 248,
      overCapS: 140, staffMoves: 0, alertsRaised: 1, decisionMedianS: 0, obstructionToAlertS: 11,
    },
    series: {
      t,
      inside: t.map((_, i) => 20 + bump(i, 70, 70, 28)),
      payQueue: t.map((_, i) => bump(i, 14, 74, 14)),
      fitQueue: t.map((_, i) => bump(i, 10, 70, 18)),
      zoneA: t.map((_, i) => 8 + bump(i, 22, 68, 22)),
      zoneB: t.map((_, i) => 4 + bump(i, 4, 66, 22)),
      blocked: t.map((_, i) => (i > 65 ? 1 : 0)),
      backfilled: t.map(() => 0),
    },
    heat,
    events: [
      { seq: 1201, captureS: 742, arriveS: 742.03, source: 'cam-W', type: 'obstruction_onset', area: 'W', payload: { spill: 3 }, simulated: true },
      { seq: 1210, captureS: 753, arriveS: 753.03, source: 'rules', type: 'alert_raised', area: 'W', payload: { rule: 'queue_in_walkway_10s' }, simulated: true },
    ],
    arrivalProfile: Array.from({ length: 60 }, (_, i) => 4 + 10 * Math.exp(-((i - 26) ** 2) / 120)),
  }
}
