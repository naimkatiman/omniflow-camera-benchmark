/**
 * The simulated uplink: an application-level link conditioner between the
 * edge nodes and the console. It is not a network and it measures nothing;
 * every number comes from the chosen profile in layout.ts and is shown as
 * simulated.
 *
 * A reading leaves at its capture time and arrives after half the
 * profile's round trip plus jitter, or is lost by the profile's loss rate.
 * During an outage nothing arrives: the edge keeps its readings in a
 * bounded buffer, and when the uplink returns they are sent late, oldest
 * first, behind the live readings and marked as backfilled.
 */
import { NODE_COUNT } from './controlState'
import { logEvent } from './events'
import { traceSampleAt } from './fiveGTraces'
import { LINK_PROFILES } from './layout'
import { DT_S, LINK, SENSE } from './params'
import { STREAM, rand } from './rng'
import type { LinkProfileId, SimEvent } from './types'
import type { World } from './world'

const BUFFER_LIMIT = NODE_COUNT * LINK.edgeBufferS
const BACKFILL_PER_TICK = NODE_COUNT * LINK.backfillSecondsPerS
/** Arrival is quantised to the nearest fixed step: a delay far below the step is not rounded up to a whole one. */
const ARRIVE_SLACK_S = DT_S / 2

export function linkIsDown(w: World): boolean {
  return w.timeS < w.control.linkDownUntilS
}

/** Round trip time in milliseconds at the current moment: empirical trace sample on trace profiles, profile setting otherwise. */
export function currentRttMs(w: World): number {
  const p = LINK_PROFILES[w.control.link]
  return p.trace ? traceSampleAt(p.trace, w.timeS).rttMs : p.rttMs
}

/** Uplink throughput in Mbps at the current moment: empirical trace sample on trace profiles, profile setting otherwise. */
export function currentUpMbps(w: World): number {
  const p = LINK_PROFILES[w.control.link]
  return p.trace ? traceSampleAt(p.trace, w.timeS).upMbps : p.upMbps
}

/** True when the uplink is up and wide enough to stream at least one live 2 Mbps verification camera. */
export function canStreamVideo(w: World): boolean {
  return !linkIsDown(w) && currentUpMbps(w) >= SENSE.videoMbpsPerCamera
}

/** One-way delay of a reading sent now, seconds. On trace profiles replays the measured RTT sample; otherwise draws once. */
export function drawDelayS(w: World): number {
  const p = LINK_PROFILES[w.control.link]
  if (p.trace) return traceSampleAt(p.trace, w.timeS).rttMs / 2000
  return (p.rttMs / 2 + p.jitterMs * rand(w.rng, STREAM.link)) / 1000
}

function transmit(w: World, reading: SimEvent, reliable: boolean): void {
  const net = w.control.net
  net.messagesSent++
  net.bytesSent += SENSE.bytesPerMessage
  const lostDraw = rand(w.rng, STREAM.link) * 100
  const delayS = drawDelayS(w)
  if (!reliable && lostDraw < LINK_PROFILES[w.control.link].lossPct) {
    net.messagesLost++
    return
  }
  reading.arriveS = w.timeS + delayS
  net.inflight.push(reading)
}

function keepAtEdge(w: World, readings: readonly SimEvent[]): void {
  const buffer = w.control.net.buffer
  for (const r of readings) buffer.push(r)
  if (buffer.length > BUFFER_LIMIT) buffer.splice(0, buffer.length - BUFFER_LIMIT)
}

/** Notes the uplink going away or coming back. Call once per fixed step, before anything is sent or delivered. */
export function stepLinkState(w: World): void {
  const net = w.control.net
  const down = linkIsDown(w)
  if (down && !net.wasDown) {
    net.wasDown = true
    // Whatever was still travelling never got an answer: the edge holds on to it.
    const stranded = net.inflight.sort((a, b) => a.seq - b.seq)
    net.inflight = []
    keepAtEdge(w, stranded)
    logEvent(w, 'uplink', 'link_down', 'store', { profile: w.control.link })
  } else if (!down && net.wasDown) {
    net.wasDown = false
    net.backlog = net.backlog.concat(net.buffer)
    net.buffer = []
    net.backfilling = net.backlog.length > 0
    logEvent(w, 'uplink', 'link_up', 'store', { profile: w.control.link, buffered: net.backlog.length })
  }
}

/** Hands this second's readings to the uplink, and behind them a slice of any backlog. */
export function sendReadings(w: World, readings: readonly SimEvent[]): void {
  const net = w.control.net
  if (linkIsDown(w)) {
    keepAtEdge(w, readings)
    return
  }
  for (const r of readings) transmit(w, r, false)
  if (net.backlog.length > 0) {
    const late = net.backlog.splice(0, BACKFILL_PER_TICK)
    for (const r of late) {
      r.payload.backfilled = true
      // Stored and forwarded: the edge resends until acknowledged, so a late reading is not lost again.
      transmit(w, r, true)
    }
  }
}

/** Readings that reach the console during this fixed step, in order of arrival. Nothing arrives during an outage. */
export function deliverReadings(w: World): SimEvent[] {
  const net = w.control.net
  if (net.inflight.length === 0 || linkIsDown(w)) return []
  const limit = w.timeS + ARRIVE_SLACK_S
  const due: SimEvent[] = []
  const rest: SimEvent[] = []
  for (const r of net.inflight) (r.arriveS <= limit ? due : rest).push(r)
  if (due.length === 0) return due
  net.inflight = rest
  due.sort((a, b) => a.arriveS - b.arriveS || a.seq - b.seq)
  if (net.backfilling && net.backlog.length === 0 && !rest.some((r) => r.payload.backfilled === true)) {
    net.backfilling = false
    logEvent(w, 'uplink', 'backfill_done', 'store', { profile: w.control.link })
  }
  return due
}

export function setLinkProfile(w: World, profile: LinkProfileId): void {
  if (w.control.link === profile) return
  w.control.link = profile
  logEvent(w, 'uplink', 'link_profile', 'store', { profile })
}

/** Starts a simulated outage, or extends the one in progress. */
export function dropLinkFor(w: World, durationS: number): void {
  w.control.linkDownUntilS = Math.max(w.control.linkDownUntilS, w.timeS + durationS)
}
