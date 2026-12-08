import { describe, expect, it } from 'vitest'
import { stepWorld } from './control'
import { NODES, NODE_COUNT } from './controlState'
import { LINK_PROFILES, LOST_AFTER_S } from './layout'
import { deliverReadings, drawDelayS, dropLinkFor, linkIsDown, sendReadings, setLinkProfile, stepLinkState } from './link'
import { oldestAgeS, qualityOfAge } from './observe'
import { DT_S, LINK, SERIES } from './params'
import { createWorld } from './setup'
import type { LinkProfileId, SimEvent } from './types'
import type { World } from './world'

const PROFILES: LinkProfileId[] = ['5g', '4g', 'poor4g', 'wifi']
const BACKFILL_PER_TICK = NODE_COUNT * LINK.backfillSecondsPerS

function world(link: LinkProfileId): World {
  const w = createWorld({ seed: 11, policy: 'baseline' })
  setLinkProfile(w, link)
  return w
}

/** One second's worth of readings, one per edge node, captured now. */
function batch(w: World): SimEvent[] {
  return NODES.map((source) => ({
    seq: w.control.net.seq++, captureS: w.timeS, arriveS: w.timeS, source, type: 'reading', area: 'store' as const,
    payload: {}, simulated: true as const,
  }))
}

/** Advances the uplink one second without the store: state, send, then a delivery per fixed step. */
function linkSecond(w: World, readings: SimEvent[]): SimEvent[] {
  const got: SimEvent[] = []
  stepLinkState(w)
  sendReadings(w, readings)
  for (let i = 0; i < Math.round(1 / DT_S); i++) {
    if (i > 0) stepLinkState(w)
    for (const r of deliverReadings(w)) got.push(r)
    w.timeS += DT_S
  }
  return got
}

describe('delay', () => {
  it.each(PROFILES)('%s: every one-way delay lies between half the round trip and that plus the jitter', (id) => {
    const w = world(id)
    const p = LINK_PROFILES[id]
    let lo = Infinity
    let hi = -Infinity
    for (let i = 0; i < 4000; i++) {
      const d = drawDelayS(w) * 1000
      lo = Math.min(lo, d)
      hi = Math.max(hi, d)
    }
    expect(lo).toBeGreaterThanOrEqual(p.rttMs / 2)
    expect(hi).toBeLessThanOrEqual(p.rttMs / 2 + p.jitterMs)
    // The whole range is used, not one end of it.
    expect(hi - lo).toBeGreaterThan(p.jitterMs * 0.9)
  })

  it('delivers a reading in the fixed step nearest its arrival time, never before', () => {
    const w = world('wifi')
    w.timeS = 10
    sendReadings(w, batch(w))
    const sent = w.control.net.inflight.slice()
    expect(sent.length).toBeGreaterThan(0)
    for (const r of sent) {
      expect(r.arriveS - r.captureS).toBeGreaterThanOrEqual(0.125)
      expect(r.arriveS - r.captureS).toBeLessThanOrEqual(0.275)
    }
    // 125 ms at the earliest: nothing has arrived in the step it was sent in.
    expect(deliverReadings(w).length).toBe(0)
    w.timeS = 10.25
    const got = deliverReadings(w)
    expect(got.length).toBe(sent.length)
    for (let i = 1; i < got.length; i++) expect(got[i].arriveS).toBeGreaterThanOrEqual(got[i - 1].arriveS)
    expect(w.control.net.inflight.length).toBe(0)
  })

  it('on 5G a reading arrives within the step it was sent in', () => {
    const w = world('5g')
    w.timeS = 10
    sendReadings(w, batch(w))
    expect(deliverReadings(w).length).toBe(NODE_COUNT)
  })
})

describe('loss', () => {
  it.each(PROFILES)('%s: loses readings at about the rate of its profile', (id) => {
    const w = world(id)
    const rounds = 3000
    for (let i = 0; i < rounds; i++) {
      w.timeS = i
      sendReadings(w, batch(w))
      w.control.net.inflight = []
    }
    const net = w.control.net
    expect(net.messagesSent).toBe(rounds * NODE_COUNT)
    const p = LINK_PROFILES[id].lossPct / 100
    const lost = net.messagesLost / net.messagesSent
    if (p === 0) expect(net.messagesLost).toBe(0)
    else {
      // Five standard deviations of a binomial share either side.
      const band = 5 * Math.sqrt((p * (1 - p)) / net.messagesSent)
      expect(lost).toBeGreaterThan(p - band)
      expect(lost).toBeLessThan(p + band)
    }
  })
})

