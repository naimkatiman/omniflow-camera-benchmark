import { describe, expect, it } from 'vitest'
import type { RuleKey } from './controlState'
import { decideIncident } from './incidents'
import { RULES } from './params'
import { RULE_INFO } from './rules'
import { createStoreSim } from './sim'
import { buildSnapshot, createBuffers } from './snapshot'
import { STAGE_IDS, stageViews } from './stages'
import { CALM, SYMPTOM, openIncident, quietWorld, second, seconds, type Observe } from './testKit'
import type { Incident, Snapshot, ZoneId, ZoneState } from './types'
import { ZONE_A, ZONE_B, ZONE_D, type World } from './world'

const RANK: Record<ZoneState, number> = { clear: 0, building: 1, spilling: 2, blocked: 3 }
const OPEN: readonly Incident['status'][] = ['new', 'watching', 'dispatched', 'accepted', 'actioned']

function ill(rule: RuleKey): Observe {
  return (obs, fc) => {
    CALM(obs, fc)
    SYMPTOM[rule](obs, fc)
  }
}

function snap(w: World): Snapshot {
  return buildSnapshot(w, createBuffers())
}

/** A world with the rule's alert open while the crowd ladder itself still reads clear everywhere. */
function alerted(rule: RuleKey): { w: World; inc: Incident } {
  const w = quietWorld()
  seconds(w, RULE_INFO[rule].onS + 2, ill(rule))
  const inc = openIncident(w, rule)
  if (inc === undefined) throw new Error(`no ${rule} incident`)
  return { w, inc }
}

const plain = (states: Partial<Record<ZoneId | 'store', ZoneState>>): Parameters<typeof stageViews> => [
  { state: states.store ?? 'clear' },
  {
    A: { state: states.A ?? 'clear' }, B: { state: states.B ?? 'clear' }, C: { state: states.C ?? 'clear' },
    D: { state: states.D ?? 'clear' },
  },
  [],
]

