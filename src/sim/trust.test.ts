/**
 * An alert has to be worth believing: it is raised only with an action that
 * is predicted to help, its options are listed by the number that action
 * helps on, an option that gains nothing says why, and the alert is named
 * for what is actually wrong.
 *
 * The first block replays the round 3 capture sequence that showed the
 * fault: seed 7, manual, the walkway alert answered with "reorganise queue".
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { ruleIndex, type Scored } from './controlState'
import { RULES } from './params'
import { optionsFromScore } from './incidentStore'
import { compareBy, recommend } from './rollout'
import { LANES_SHORT_RULE, RULE_INFO, ruleNameOf } from './rules'
import { createStoreSim } from './sim'
import { CALM, SYMPTOM, asScored, incidentsOf, openIncident, quietWorld, seconds, type Observe } from './testKit'
import type { ActionId, Incident, Measure, QueueLayout } from './types'

interface Raised {
  atS: number
  incident: Incident
  layout: QueueLayout
  pSpill5: number
}

/** Every alert as it first reached the manager, with the checkout as the console saw it at that moment. */
function replay(seed: number, policy: 'manual' | 'omniflow', untilS: number, answer: ActionId | null): Raised[] {
  const sim = createStoreSim({ seed, policy, standInPhones: true })
  const seen = new Set<string>()
  const raised: Raised[] = []
  let answered = answer === null
  for (let t = 1; t <= untilS; t++) {
    sim.runTo(t)
    const s = sim.snapshot()
    for (const i of s.incidents) {
      if (i.status !== 'new' || i.stage === 'staff') continue
      const key = `${i.id}/${i.rule}`
      if (seen.has(key)) continue
      seen.add(key)
      raised.push({ atS: t, incident: structuredClone(i), layout: s.checkout.layout, pSpill5: s.checkout.pSpill5 })
    }
    if (!answered && answer !== null) {
      const walkway = s.incidents.find((i) => i.status === 'new' && i.rule === RULE_INFO.pay.name)
      if (walkway !== undefined) {
        sim.decide(walkway.id, 'dispatch', answer)
        answered = true
      }
    }
  }
  return raised
}

function option(i: Incident, id: ActionId): Incident['options'][number] {
  const o = i.options.find((x) => x.id === id)
  if (o === undefined) throw new Error(`${i.id} has no option ${id}`)
  return o
}

/** The alert recommends an action, and that action beats doing nothing on the number the options are listed by. */
function expectWorthRaising(r: Raised): void {
  const i = r.incident
  if (i.withheld) return
  const best = i.options.find((o) => o.recommended)
  const label = `${i.rule} at ${r.atS} s`
  expect(best?.id, label).toBeDefined()
  expect(best?.id, label).not.toBe('no_action')
  expect(best?.feasible, label).toBe(true)
  expect(best?.predicted[i.compare], `${label}, listed by ${i.compare}`).toBeLessThan(option(i, 'no_action').predicted[i.compare])
  expect(best?.noGain, label).toBeNull()
}

