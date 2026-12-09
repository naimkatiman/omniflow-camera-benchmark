/**
 * The alert rules: what counts as a symptom at each stage of the shopper
 * journey, and for how long it has held. A rule reads only what the console
 * has observed. It never raises on a raw count: a symptom has to stay true
 * for its on-delay, and an incident only closes once the symptom has stayed
 * below a lower clear level for its off-delay.
 *
 * Every threshold comes from RULES in params.ts and is a tunable design
 * starting point, not a sourced value.
 */
import { NODE, ruleIndex, type RuleKey, type RuleSim } from './controlState'
import { payQueueCount } from './checkout'
import { attendantOnDuty } from './fitting'
import { NAV_NODES, STALE_AFTER_S, STORE_CAPACITY, ZONES, type Pt } from './layout'
import { canStreamVideo } from './link'
import { ageOfNode, observedFittingCount } from './observe'
import { RULES, SIGN, STATES } from './params'
import type { AreaId, Confidence, StageId } from './types'
import { ZONE_A, ZONE_B, ZONE_C, type World } from './world'

export interface RuleInfo {
  stage: StageId
  area: AreaId
  /** Short key naming the rule on the incident. */
  name: string
  onS: number
  offS: number
  /** Edge nodes the rule depends on: if any is stale the console cannot see the area. */
  nodes: readonly number[]
  /** Where a member of staff stands to look at the area in person. */
  lookFrom: Pt
}

export const RULE_INFO: Record<RuleKey, RuleInfo> = {
  pay: {
    stage: 'pay', area: 'W', name: `queue_in_walkway_${RULES.pay.onS}s`, onS: RULES.pay.onS, offS: RULES.pay.offS,
    nodes: [NODE.camW, NODE.camD], lookFrom: [8.6, 6.4],
  },
  // The same trouble as 'pay', seen early. If nobody has answered it by the time the queue stands in the walkway,
  // its incident becomes the walkway incident in place (incidents.ts) instead of a second one being raised.
  lane: {
    stage: 'pay', area: 'D', name: 'queue_spill_forecast', onS: RULES.lane.onS, offS: RULES.lane.offS,
    nodes: [NODE.camD, NODE.pos], lookFrom: NAV_NODES.dWest,
  },
  browse: {
    stage: 'browse', area: 'A', name: `zone_a_over_capacity_${RULES.browse.onS}s`, onS: RULES.browse.onS,
    offS: RULES.browse.offS, nodes: [NODE.camA, NODE.camB], lookFrom: NAV_NODES.aCentre,
  },
  fit: {
    stage: 'fit', area: 'C', name: `fitting_queue_${RULES.fit.queueAt}_for_${RULES.fit.onS}s`, onS: RULES.fit.onS,
    offS: RULES.fit.offS, nodes: [NODE.camC, NODE.rooms], lookFrom: NAV_NODES.cLaneE,
  },
  // An early warning: the store may reach its limit within 5 minutes (see RULES.enter), not that it has.
  enter: {
    stage: 'enter', area: 'W', name: 'store_may_reach_capacity_5min', onS: RULES.enter.onS, offS: RULES.enter.offS,
    nodes: [NODE.door], lookFrom: NAV_NODES.walkW,
  },
}

/**
 * The early checkout alert under its second name. The queue forecast (RULE_INFO.lane.name) says the line will reach
 * the walkway. Where the forecast gives that no real chance (a folded line cannot get there at all) but arrivals
 * still outrun the open lanes, the trouble is the wait, and the alert says so.
 */
export const LANES_SHORT_RULE = 'checkout_lanes_short'

/**
 * The name an alert of a rule goes out under. Only the early checkout alert has two. It is the lanes alert when the
 * checkout is short of a lane and neither forecast sees the walkway reached: the chance is under the rule's clear
 * level and the roll-out with nothing done keeps the line out of the walkway. Once it is the lanes alert it stays
 * so until a spill is forecast again (the chance at the rule's level, or a roll-out that blocks the walkway for as
 * long as the walkway rule takes to fire), so an open alert is not renamed back and forth as the chance wobbles.
 */
