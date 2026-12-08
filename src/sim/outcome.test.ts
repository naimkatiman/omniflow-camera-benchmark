import { describe, expect, it } from 'vitest'
import { NODE, type RuleKey } from './controlState'
import { decideIncident, replyFromStaff } from './incidents'
import { STORE_CAPACITY } from './layout'
import { bandAround, verdictOf } from './outcome'
import { RULES } from './params'
import { RULE_INFO } from './rules'
import { createStoreSim } from './sim'
import { CALM, SYMPTOM, openIncident, quietWorld, second, seconds, type Observe } from './testKit'
import type { ActionId, Incident } from './types'
import type { World } from './world'

function ill(rule: RuleKey): Observe {
  return (obs, fc) => {
    CALM(obs, fc)
    SYMPTOM[rule](obs, fc)
  }
}

/** Raises a rule's incident, dispatches an action and runs until it is in effect. */
function actioned(rule: RuleKey, action: ActionId): { w: World; inc: Incident } {
  const w = quietWorld()
  seconds(w, RULE_INFO[rule].onS + 2, ill(rule))
  const inc = openIncident(w, rule)
  if (inc === undefined) throw new Error(`no ${rule} incident`)
  decideIncident(w, inc.id, 'dispatch', action, 'console')
  replyFromStaff(w, inc.id, 'accept')
  for (let i = 0; i < 240 && inc.status !== 'actioned'; i++) second(w, ill(rule))
  if (inc.status !== 'actioned') throw new Error('never took effect')
  return { w, inc }
}

describe('the verdict', () => {
  it('worked: fewer symptom seconds after than before', () => {
    expect(verdictOf({ blockedSBefore: 40, blockedSAfter: 0, peakBefore: 12, peakAfter: 12 })).toBe(true)
  })

  it('no change: as many symptom seconds after as before, or more', () => {
    expect(verdictOf({ blockedSBefore: 54, blockedSAfter: 120, peakBefore: 36, peakAfter: 30 })).toBe(false)
    expect(verdictOf({ blockedSBefore: 120, blockedSAfter: 120, peakBefore: 16, peakAfter: 19 })).toBe(false)
  })

  it('with equal symptom seconds the peak decides, and an unchanged peak is no change', () => {
    expect(verdictOf({ blockedSBefore: 0, blockedSAfter: 0, peakBefore: 9, peakAfter: 6 })).toBe(true)
    expect(verdictOf({ blockedSBefore: 0, blockedSAfter: 0, peakBefore: 9, peakAfter: 9 })).toBe(false)
    expect(verdictOf({ blockedSBefore: 120, blockedSAfter: 120, peakBefore: 16, peakAfter: 11 })).toBe(true)
  })
})

describe('a verified outcome is a check, not a timer', () => {
  it('says it worked when the symptom went away after the action', () => {
    const { w, inc } = actioned('pay', 'reorganise_queue')
    seconds(w, RULES.verifyAfterS + 1, CALM)
    expect(inc.outcome).not.toBeNull()
    expect(inc.outcome?.blockedSBefore).toBeGreaterThan(0)
    expect(inc.outcome?.blockedSAfter).toBe(0)
    expect(inc.outcome?.improved).toBe(true)
    const verified = w.control.events.filter((e) => e.type === 'verified')
    expect(verified.length).toBe(1)
    expect(verified[0].payload.improved).toBe(true)
  })

  it('says it did not when the symptom is as bad as before', () => {
    const { w, inc } = actioned('pay', 'open_counter_3')
    seconds(w, RULES.verifyAfterS + 1, ill('pay'))
    expect(inc.status).toBe('verified')
    expect(inc.outcome?.blockedSAfter).toBeGreaterThanOrEqual(inc.outcome?.blockedSBefore ?? Infinity)
    expect(inc.outcome?.improved).toBe(false)
    expect(w.control.events.filter((e) => e.type === 'verified')[0].payload.improved).toBe(false)
  })

  it('judges the fitting rule on its own measure: the queue, not the heads in rooms', () => {
    const { w, inc } = actioned('fit', 'assign_fitting_attendant')
    // The queue is gone, and with an attendant every room is in use: more heads in zone C than before, and that is the point.
    const after: Observe = (obs, fc) => {
      CALM(obs, fc)
      obs.fitQueue = 1
      obs.count[3] = 1
      obs.rooms = 'oooooooo'
    }
    seconds(w, RULES.verifyAfterS + 1, after)
    expect(inc.outcome?.peakBefore).toBe(6)
    expect(inc.outcome?.peakAfter).toBe(1)
    expect(inc.outcome?.improved).toBe(true)
  })

  it('judges the entrance rule on the store forecast, not on the walkway', () => {
    const { w, inc } = actioned('enter', 'prepare_peak')
    // The walkway is blocked all through, which is not what this rule is about; the store forecast has come down.
    const after: Observe = (obs, fc) => {
      CALM(obs, fc)
      obs.clearWidthM = 0
      obs.inside = 70
      fc.store5 = 80
      fc.storeHi = STORE_CAPACITY - 20
    }
    seconds(w, RULES.verifyAfterS + 1, after)
    expect(inc.outcome?.blockedSBefore).toBeGreaterThan(0)
    expect(inc.outcome?.blockedSAfter).toBe(0)
    expect(inc.outcome?.peakBefore).toBe(90)
    expect(inc.outcome?.improved).toBe(true)
  })
})