describe('seed 7, manual: the walkway alert answered with "reorganise queue"', () => {
  let raised: Raised[] = []
  beforeAll(() => {
    raised = replay(7, 'manual', 1260, 'reorganise_queue')
  }, 120_000)

  it('the line is re-laid, and alerts did go out before and after it', () => {
    expect(raised.some((r) => r.incident.rule === RULE_INFO.pay.name)).toBe(true)
    expect(raised.some((r) => r.layout === 'serpentine')).toBe(true)
  })

  it('no forecast of the queue reaching the walkway goes out while the forecast gives it no chance', () => {
    for (const r of raised) {
      if (r.incident.rule !== RULE_INFO.lane.name) continue
      expect(r.pSpill5, `spill forecast raised at ${r.atS} s with the line ${r.layout}`).toBeGreaterThanOrEqual(RULES.lane.clearAt)
      expect(r.layout).toBe('line')
    }
  })

  it('every alert recommends an action that beats doing nothing on the number its options are listed by', () => {
    expect(raised.length).toBeGreaterThanOrEqual(4)
    for (const r of raised) expectWorthRaising(r)
  })

  it('what follows the re-lay is named for what it is: the checkout is short of a lane, and counter 3 shortens the wait', () => {
    const after = raised.find((r) => r.layout === 'serpentine' && r.incident.stage === 'pay')
    expect(after?.incident).toMatchObject({ rule: LANES_SHORT_RULE, stage: 'pay', area: 'D', compare: 'waitS' })
    expect(after?.incident.options.find((o) => o.recommended)?.id).toBe('open_counter_3')
    // Already done: not offered again, and not explained as a failure either.
    expect(after && option(after.incident, 'reorganise_queue')).toMatchObject({ feasible: false, blocker: 'already_active', noGain: null })
  })

  it('every possible action that is no better than doing nothing says why, and every one that is better does not', () => {
    for (const { incident: i, atS } of raised) {
      if (i.withheld) continue
      const none = option(i, 'no_action')
      expect(none.noGain).toBeNull()
      for (const o of i.options) {
        if (o.id === 'no_action') continue
        const label = `${i.rule} at ${atS} s, ${o.id}`
        const gains = o.predicted[i.compare] < none.predicted[i.compare]
        if (!o.feasible || gains) expect(o.noGain, label).toBeNull()
        else expect(typeof o.noGain, label).toBe('string')
        if (o.recommended) expect(o.noGain, label).toBeNull()
      }
    }
  })

  it('the fitting alert is listed by wait, where the attendant helps, not by a queue that stays long either way', () => {
    const fit = raised.find((r) => r.incident.rule === RULE_INFO.fit.name)?.incident
    if (fit === undefined) throw new Error('no fitting alert')
    const attendant = option(fit, 'assign_fitting_attendant')
    const none = option(fit, 'no_action')
    expect(attendant.recommended).toBe(true)
    expect(attendant.predicted[fit.compare]).toBeLessThan(none.predicted[fit.compare])
  })
})

describe.each([7, 104, 110])('seed %i with OmniFlow deciding', (seed) => {
  it('every alert recommends an action that beats doing nothing on the number its options are listed by', () => {
    const raised = replay(seed, 'omniflow', 1800, null)
    expect(raised.length).toBeGreaterThan(0)
    for (const r of raised) expectWorthRaising(r)
  }, 120_000)
})

describe('nothing to gain, nothing raised', () => {
  const ill: Observe = (obs, fc) => {
    CALM(obs, fc)
    SYMPTOM.pay(obs, fc)
  }

  it('a symptom the roll-outs find no answer to raises no alert, however long it lasts', () => {
    // The console is told of a queue in the walkway; the store itself is calm, so no action changes anything.
    const w = asScored(quietWorld())
    seconds(w, RULES.pay.onS + 90, ill)
    expect(w.control.scores.some((s) => s !== null && s.recommended === 'no_action')).toBe(true)
    expect(incidentsOf(w)).toEqual([])
    expect(w.control.alertsRaised).toBe(0)
  })

  it('the same symptom with an action that helps raises at once', () => {
    const w = quietWorld()
    seconds(w, RULES.pay.onS + 2, ill)
    expect(openIncident(w, 'pay')).toMatchObject({ status: 'new', compare: 'blockedS' })
  })
})