export function ruleNameOf(w: World, key: RuleKey, current: string | null = null): string {
  const name = RULE_INFO[key].name
  if (key !== 'lane') return name
  const { fc, obs, scores } = w.control
  const rolledS = scores[ruleIndex('lane')]?.options.find((o) => o.id === 'no_action')?.blockedS ?? 0
  if (current === LANES_SHORT_RULE) return fc.pSpill5 >= RULES.lane.at || rolledS >= RULES.pay.onS ? name : LANES_SHORT_RULE
  const short = fc.lanesNeeded > obs.lanesOpen
  return short && fc.pSpill5 < RULES.lane.clearAt && rolledS === 0 ? LANES_SHORT_RULE : name
}

export const STAFF_RULE_NAME = `task_not_accepted_${RULES.staff.acceptWithinS}s`

export interface Symptom {
  /** The rule's condition holds right now. */
  on: boolean
  /** Not yet back below the clear level. Always true while `on` is. */
  still: boolean
  /** People waiting or present, and how much of the area is taken, for the evidence line. */
  waiting: number
  blockedPct: number
  /** How far past the threshold, in people. */
  margin: number
}

/** People in the walkway that count as a spill: the live parameter, never less than one. */
export function spillAt(w: World): number {
  return Math.max(1, w.control.spillThreshold)
}

/** Rooms in reset, and how many of them have sat unchecked for longer than the rule allows. */
function resetRooms(w: World): { all: number; sitting: number } {
  const obs = w.control.obs
  let all = 0
  let sitting = 0
  for (let i = 0; i < obs.rooms.length; i++) {
    if (obs.rooms[i] !== 'r') continue
    all++
    if (w.timeS - obs.roomSinceS[i] >= RULES.fit.resetSitsS) sitting++
  }
  return { all, sitting }
}

const ROOM_IN_B_BELOW = Math.floor(ZONES.B.capacity * RULES.browse.roomInBBelowShare)

/** The state of a rule's symptom as the console sees it. */
export function symptomOf(w: World, key: RuleKey): Symptom {
  const { obs, fc } = w.control
  switch (key) {
    case 'pay': {
      const at = spillAt(w)
      const on = obs.spill >= at
      return {
        on, still: on || obs.spill >= Math.max(1, at - 1), waiting: obs.payQueue, blockedPct: obs.overlapPct,
        margin: obs.spill - at,
      }
    }
    case 'lane': {
      const p = fc.pSpill5
      // A folded line no longer reaches the walkway, but people still wait: arrivals outrunning the open lanes counts too.
      const short = fc.lanesNeeded > obs.lanesOpen
      const ahead = p >= RULES.lane.at || (short && obs.payQueue >= RULES.lane.queueAt)
      // Once the queue stands in the walkway this is no longer a forecast: the walkway rule has it.
      const on = ahead && obs.spill < spillAt(w)
      return {
        on, still: on || p >= RULES.lane.clearAt || (short && obs.payQueue >= RULES.lane.queueClearAt),
        waiting: obs.payQueue, blockedPct: obs.overlapPct,
        margin: p >= (1 + RULES.lane.at) / 2 || obs.payQueue > RULES.lane.queueAt ? 1 : 0,
      }
    }
    case 'browse': {
      const a = obs.count[ZONE_A]
      const cap = ZONES.A.capacity
      const over = a > cap
      // The alert exists to offer zone B: with no room or stock there, or the sign already on, there is nothing to offer.
      const canOffer = obs.count[ZONE_B] < ROOM_IN_B_BELOW && w.sign.stockB > SIGN.minStock && !w.sign.armed
      return {
        on: over && canOffer, still: a > cap - RULES.browse.clearBelowCapacityBy, waiting: a,
        blockedPct: Math.max(0, Math.round((100 * (a - cap)) / cap)), margin: a - cap - 1,
      }
    }
    case 'fit': {
      const reset = resetRooms(w)
      // Whether an attendant is posted is known from the staff app, not from a sensor.
      const hidden = reset.sitting > 0 || !attendantOnDuty(w)
      return {
        on: obs.fitQueue >= RULES.fit.queueAt && hidden, still: obs.fitQueue > RULES.fit.clearAt, waiting: obs.fitQueue,
        blockedPct: Math.round((100 * reset.all) / Math.max(1, obs.rooms.length)), margin: obs.fitQueue - RULES.fit.queueAt,
      }
    }
    case 'enter': {
      const limit = STORE_CAPACITY * RULES.enter.atShare
      // The band widens as the door count ages. On an old count its width is the missing data, not the crowd: then
      // only the forecast itself counts.
      const top = ageOfNode(w, NODE.door) > STALE_AFTER_S ? fc.store5 : Math.max(fc.store5, fc.storeHi)
      return {
        on: top >= limit, still: top >= STORE_CAPACITY * RULES.enter.clearShare, waiting: obs.inside,
        blockedPct: Math.round((100 * obs.inside) / STORE_CAPACITY), margin: Math.floor((fc.store5 - limit) / 5),
      }
    }
  }
}

