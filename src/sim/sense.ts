/**
 * The sensor layer at the edge. Once per simulated second every node turns
 * what it can see into one small reading: head counts, arrivals, queue
 * length, spill, overlap, a confidence. Counting happens at the node, so a
 * reading never contains anything about one person, and no image leaves
 * the store. Zone C is counted in its lane only: there is no camera in the
 * fitting rooms, their state comes from the door sensors staff reset.
 */
import { NODE, NODES, type SenseSim } from './controlState'
import { openCounterCount, payQueueCount } from './checkout'
import { SENSE, WALK } from './params'
import { STREAM, rand } from './rng'
import type { AreaId, SimEvent } from './types'
import { FIT_ENTER, PH, ZONE_A, ZONE_B, ZONE_C, ZONE_D, ZONE_W, type World } from './world'

const ROOM_LETTER = { free: 'f', occupied: 'o', reset: 'r' } as const

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0
  let sum = 0
  for (const v of values) sum += v
  return sum / values.length
}

/** A head count as a ceiling camera would report it: now and then off by one, more often in a crowd. */
function counted(w: World, trueCount: number): number {
  const u = rand(w.rng, STREAM.sensor)
  const p = Math.min(SENSE.miscountCap, SENSE.miscountBase + SENSE.miscountPerHead * trueCount)
  if (u < p / 2) return Math.max(0, trueCount - 1)
  if (u < p) return trueCount + 1
  return trueCount
}

/** A camera's systematic error, when a run asks for one: the head count it would report for what is really there. */
function scaled(w: World, trueCount: number): number {
  const k = w.control.countScale
  return k === 1 ? trueCount : Math.max(0, Math.round(trueCount * k))
}

function confidenceOf(count: number): number {
  const c = SENSE.confidenceFull - SENSE.confidenceLossPerHead * count
  return Math.round(Math.max(SENSE.confidenceFloor, c) * 100) / 100
}

function reading(
  w: World, node: number, type: string, area: AreaId | 'store', payload: SimEvent['payload'],
): SimEvent {
  return {
    seq: w.control.net.seq++, captureS: w.timeS, arriveS: w.timeS, source: NODES[node], type, area, payload,
    simulated: true,
  }
}

/** Change of a cumulative counter since the previous tick. */
function since(now: number, before: number): number {
  return Math.max(0, now - before)
}

function zoneReading(w: World, sense: SenseSim, node: number, area: AreaId, zn: number, extra: SimEvent['payload']): SimEvent {
  const z = w.zones
  const count = counted(w, scaled(w, extra.count as number))
  const payload: SimEvent['payload'] = {
    ...extra,
    count,
    arrivals: since(z.arrivals[zn], sense.zoneIn[zn]),
    departures: since(z.departures[zn], sense.zoneOut[zn]),
    confidence: confidenceOf(count),
  }
  sense.zoneIn[zn] = z.arrivals[zn]
  sense.zoneOut[zn] = z.departures[zn]
  return reading(w, node, 'zone_count', area, payload)
}

/**
 * Takes one reading from every node, in node order. The caller hands them
 * to the uplink. Draws from the sensor stream only, and always the same
 * number of times, so sensing never disturbs anything else.
 */
export function senseTick(w: World): SimEvent[] {
  const sense = w.control.sense
  const counts = w.zones.counts
  let inRooms = 0
  for (const s of w.shoppers) if (s.phase === PH.fitting && s.sub >= FIT_ENTER) inRooms++

  const out: SimEvent[] = []
  out.push(zoneReading(w, sense, NODE.camA, 'A', ZONE_A, { count: counts[ZONE_A] }))
  out.push(zoneReading(w, sense, NODE.camB, 'B', ZONE_B, { count: counts[ZONE_B] }))
  out.push(zoneReading(w, sense, NODE.camC, 'C', ZONE_C, {
    count: Math.max(0, counts[ZONE_C] - inRooms),
    waiting: scaled(w, w.fitting.queue.length),
    waitS: Math.round(mean(w.fitting.recentWaits)),
  }))
  const c = w.checkout
  const camD = zoneReading(w, sense, NODE.camD, 'D', ZONE_D, {
    count: counts[ZONE_D],
    queueLen: scaled(w, payQueueCount(w)),
    waitS: Math.round(mean(c.recentWaits)),
  })
  // At the checkout an arrival is someone joining the queue: that is the demand the lanes have to serve.
  camD.payload.arrivals = since(c.joins, sense.payJoins)
  sense.payJoins = c.joins
  out.push(camD)
  const wk = w.walkway
  out.push(zoneReading(w, sense, NODE.camW, 'W', ZONE_W, {
    count: counts[ZONE_W],
    spill: scaled(w, wk.spill),
    overlapPct: wk.blockedPct,
    clearCm: Math.round(wk.clearWidthM * 100),
    passPerMin: Math.round((wk.passTimes.length * 60) / WALK.flowWindowS),
  }))

  out.push(reading(w, NODE.door, 'door_count', 'store', {
    arrivals: since(w.tally.entered, sense.entered),
    departures: since(w.tally.left, sense.left),
    inside: w.shoppers.length,
  }))
  sense.entered = w.tally.entered
  sense.left = w.tally.left

  let rooms = ''
  let free = 0
  let occupied = 0
  for (const r of w.fitting.rooms) {
    rooms += ROOM_LETTER[r.state]
    if (r.state === 'free') free++
    else if (r.state === 'occupied') occupied++
  }
  out.push(reading(w, NODE.rooms, 'room_states', 'C', {
    free, occupied, reset: w.fitting.rooms.length - free - occupied, rooms,
  }))

  let busy = 0
  // A counter that is closing still finishes its last customer, so it still counts as a busy lane.
  for (const k of c.counters) if (k.shopperId !== 0) busy++
  out.push(reading(w, NODE.pos, 'sales', 'D', {
    completions: since(w.tally.served, sense.served),
    lanesOpen: openCounterCount(w),
    busy,
  }))
  sense.served = w.tally.served
  return out
}