describe('one state per stage', () => {
  it('a quiet store is clear at all five stages, with no alert', () => {
    const s = snap(quietWorld())
    expect(Object.keys(s.stages)).toEqual([...STAGE_IDS])
    for (const id of STAGE_IDS) expect(s.stages[id]).toEqual({ id, state: 'clear', alertId: null })
  })

  it('each stage reads its own place: the store, the worse of zones A and B, the fitting lane, the checkout', () => {
    const v = stageViews(...plain({ store: 'building', A: 'spilling', B: 'blocked', C: 'building', D: 'spilling' }))
    expect([v.enter.state, v.browse.state, v.fit.state, v.pay.state, v.staff.state])
      .toEqual(['building', 'blocked', 'building', 'spilling', 'clear'])
    expect(stageViews(...plain({ A: 'building' })).browse.state).toBe('building')
  })

  it.each(['enter', 'browse', 'fit', 'pay', 'lane'] as const)('an open %s alert holds its stage at building or worse', (rule) => {
    const { w, inc } = alerted(rule)
    // The ladder has seen nothing: without the alert every place would read clear.
    expect(w.control.fc.state).toEqual([0, 0, 0, 0, 0])
    const s = snap(w)
    const stage = RULE_INFO[rule].stage
    expect(s.stages[stage]).toEqual({ id: stage, state: 'building', alertId: inc.id })
    for (const other of STAGE_IDS) if (other !== stage) expect(s.stages[other].state).toBe('clear')
  })

  it('the place the alert is about shows the same state as its stage, and the zone next door is left alone', () => {
    expect(snap(alerted('enter').w).store.state).toBe('building')
    expect(snap(alerted('fit').w).zones.C.state).toBe('building')
    expect(snap(alerted('pay').w).zones.D.state).toBe('building')
    expect(snap(alerted('lane').w).zones.D.state).toBe('building')
    const browse = snap(alerted('browse').w)
    expect(browse.zones.A.state).toBe('building')
    expect(browse.zones.B.state).toBe('clear')
  })

  it('an alert never lowers a state the crowd has already raised', () => {
    const { w } = alerted('pay')
    w.control.fc.state[ZONE_D] = 3
    w.control.fc.state[ZONE_A] = 2
    w.control.fc.state[ZONE_B] = 1
    const s = snap(w)
    expect(s.stages.pay.state).toBe('blocked')
    expect(s.zones.D.state).toBe('blocked')
    expect(s.stages.browse.state).toBe('spilling')
  })

  it('the floor lasts as long as the alert is open: watched, sent, in effect; gone once dismissed', () => {
    const { w, inc } = alerted('pay')
    decideIncident(w, inc.id, 'watch', null, 'console')
    expect(snap(w).stages.pay).toMatchObject({ state: 'building', alertId: inc.id })
    seconds(w, RULES.watchS + 2, ill('pay'))
    decideIncident(w, inc.id, 'dispatch', 'reorganise_queue', 'console')
    expect(openIncident(w, 'pay')?.status).toBe('dispatched')
    expect(snap(w).stages.pay).toMatchObject({ state: 'building', alertId: inc.id })
    const other = alerted('fit')
    decideIncident(other.w, other.inc.id, 'dismiss', null, 'console')
    expect(snap(other.w).stages.fit).toEqual({ id: 'fit', state: 'clear', alertId: null })
  })

  it('staff: building while a task waits on a phone, blocked once it has gone unanswered, clear again when accepted', () => {
    const { w, inc } = alerted('pay')
    expect(snap(w).stages.staff.state).toBe('clear')
    decideIncident(w, inc.id, 'dispatch', 'reorganise_queue', 'console')
    expect(snap(w).stages.staff).toEqual({ id: 'staff', state: 'building', alertId: inc.id })
    seconds(w, RULES.staff.acceptWithinS + 2, ill('pay'))
    const late = w.control.incidents.find((i) => i.rule === 'staff')
    expect(late?.pub.status).toBe('new')
    expect(snap(w).stages.staff).toEqual({ id: 'staff', state: 'blocked', alertId: late?.pub.id })
    w.control.standInPhones = true
    for (let i = 0; i < 30 && openIncident(w, 'pay')?.status === 'dispatched'; i++) second(w, ill('pay'))
    expect(openIncident(w, 'pay')?.status).not.toBe('dispatched')
    second(w, ill('pay'))
    expect(snap(w).stages.staff).toEqual({ id: 'staff', state: 'clear', alertId: null })
  })
})

describe('seed 7, manual, through the surge', () => {
  it('no stage is ever clear with an open alert, and every surface that reads a place reads the stage state', () => {
    const sim = createStoreSim({ seed: 7, policy: 'manual', standInPhones: true })
    let alertedSeconds = 0
    let dispatched = false
    for (let t = 1; t <= 1200; t++) {
      sim.runTo(t)
      const s = sim.snapshot()
      if (!dispatched) {
        const walkway = s.incidents.find((i) => i.stage === 'pay' && i.status === 'new' && i.rule === RULE_INFO.pay.name)
        if (walkway !== undefined) {
          sim.decide(walkway.id, 'dispatch', 'reorganise_queue')
          dispatched = true
        }
      }
      for (const i of s.incidents) {
        if (!OPEN.includes(i.status)) continue
        alertedSeconds++
        expect(s.stages[i.stage].state, `${i.stage} at ${t} s with ${i.id} ${i.status}`).not.toBe('clear')
        expect(s.stages[i.stage].alertId, `${i.stage} at ${t} s`).not.toBeNull()
      }
      expect(s.stages.enter.state).toBe(s.store.state)
      expect(s.stages.fit.state).toBe(s.zones.C.state)
      expect(s.stages.pay.state).toBe(s.zones.D.state)
      expect(RANK[s.stages.browse.state]).toBe(Math.max(RANK[s.zones.A.state], RANK[s.zones.B.state]))
    }
    expect(dispatched).toBe(true)
    expect(alertedSeconds).toBeGreaterThan(300)
  }, 240_000)
})