describe('the band on a forecast receipt', () => {
  const RULE_KEYS: RuleKey[] = ['pay', 'lane', 'browse', 'fit', 'enter']
  const curve = [12, 12.5, 13, 12, 10, 8, 6, 3, 1, 0, 0, 0]

  it.each(RULE_KEYS)('%s: one low and one high value per predicted sample, the prediction between them, never below nothing', (rule) => {
    const w = quietWorld()
    seconds(w, 120, CALM)
    const { lo, hi } = bandAround(w, rule, curve)
    expect(lo.length).toBe(curve.length)
    expect(hi.length).toBe(curve.length)
    for (let i = 0; i < curve.length; i++) {
      expect(lo[i]).toBeGreaterThanOrEqual(0)
      expect(lo[i]).toBeLessThanOrEqual(curve[i])
      expect(hi[i]).toBeGreaterThan(curve[i])
    }
  })

  it('is narrow at the decision and wider the further ahead it looks', () => {
    const w = quietWorld()
    seconds(w, 120, CALM)
    const flat = Array.from({ length: 12 }, () => 20)
    const { lo, hi } = bandAround(w, 'pay', flat)
    const width = flat.map((_, i) => hi[i] - lo[i])
    expect(width[0]).toBeLessThan(2)
    for (let i = 1; i < width.length; i++) expect(width[i]).toBeGreaterThanOrEqual(width[i - 1])
    expect(width[width.length - 1]).toBeGreaterThan(width[0] + 1)
  })

  it('is wider on old data than on fresh', () => {
    const fresh = quietWorld()
    seconds(fresh, 120, CALM)
    const stale = quietWorld()
    seconds(stale, 120, CALM)
    stale.control.obs.capS[NODE.camD] = stale.timeS - 30
    const flat = Array.from({ length: 12 }, () => 20)
    const a = bandAround(fresh, 'pay', flat)
    const b = bandAround(stale, 'pay', flat)
    expect(b.hi[11] - b.lo[11]).toBeGreaterThan(a.hi[11] - a.lo[11])
  })

  it('is frozen on the receipt with the prediction when an action is sent', () => {
    const { inc } = actioned('pay', 'reorganise_queue')
    const r = inc.receipt
    if (r === null) throw new Error('no receipt')
    expect(r.predicted.length).toBeGreaterThan(1)
    expect(r.lo?.length).toBe(r.predicted.length)
    expect(r.hi?.length).toBe(r.predicted.length)
  })

  it('seed 7: the receipt of the walkway alert reaches the snapshot with its band, as copies', () => {
    const sim = createStoreSim({ seed: 7, policy: 'manual', standInPhones: true })
    let id: string | null = null
    for (let t = 1; t <= 1100 && id === null; t++) {
      sim.runTo(t)
      const walkway = sim.snapshot().incidents.find((i) => i.status === 'new' && i.rule === RULE_INFO.pay.name)
      if (walkway !== undefined) {
        sim.decide(walkway.id, 'dispatch', 'reorganise_queue')
        id = walkway.id
      }
    }
    sim.runTo(sim.timeS + 1)
    const first = sim.snapshot().incidents.find((i) => i.id === id)?.receipt
    if (first === null || first === undefined || first.lo === undefined || first.hi === undefined) throw new Error('no band')
    expect(first.lo.length).toBe(first.predicted.length)
    for (let i = 0; i < first.predicted.length; i++) {
      expect(first.lo[i]).toBeLessThanOrEqual(first.predicted[i])
      expect(first.hi[i]).toBeGreaterThanOrEqual(first.predicted[i])
    }
    const own = sim.world.control.incidents.find((i) => i.pub.id === id)?.pub.receipt
    expect(own?.lo).toEqual(first.lo)
    expect(own?.lo).not.toBe(first.lo)
    expect(own?.hi).not.toBe(first.hi)
  }, 60_000)
})
