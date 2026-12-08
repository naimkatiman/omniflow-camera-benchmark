import { describe, expect, it } from 'vitest'
import { NODE, RULE_KEYS, type RuleKey } from './controlState'
import { STORE_CAPACITY, ZONES } from './layout'
import { RULES } from './params'
import { RULE_INFO, areaStale, confidenceOf, spillAt, symptomOf, tickRule } from './rules'
import { CALM, SYMPTOM, incidentsOf, openIncident, quietWorld, second, seconds, type Observe } from './testKit'
import { ZONE_A, ZONE_B } from './world'

function ill(rule: RuleKey): Observe {
  return (obs, fc) => {
    CALM(obs, fc)
    SYMPTOM[rule](obs, fc)
  }
}

describe('what counts as a symptom', () => {
  it('pay: queue members standing in the walkway at or above the live threshold', () => {
    const w = quietWorld()
    w.control.obs.spill = 1
    expect(symptomOf(w, 'pay').on).toBe(false)
    w.control.obs.spill = 2
    expect(symptomOf(w, 'pay').on).toBe(true)
    w.control.spillThreshold = 4
    expect(symptomOf(w, 'pay').on).toBe(false)
    w.control.spillThreshold = 0
    expect(spillAt(w)).toBe(1)
  })

  it('pay: keeps the episode alive one person below the threshold', () => {
    const w = quietWorld()
    w.control.obs.spill = 1
    const s = symptomOf(w, 'pay')
    expect(s.on).toBe(false)
    expect(s.still).toBe(true)
    w.control.obs.spill = 0
    expect(symptomOf(w, 'pay').still).toBe(false)
  })

  it('lane: the queue forecast to reach the walkway, before it has', () => {
    const w = quietWorld()
    w.control.fc.pSpill5 = RULES.lane.at
    expect(symptomOf(w, 'lane').on).toBe(true)
    w.control.fc.pSpill5 = RULES.lane.at - 0.01
    expect(symptomOf(w, 'lane').on).toBe(false)
    expect(symptomOf(w, 'lane').still).toBe(true)
    // Once it is standing there the walkway rule owns it.
    w.control.fc.pSpill5 = 1
    w.control.obs.spill = 2
    expect(symptomOf(w, 'lane').on).toBe(false)
  })

  it('lane: also a long queue while arrivals outrun the open lanes, wherever the line is laid', () => {
    const w = quietWorld()
    const { obs, fc } = w.control
    fc.pSpill5 = 0
    obs.lanesOpen = 2
    fc.lanesNeeded = 3
    obs.payQueue = RULES.lane.queueAt - 1
    expect(symptomOf(w, 'lane').on).toBe(false)
    obs.payQueue = RULES.lane.queueAt
    expect(symptomOf(w, 'lane').on).toBe(true)
    // Enough lanes for the arrivals: a long queue alone is on its way down.
    fc.lanesNeeded = 2
    expect(symptomOf(w, 'lane').on).toBe(false)
    expect(symptomOf(w, 'lane').still).toBe(false)
    fc.lanesNeeded = 3
    obs.payQueue = RULES.lane.queueClearAt
    expect(symptomOf(w, 'lane')).toMatchObject({ on: false, still: true })
    obs.payQueue = RULES.lane.queueClearAt - 1
    expect(symptomOf(w, 'lane').still).toBe(false)
  })

  it('browse: zone A over its limit while zone B has room and stock and the sign is not out', () => {
    const w = quietWorld()
    const { obs } = w.control
    obs.count[ZONE_A] = ZONES.A.capacity + 1
    obs.count[ZONE_B] = 5
    expect(symptomOf(w, 'browse').on).toBe(true)
    obs.count[ZONE_A] = ZONES.A.capacity
    expect(symptomOf(w, 'browse').on).toBe(false)
    obs.count[ZONE_A] = ZONES.A.capacity + 4
    obs.count[ZONE_B] = ZONES.B.capacity
    expect(symptomOf(w, 'browse').on).toBe(false)
    obs.count[ZONE_B] = 5
    w.sign.stockB = 2
    expect(symptomOf(w, 'browse').on).toBe(false)
    w.sign.stockB = 40
    w.sign.armed = true
    expect(symptomOf(w, 'browse').on).toBe(false)
    expect(symptomOf(w, 'browse').still).toBe(true)
  })

  it('fit: a queue of four while nobody is posted, or while a vacated room sits unchecked', () => {
    const w = quietWorld()
    const { obs } = w.control
    obs.fitQueue = RULES.fit.queueAt - 1
    expect(symptomOf(w, 'fit').on).toBe(false)
    obs.fitQueue = RULES.fit.queueAt
    expect(symptomOf(w, 'fit').on).toBe(true)
    // With an attendant on post the queue alone is not the symptom.
    const attendant = w.staff.find((s) => s.fitting)
    if (!attendant) throw new Error('no fitting-trained staff')
    attendant.task = 'fitting'
    expect(symptomOf(w, 'fit').on).toBe(false)
    // A room that has just been vacated is the attendant's next job, not a symptom yet.
    obs.rooms = 'r' + obs.rooms.slice(1)
    obs.roomSinceS[0] = w.timeS
    expect(symptomOf(w, 'fit').on).toBe(false)
    obs.roomSinceS[0] = w.timeS - RULES.fit.resetSitsS
    expect(symptomOf(w, 'fit').on).toBe(true)
  })

  it('enter: the limit inside the five minute forecast band, before the forecast itself gets there', () => {
    const w = quietWorld()
    const fc = w.control.fc
    // The forecast says 104 of 120: on its own no warning. Its 10 to 90 percent band decides.
    fc.store5 = STORE_CAPACITY - 16
    fc.storeHi = STORE_CAPACITY - 1
    expect(symptomOf(w, 'enter').on).toBe(false)
    fc.storeHi = STORE_CAPACITY
    expect(symptomOf(w, 'enter').on).toBe(true)
    fc.storeHi = STORE_CAPACITY * RULES.enter.clearShare
    expect(symptomOf(w, 'enter').on).toBe(false)
    expect(symptomOf(w, 'enter').still).toBe(true)
    fc.storeHi = STORE_CAPACITY * RULES.enter.clearShare - 1
    expect(symptomOf(w, 'enter').still).toBe(false)
  })

  it('enter: a band that is wide only because the door count is old starts nothing', () => {
    const w = quietWorld()
    const { fc, obs } = w.control
    fc.store5 = STORE_CAPACITY - 30
    fc.storeHi = STORE_CAPACITY + 40
    expect(symptomOf(w, 'enter').on).toBe(true)
    // The same band read ten seconds after the last door count: its width is the missing data, not the crowd.
    w.timeS = 10
    obs.capS[NODE.door] = 0
    expect(symptomOf(w, 'enter').on).toBe(false)
    // The forecast itself at the limit still counts, whatever the age of the data.
    fc.store5 = STORE_CAPACITY
    expect(symptomOf(w, 'enter').on).toBe(true)
  })
})

