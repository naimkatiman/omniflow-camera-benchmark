/**
 * Helpers for the unit tests of the console layer. They drive a real world
 * one simulated second at a time while the test dictates what the console
 * has "observed", so a rule or an incident can be exercised without waiting
 * for the scenario to produce the symptom by itself. Not used by the app.
 */
import type { ForecastSim, ObsSim, RuleKey } from './controlState'
import { stepStore } from './engine'
import { tickIncidents } from './incidents'
import { DT_S } from './params'
import { stepJobs } from './rollout'
import { createWorld } from './setup'
import type { Incident, Policy } from './types'
import { ZONE_A, ZONE_B, type World } from './world'

const STEPS_PER_SECOND = Math.round(1 / DT_S)
/** Enough roll-out slices per second that a scoring asked for in one tick has landed by the next. */
const JOB_SLICES = 400

export function quietWorld(policy: Policy = 'manual', seed = 3): World {
  return createWorld({ seed, policy })
}

/** Worlds whose roll-outs are left exactly as they come out. */
const scoredAsIs = new WeakSet<World>()

/** Marks a world as one whose roll-outs the kit leaves alone (see assumeGain). Returns the same world. */
export function asScored(w: World): World {
  scoredAsIs.add(w)
  return w
}

/** What the kit says the first possible action saves, in symptom seconds. */
const ASSUMED_GAIN_S = 120

/**
 * The store of a unit test is calm: the test only tells the console that there is trouble. Its roll-outs therefore
 * find nothing to gain, and an alert is not raised when nothing beats doing nothing. So the kit also states what
 * the roll-outs found: the first action that can be taken shortens the symptom, and is recommended for it.
 */
function assumeGain(w: World): void {
  if (scoredAsIs.has(w)) return
  for (const set of w.control.scores) {
    if (set === null || set.recommended !== 'no_action') continue
    const first = set.options.find((o) => o.feasible && o.id !== 'no_action')
    if (first === undefined) continue
    for (const o of set.options) if (o !== first) o.blockedS += ASSUMED_GAIN_S
    set.recommended = first.id
    set.compare = 'blockedS'
  }
}

export type Observe = (obs: ObsSim, fc: ForecastSim) => void

/**
 * Advances one simulated second: the store moves, the test writes what the
 * console sees, the incident logic runs. With `fresh` false the readings
 * are left to age, as in an outage.
 */
export function second(w: World, observe: Observe, fresh = true): void {
  for (let i = 0; i < STEPS_PER_SECOND; i++) stepStore(w)
  const { obs, fc } = w.control
  observe(obs, fc)
  if (fresh) obs.capS.fill(w.timeS)
  tickIncidents(w)
  for (let i = 0; i < JOB_SLICES; i++) stepJobs(w)
  assumeGain(w)
}

export function seconds(w: World, n: number, observe: Observe, fresh = true): void {
  for (let i = 0; i < n; i++) second(w, observe, fresh)
}

/** What the console would see with the rule's symptom clearly present, and with it clearly gone. */
export const SYMPTOM: Record<RuleKey, Observe> = {
  pay: (obs) => { obs.spill = 3; obs.payQueue = 11; obs.overlapPct = 60; obs.clearWidthM = 1.1 },
  lane: (obs, fc) => { obs.spill = 0; obs.payQueue = 6; fc.pSpill5 = 0.9 },
  browse: (obs) => { obs.count[ZONE_A] = 28; obs.count[ZONE_B] = 5 },
  fit: (obs) => { obs.fitQueue = 6 },
  enter: (obs, fc) => { obs.inside = 90; fc.store5 = 131; fc.storeHi = 150 },
}

export const CALM: Observe = (obs, fc) => {
  obs.spill = 0
  obs.payQueue = 0
  obs.overlapPct = 0
  obs.clearWidthM = 2.6
  obs.count[ZONE_A] = 8
  obs.count[ZONE_B] = 4
  obs.fitQueue = 0
  obs.inside = 20
  obs.lanesOpen = 2
  fc.lanesNeeded = 1
  fc.pSpill5 = 0
  fc.store5 = 20
  fc.storeHi = 30
}

export function incidentsOf(w: World): Incident[] {
  return w.control.incidents.map((i) => i.pub)
}

export function openIncident(w: World, rule: RuleKey): Incident | undefined {
  const id = w.control.rules.find((r) => r.key === rule)?.incidentId ?? null
  return incidentsOf(w).find((i) => i.id === id)
}
