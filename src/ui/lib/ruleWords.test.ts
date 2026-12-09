import { describe, expect, it } from 'vitest'
import { RULES, FORECAST } from '../../sim/params'
import { STORE_CAPACITY, ZONES } from '../../sim/layout'
import { LANES_SHORT_RULE, RULE_INFO, STAFF_RULE_NAME } from '../../sim/rules'
import { ruleWords } from './copy'

const engineRules = [...Object.values(RULE_INFO).map((r) => r.name), LANES_SHORT_RULE, STAFF_RULE_NAME]

describe('ruleWords', () => {
  it('has words for every rule name the engine can raise', () => {
    for (const name of engineRules) expect(ruleWords(name), name).toBeTruthy()
  })

  it('is empty for a name the engine does not use', () => {
    expect(ruleWords('no_such_rule')).toBeNull()
  })

  it('says what each rule tests, with the engine thresholds', () => {
    expect(ruleWords(RULE_INFO.pay.name)).toBe(`Queue in the walkway for ${RULES.pay.onS} s`)
    expect(ruleWords(RULE_INFO.lane.name)).toBe(`Queue forecast to reach the walkway within ${FORECAST.spillHorizonS / 60} min`)
    expect(ruleWords(LANES_SHORT_RULE)).toBe(`Queue of ${RULES.lane.queueAt}+ and too few lanes for ${RULES.lane.onS} s`)
    expect(ruleWords(RULE_INFO.browse.name)).toBe(`Zone A over ${ZONES.A.capacity} for ${RULES.browse.onS} s, room in zone B`)
    expect(ruleWords(RULE_INFO.fit.name)).toBe(`${RULES.fit.queueAt}+ waiting ${RULES.fit.onS} s, a room not reset or no attendant`)
    expect(ruleWords(RULE_INFO.enter.name)).toBe(`Store may reach ${STORE_CAPACITY * RULES.enter.atShare} people within 5 min`)
    expect(ruleWords(STAFF_RULE_NAME)).toBe(`Task not accepted in ${RULES.staff.acceptWithinS} s`)
  })
})