describe('rule timers', () => {
  it('start an episode when the symptom appears and bridge a short drop-out', () => {
    const w = quietWorld()
    const rule = w.control.rules[0]
    w.control.obs.spill = 3
    w.timeS = 100
    tickRule(w, rule)
    expect(rule.onsetS).toBe(100)
    w.control.obs.spill = 0
    w.timeS = 100 + RULES.graceS
    tickRule(w, rule)
    expect(rule.onsetS).toBe(100)
    w.timeS = 100 + RULES.graceS + 1
    tickRule(w, rule)
    expect(rule.onsetS).toBe(-1)
  })

  it('count how long the symptom has stayed below its clear level', () => {
    const w = quietWorld()
    const rule = w.control.rules[0]
    w.control.obs.spill = 0
    w.timeS = 50
    tickRule(w, rule)
    expect(rule.clearSinceS).toBe(50)
    w.control.obs.spill = 1
    w.timeS = 60
    tickRule(w, rule)
    expect(rule.clearSinceS).toBe(-1)
  })
})

describe('stale data and the confidence word', () => {
  it('calls an area stale when any node it depends on is older than three seconds', () => {
    const w = quietWorld()
    w.timeS = 10
    w.control.obs.capS.fill(10)
    expect(areaStale(w, 'pay')).toBe(false)
    w.control.obs.capS.fill(6)
    expect(areaStale(w, 'pay')).toBe(true)
  })

  it('is a word from data quality and distance past the threshold, never a number', () => {
    const base = { on: true, still: true, waiting: 9, blockedPct: 40 }
    expect(confidenceOf({ ...base, margin: 0 }, 10, 10, false)).toBe('likely')
    expect(confidenceOf({ ...base, margin: 1 }, 10, 10, false)).toBe('high')
    expect(confidenceOf({ ...base, margin: 0 }, 20, 10, false)).toBe('high')
    expect(confidenceOf({ ...base, margin: 3 }, 60, 10, true)).toBe('uncertain')
  })
})

