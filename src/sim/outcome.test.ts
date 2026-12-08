import { describe, expect, it } from 'vitest'
import type { RuleKey } from './controlState'
import { decideIncident, replyFromStaff } from './incidents'
import { STORE_CAPACITY } from './layout'
import { verdictOf } from './outcome'
import { RULES } from './params'
import { RULE_INFO } from './rules'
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
