import { describe, expect, it } from 'vitest'
import { stepWorld } from './control'
import { updateForecasts } from './forecast'
import { decideIncident } from './incidents'
import { ZONES } from './layout'
import { buildSnapshot, createBuffers } from './snapshot'
import { CALM, SYMPTOM, openIncident, quietWorld, second, seconds, type Observe } from './testKit'
import type { Snapshot } from './types'
import { ZONE_C, ZONE_D, type World } from './world'

function snap(w: World): Snapshot {
  return buildSnapshot(w, createBuffers())
}

/** One second with the console told what it sees, and the state ladder run on it as on a sensor tick. */
function seen(w: World, observe: Observe): Snapshot {
  second(w, (obs, fc) => { CALM(obs, fc); observe(obs, fc) })
  updateForecasts(w)
  return snap(w)
}

describe('a zone with a queue: the head count and the waiting count are two named numbers', () => {
  it('fitting over its limit reads amber with a short queue and red with a long one, and says it is read from the queue', () => {
    // Still S06, seed 7 at 1500 s. With OmniFlow: seven rooms in use, four waiting, 11 of 8. Without: one room in
    // use, eleven waiting beside rooms nobody has checked, 12 of 8. Both over the limit, different colours.
    const withOmni = seen(quietWorld(), (obs) => { obs.rooms = 'oroooooo'; obs.count[ZONE_C] = 4; obs.fitQueue = 4 })
    expect(withOmni.zones.C.count).toBe(11)
    expect(withOmni.zones.C.count).toBeGreaterThan(ZONES.C.capacity)
    expect(withOmni.zones.C.waiting).toBe(4)
    expect(withOmni.zones.C.basis).toBe('queue')
    expect(withOmni.zones.C.state).toBe('building')
    expect(withOmni.fitting.inRooms).toBe(7)

    const without = seen(quietWorld(), (obs) => { obs.rooms = 'rrrfrrro'; obs.count[ZONE_C] = 11; obs.fitQueue = 11 })
    expect(without.zones.C.count).toBe(12)
    expect(without.zones.C.waiting).toBe(11)
    expect(without.zones.C.basis).toBe('queue')
    expect(without.zones.C.state).toBe('blocked')
    expect(without.fitting.inRooms).toBe(1)
    // The stage shows the same word as the zone: one state, whoever reads it.
    expect(without.stages.fit.state).toBe(without.zones.C.state)
    expect(withOmni.stages.fit.state).toBe(withOmni.zones.C.state)
  })

  it('checkout: 13 in the zone and 10 in the line at the same moment are the count and the waiting count', () => {
    // Fly-to-pay, round 4: the pill said 13/12 and the card Queue 10 on the same paused clock.
    const s = seen(quietWorld(), (obs) => { obs.count[ZONE_D] = 13; obs.payQueue = 10; obs.lanesBusy = 2 })
    expect(s.zones.D.count).toBe(13)
    expect(s.zones.D.waiting).toBe(10)
    expect(s.checkout.queue).toBe(s.zones.D.waiting)
    expect(s.checkout.atCounters).toBe(2)
    expect(s.zones.D.basis).toBe('spill')
  })

  it('zones without a queue have nobody waiting and are read from how full they are', () => {
    const s = seen(quietWorld(), () => {})
    for (const id of ['A', 'B'] as const) {
      expect(s.zones[id].waiting).toBe(0)
      expect(s.zones[id].basis).toBe('fill')
    }
  })

  it('in a running store the waiting count never exceeds the head count it is part of by more than a miscount', () => {
    const w = quietWorld('baseline', 7)
    const buf = createBuffers()
    // The real sensing path, not the kit: the camera may be one head off, the queue length is exact.
    let checked = 0
    for (let step = 0; step < 900 * 4; step++) {
      stepWorld(w)
      if (step % 40 !== 0) continue
      const s = buildSnapshot(w, buf)
      expect(s.zones.D.waiting).toBeLessThanOrEqual(s.zones.D.count + 1)
      expect(s.zones.C.waiting).toBeLessThanOrEqual(s.zones.C.count + 1)
      expect(s.zones.C.waiting).toBe(s.fitting.queue)
      expect(s.zones.D.waiting).toBe(s.checkout.queue)
      checked++
    }
    expect(checked).toBeGreaterThan(80)
  })
})

describe('how long an alert has waited for the manager', () => {
  it('keeps counting while the link is lost, and the decision made afterwards is timed from the alert', () => {
    const w = quietWorld()
    const ill: Observe = (obs, fc) => { CALM(obs, fc); SYMPTOM.pay(obs, fc) }
    seconds(w, 14, ill)
    const raised = openIncident(w, 'pay')
    if (raised === undefined) throw new Error('no walkway alert')
    const raisedAtS = raised.raisedAtS
    // Forty seconds with nothing arriving: the readings age past "lost" and the recommendation is withheld.
    seconds(w, 40, () => {}, false)
    const during = snap(w)
    const held = during.incidents.find((i) => i.id === raised.id)
    if (held === undefined) throw new Error('the alert went away during the outage')
    expect(held.status).toBe('new')
    expect(held.withheld).toBe(true)
    expect(held.raisedAtS).toBe(raisedAtS)
    expect(during.timeS - held.raisedAtS).toBeGreaterThanOrEqual(40)
    decideIncident(w, raised.id, 'watch', null, 'console')
    expect(snap(w).metrics.decisionMedianS).toBeCloseTo(w.timeS - raisedAtS, 6)
  })
})