describe.each(RULE_KEYS.map((key) => [key] as const))('the %s rule end to end', (key) => {
  const info = RULE_INFO[key]

  it('raises only after its on-delay', () => {
    const w = quietWorld()
    seconds(w, 5, CALM)
    seconds(w, info.onS - 1, ill(key))
    expect(openIncident(w, key)).toBeUndefined()
    // The on-delay ends on the next reading; one more second is allowed for the scoring to land.
    seconds(w, 2, ill(key))
    const inc = openIncident(w, key)
    expect(inc).toBeDefined()
    expect(inc?.status).toBe('new')
    expect(inc?.stage).toBe(info.stage)
    expect(inc?.area).toBe(info.area)
    expect(inc?.rule).toBe(info.name)
    expect(inc?.evidence.sustainedS).toBeGreaterThanOrEqual(info.onS)
    expect(inc?.onsetToAlertS).toBeGreaterThanOrEqual(info.onS)
    expect(inc?.onsetToAlertS).toBeLessThanOrEqual(info.onS + 1)
    expect(inc?.options.filter((o) => o.recommended).length).toBe(1)
    expect(inc?.options[inc.options.length - 1].id).toBe('no_action')
  })

  it('does not raise on a symptom shorter than the on-delay', () => {
    const w = quietWorld()
    seconds(w, Math.max(1, info.onS - 2), ill(key))
    seconds(w, info.onS + 10, CALM)
    expect(incidentsOf(w).length).toBe(0)
    expect(w.control.alertsRaised).toBe(0)
  })

  it('clears only after its off-delay', () => {
    const w = quietWorld()
    seconds(w, info.onS + 2, ill(key))
    const id = openIncident(w, key)?.id
    expect(id).toBeDefined()
    seconds(w, info.offS - 1, CALM)
    expect(incidentsOf(w).find((i) => i.id === id)?.status).toBe('new')
    seconds(w, 2, CALM)
    const cleared = incidentsOf(w).find((i) => i.id === id)
    expect(cleared?.status).toBe('cleared')
    expect(cleared?.clearedAtS).not.toBeNull()
    expect(openIncident(w, key)).toBeUndefined()
  })

  it('keeps one incident through a brief drop-out instead of raising a second', () => {
    const w = quietWorld()
    seconds(w, info.onS + 2, ill(key))
    seconds(w, 5, CALM)
    seconds(w, info.onS + 5, ill(key))
    expect(incidentsOf(w).filter((i) => i.rule === info.name).length).toBe(1)
    expect(openIncident(w, key)?.status).toBe('new')
  })
})

describe('the staff rule', () => {
  it('escalates a dispatched task nobody accepted within the limit, and stands down once it is accepted', async () => {
    const { decideIncident, replyFromStaff } = await import('./incidents')
    const w = quietWorld()
    seconds(w, RULES.pay.onS + 2, ill('pay'))
    const pay = openIncident(w, 'pay')
    if (!pay) throw new Error('no pay incident')
    decideIncident(w, pay.id, 'dispatch', 'open_counter_3', 'console')
    seconds(w, RULES.staff.acceptWithinS - 1, ill('pay'))
    expect(incidentsOf(w).some((i) => i.stage === 'staff')).toBe(false)
    second(w, ill('pay'))
    second(w, ill('pay'))
    const esc = incidentsOf(w).find((i) => i.stage === 'staff')
    expect(esc?.status).toBe('new')
    expect(esc?.area).toBe(pay.area)
    expect(esc?.options.find((o) => o.recommended)?.id).toBe('open_counter_3')
    replyFromStaff(w, pay.id, 'accept')
    second(w, ill('pay'))
    expect(incidentsOf(w).find((i) => i.stage === 'staff')?.status).toBe('cleared')
  })
})