/**
 * The same question answered by someone standing there, for a floor check:
 * is the symptom really present? Reads the store itself, as a person would.
 */
export function seenOnFloor(w: World, key: RuleKey): boolean {
  switch (key) {
    case 'pay': return w.walkway.spill >= spillAt(w)
    case 'lane': return payQueueCount(w) >= STATES.payBuildingAt
    case 'browse': return w.zones.counts[ZONE_A] > ZONES.A.capacity
    case 'fit': return w.fitting.queue.length >= RULES.fit.queueAt
    case 'enter': return w.shoppers.length >= STORE_CAPACITY * STATES.buildingAt
  }
}

/** True when the newest reading from any node the rule depends on is too old to act on. */
export function areaStale(w: World, key: RuleKey): boolean {
  for (const node of RULE_INFO[key].nodes) if (ageOfNode(w, node) > STALE_AFTER_S) return true
  return false
}

/**
 * True when an alert cannot be verified on live video because readings are stale or the uplink cannot carry even
 * one 2 Mbps camera feed (Poor 4G 0.75 Mbps, Busy Wi-Fi 1 Mbps). Entrance uses a door counter, not a camera.
 */
export function needsFloorVerify(w: World, key: RuleKey): boolean {
  if (areaStale(w, key)) return true
  return key !== 'enter' && !canStreamVideo(w)
}

/**
 * Advances one rule's timers by one sensor tick and returns the symptom.
 * An episode starts when the condition first holds and survives short
 * drop-outs; once an incident is open the episode lasts until the incident
 * ends.
 */
export function tickRule(w: World, rule: RuleSim): Symptom {
  const sym = symptomOf(w, rule.key)
  const now = w.timeS
  if (sym.on) {
    if (rule.onsetS < 0) rule.onsetS = now
    rule.lastTrueS = now
  } else if (rule.onsetS >= 0 && rule.incidentId === null && now - rule.lastTrueS > RULES.graceS) {
    rule.onsetS = -1
  }
  if (sym.still) rule.clearSinceS = -1
  else if (rule.clearSinceS < 0) rule.clearSinceS = now
  return sym
}

/** Seconds the symptom has stayed below its clear level, or 0 while it has not. */
export function clearForS(w: World, rule: RuleSim): number {
  return rule.clearSinceS < 0 ? 0 : w.timeS - rule.clearSinceS
}

/**
 * The confidence word of an alert: a label from data quality and how far
 * and how long the symptom is past its threshold. Never a percentage.
 */
export function confidenceOf(sym: Symptom, sustainedS: number, onS: number, stale: boolean): Confidence {
  if (stale) return 'uncertain'
  return sym.margin >= 1 || sustainedS >= 2 * onS ? 'high' : 'likely'
}

/** Head count or queue length an incident of this rule is followed by: queue length for pay, head count otherwise. */
export function observedMetric(w: World, key: RuleKey): number {
  const obs = w.control.obs
  switch (key) {
    case 'pay':
    case 'lane': return obs.payQueue
    case 'browse': return obs.count[ZONE_A]
    case 'fit': return observedFittingCount(obs)
    case 'enter': return obs.inside
  }
}

/** The same metric read from a store directly, for roll-out worlds. */
export function storeMetric(w: World, key: RuleKey): number {
  switch (key) {
    case 'pay':
    case 'lane': return payQueueCount(w)
    case 'browse': return w.zones.counts[ZONE_A]
    case 'fit': return w.zones.counts[ZONE_C]
    case 'enter': return w.shoppers.length
  }
}