describe('outage', () => {
  it('delivers nothing, keeps readings at the edge, and holds on to what was still travelling', () => {
    const w = world('wifi')
    w.timeS = 10
    stepLinkState(w)
    sendReadings(w, batch(w))
    const travelling = w.control.net.inflight.length
    expect(travelling).toBeGreaterThan(0)
    dropLinkFor(w, 30)
    expect(linkIsDown(w)).toBe(true)
    w.timeS = 10.25
    stepLinkState(w)
    expect(w.control.net.inflight.length).toBe(0)
    expect(w.control.net.buffer.length).toBe(travelling)
    const sentBefore = w.control.net.messagesSent
    w.timeS = 11
    sendReadings(w, batch(w))
    expect(w.control.net.messagesSent).toBe(sentBefore)
    expect(w.control.net.buffer.length).toBe(travelling + NODE_COUNT)
    expect(deliverReadings(w)).toEqual([])
    expect(w.control.events.some((e) => e.type === 'link_down')).toBe(true)
  })

  it('a second drop extends the outage and never shortens it', () => {
    const w = world('5g')
    w.timeS = 10
    dropLinkFor(w, 60)
    dropLinkFor(w, 5)
    expect(w.control.linkDownUntilS).toBe(70)
    w.timeS = 50
    dropLinkFor(w, 60)
    expect(w.control.linkDownUntilS).toBe(110)
  })

  it('the edge buffer is bounded: the oldest readings are overwritten', () => {
    const w = world('5g')
    w.timeS = 0
    dropLinkFor(w, 1000)
    stepLinkState(w)
    const seconds = LINK.edgeBufferS + 60
    for (let t = 1; t <= seconds; t++) {
      w.timeS = t
      sendReadings(w, batch(w))
    }
    const buffer = w.control.net.buffer
    expect(buffer.length).toBe(NODE_COUNT * LINK.edgeBufferS)
    expect(buffer[0].captureS).toBe(seconds - LINK.edgeBufferS + 1)
    expect(buffer[buffer.length - 1].captureS).toBe(seconds)
  })
})

describe('backfill', () => {
  it('sends the buffer late, oldest first, behind the live readings, marked and never lost', () => {
    const w = world('wifi')
    w.timeS = 100
    const outageS = 20
    dropLinkFor(w, outageS)
    for (let i = 0; i < outageS; i++) expect(linkSecond(w, batch(w))).toEqual([])
    expect(w.control.net.buffer.length).toBe(outageS * NODE_COUNT)

    const late: SimEvent[][] = []
    let live = 0
    for (let i = 0; i < 6; i++) {
      const got = linkSecond(w, batch(w))
      const marked = got.filter((r) => r.payload.backfilled === true)
      live += got.length - marked.length
      if (marked.length > 0) late.push(marked)
      // A live reading is never marked, and a late one is never as young as the present.
      for (const r of got) if (r.payload.backfilled !== true) expect(r.captureS).toBeGreaterThanOrEqual(100 + outageS)
    }
    const all = late.flat()
    // Stored and forwarded: every buffered reading arrives, even on a profile that loses 3 % of live ones.
    expect(all.length).toBe(outageS * NODE_COUNT)
    expect(new Set(all.map((r) => r.seq)).size).toBe(all.length)
    expect(late[0].length).toBeLessThanOrEqual(BACKFILL_PER_TICK)
    // Oldest first: nothing in a later second's slice was captured before anything in an earlier one.
    for (let i = 1; i < late.length; i++) {
      const newestBefore = Math.max(...late[i - 1].map((r) => r.captureS))
      const oldestNow = Math.min(...late[i].map((r) => r.captureS))
      expect(oldestNow).toBeGreaterThanOrEqual(newestBefore)
    }
    for (const r of all) expect(r.arriveS - r.captureS).toBeGreaterThan(1)
    expect(live).toBeGreaterThan(0)
    const net = w.control.net
    expect(net.backlog.length).toBe(0)
    expect(net.backfilling).toBe(false)
    const types = w.control.events.map((e) => e.type)
    expect(types.indexOf('link_down')).toBeGreaterThanOrEqual(0)
    expect(types.indexOf('link_up')).toBeGreaterThan(types.indexOf('link_down'))
    expect(types.indexOf('backfill_done')).toBeGreaterThan(types.indexOf('link_up'))
  })
})

describe('the console across an outage', () => {
  it('freezes on the last reading, calls the data lost, and fills the gap in afterwards without showing it as the present', () => {
    const w = createWorld({ seed: 7, policy: 'baseline' })
    const run = (s: number): void => { for (let i = 0; i < Math.round(s / DT_S); i++) stepWorld(w) }
    run(120)
    const obs = w.control.obs
    expect(qualityOfAge(oldestAgeS(w))).toBe('good')
    const frozen = obs.capS.slice()
    dropLinkFor(w, 40)
    run(LOST_AFTER_S + 5)
    expect(obs.capS).toEqual(frozen)
    expect(qualityOfAge(oldestAgeS(w))).toBe('lost')
    run(40 - LOST_AFTER_S - 5)
    run(10)
    expect(qualityOfAge(oldestAgeS(w))).toBe('good')
    for (const cap of obs.capS) expect(w.timeS - cap).toBeLessThanOrEqual(2)
    // The samples taken while blind are rewritten with what really happened and flagged.
    // The sample at 160 s is taken with the uplink back, so the blind ones are 130, 140 and 150 s.
    const flagged = w.series.t.filter((_, row) => w.series.backfilled[row] === 1)
    expect(flagged).toEqual([130, 140, 150])
    expect(SERIES.everyS).toBe(10)
    const lateEvents = w.control.events.filter((e) => e.payload.backfilled === true)
    expect(lateEvents.length).toBeGreaterThan(0)
    for (const e of lateEvents) expect(e.arriveS - e.captureS).toBeGreaterThan(1)
  })
})