describe('the number an alert is listed by', () => {
  const scored = (id: ActionId, blockedS: number, waitS: number, peak: number, feasible = true): Scored => ({
    id, feasible, blocker: feasible ? null : 'no_staff_available', staffMoves: id === 'no_action' ? 0 : 1, blockedS, waitS, peak, curve: [],
  })
  const listedBy = (options: Scored[]): Measure => compareBy(options, recommend(options))

  const reasons = (rule: Parameters<typeof optionsFromScore>[1], options: Scored[]): Record<string, string | null | undefined> => {
    const recommended = recommend(options)
    const shown = optionsFromScore({ atS: 0, options, recommended, compare: compareBy(options, recommended) }, rule)
    return Object.fromEntries(shown.map((o) => [o.id, o.noGain]))
  }

  it('round 3, the walkway alert: "open counter 3" keeps the line in the walkway as long as doing nothing, and says so', () => {
    expect(reasons('pay', [scored('open_counter_3', 300, 72, 14), scored('reorganise_queue', 53, 100, 16), scored('no_action', 300, 90, 16)]))
      .toEqual({ open_counter_3: 'line_stays_in_walkway', reorganise_queue: null, no_action: null })
  })

  it('names the reason by the number the alert is listed by, and gives none for an action that cannot be taken', () => {
    expect(reasons('fit', [scored('assign_fitting_attendant', 300, 135, 10), scored('verify_on_floor', 300, 176, 11), scored('no_action', 300, 176, 11)]))
      .toEqual({ assign_fitting_attendant: null, verify_on_floor: 'wait_no_shorter', no_action: null })
    expect(reasons('browse', [scored('redirect_to_b', 300, 0, 42), scored('verify_on_floor', 300, 0, 53), scored('no_action', 300, 0, 53)]))
      .toMatchObject({ verify_on_floor: 'peak_no_lower' })
    expect(reasons('browse', [scored('redirect_to_b', 120, 0, 42), scored('verify_on_floor', 300, 0, 53), scored('no_action', 300, 0, 53)]))
      .toMatchObject({ verify_on_floor: 'zone_stays_over_limit' })
    expect(reasons('fit', [scored('assign_fitting_attendant', 120, 135, 10), scored('verify_on_floor', 300, 176, 11), scored('no_action', 300, 176, 11)]))
      .toMatchObject({ verify_on_floor: 'queue_stays_long' })
    expect(reasons('pay', [scored('reorganise_queue', 53, 100, 16), scored('open_counter_3', 300, 72, 14, false), scored('no_action', 300, 90, 16)]))
      .toMatchObject({ open_counter_3: null })
  })

  it('is the symptom time when that is where the recommendation gains', () => {
    expect(listedBy([scored('open_counter_3', 300, 72, 14), scored('reorganise_queue', 53, 100, 16), scored('no_action', 300, 90, 16)])).toBe('blockedS')
  })

  it('is the wait when the symptom lasts as long either way', () => {
    expect(listedBy([scored('assign_fitting_attendant', 300, 135, 10), scored('no_action', 300, 176, 11)])).toBe('waitS')
    expect(listedBy([scored('open_counter_3', 0, 89, 16), scored('reorganise_queue', 0, 117, 16, false), scored('no_action', 0, 117, 16)])).toBe('waitS')
  })

  it('is the peak count when only the crowd gets smaller', () => {
    expect(listedBy([scored('redirect_to_b', 300, 0, 42), scored('no_action', 300, 0, 53)])).toBe('peak')
  })

  it('never names a number the recommendation is no better on', () => {
    const options = [scored('prepare_peak', 251, 61, 91), scored('no_action', 257, 86, 91)]
    const by = listedBy(options)
    expect(options[0][by]).toBeLessThan(options[1][by])
  })

  it('stays on the symptom time when nothing is recommended', () => {
    const options = [scored('open_counter_3', 14, 35, 10, false), scored('reorganise_queue', 14, 38, 10), scored('no_action', 14, 35, 10)]
    expect(recommend(options)).toBe('no_action')
    expect(listedBy(options)).toBe('blockedS')
  })
})

describe('the name of the early checkout alert', () => {
  const SPILL = RULE_INFO.lane.name
  /** A world whose console sees the given spill chance, lanes and rolled-out walkway time with nothing done. */
  function seeing(pSpill5: number, lanesOpen: number, lanesNeeded: number, rolledBlockedS: number): ReturnType<typeof quietWorld> {
    const w = quietWorld()
    const { fc, obs, scores } = w.control
    fc.pSpill5 = pSpill5
    fc.lanesNeeded = lanesNeeded
    obs.lanesOpen = lanesOpen
    scores[ruleIndex('lane')] = {
      atS: w.timeS, recommended: 'open_counter_3', compare: 'waitS',
      options: [
        { id: 'open_counter_3', feasible: true, blocker: null, staffMoves: 1, blockedS: 0, waitS: 60, peak: 10, curve: [] },
        { id: 'no_action', feasible: true, blocker: null, staffMoves: 0, blockedS: rolledBlockedS, waitS: 90, peak: 12, curve: [] },
      ],
    }
    return w
  }

  it('is the lanes alert only when the checkout is short of a lane and neither forecast sees the walkway reached', () => {
    expect(ruleNameOf(seeing(0, 2, 3, 0), 'lane')).toBe(LANES_SHORT_RULE)
    expect(ruleNameOf(seeing(0.1, 2, 3, 0), 'lane', SPILL)).toBe(LANES_SHORT_RULE)
    // Lanes keeping up: the alert is only waiting out its clear time, and stays what it was raised as.
    expect(ruleNameOf(seeing(0.1, 2, 2, 0), 'lane', SPILL)).toBe(SPILL)
    // The roll-out with nothing done puts the line in the walkway: that is a spill forecast whatever the chance reads this second.
    expect(ruleNameOf(seeing(0.1, 2, 3, 155), 'lane', SPILL)).toBe(SPILL)
    expect(ruleNameOf(seeing(0.3, 2, 3, 0), 'lane', SPILL)).toBe(SPILL)
    expect(ruleNameOf(seeing(0.6, 2, 3, 0), 'lane')).toBe(SPILL)
  })

  it('once it is the lanes alert, stays so until a spill is forecast again', () => {
    expect(ruleNameOf(seeing(0, 2, 2, 0), 'lane', LANES_SHORT_RULE)).toBe(LANES_SHORT_RULE)
    expect(ruleNameOf(seeing(0.4, 2, 3, 4), 'lane', LANES_SHORT_RULE)).toBe(LANES_SHORT_RULE)
    expect(ruleNameOf(seeing(0.5, 2, 3, 0), 'lane', LANES_SHORT_RULE)).toBe(SPILL)
    expect(ruleNameOf(seeing(0.1, 2, 3, RULES.pay.onS), 'lane', LANES_SHORT_RULE)).toBe(SPILL)
  })

  it('the other rules have one name each', () => {
    for (const key of ['pay', 'browse', 'fit', 'enter'] as const) expect(ruleNameOf(seeing(0, 2, 3, 0), key)).toBe(RULE_INFO[key].name)
  })

  it.each([7, 104])('seed %i, manual, nobody answering: the open alert is not renamed back and forth', (seed) => {
    const sim = createStoreSim({ seed, policy: 'manual', standInPhones: true })
    const names = new Map<string, string[]>()
    for (let t = 1; t <= 1100; t++) {
      sim.runTo(t)
      const s = sim.snapshot()
      for (const i of s.incidents) {
        if (i.stage !== 'pay' || i.status !== 'new') continue
        const seen = names.get(i.id) ?? []
        if (seen[seen.length - 1] === i.rule) continue
        seen.push(i.rule)
        names.set(i.id, seen)
        if (i.rule !== LANES_SHORT_RULE) continue
        expect(s.checkout.lanesNeeded, `${i.id} named for a short checkout at ${t} s`).toBeGreaterThan(s.checkout.lanesOpen)
        expect(s.checkout.pSpill5).toBeLessThan(RULES.lane.clearAt)
      }
    }
    expect(names.size).toBeGreaterThan(0)
    for (const [id, seen] of names) {
      const early = seen.filter((n) => n !== RULE_INFO.pay.name)
      expect(early.length, `${id}: ${seen.join(' > ')}`).toBeLessThanOrEqual(2)
    }
  }, 120_000)
})
