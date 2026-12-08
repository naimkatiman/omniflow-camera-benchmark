/**
 * State of everything that sits on top of the simulated store: the edge
 * sensors, the simulated uplink, what the console has observed, the rate
 * estimates and forecasts, the alert rules, incidents and the roll-outs
 * that score their options.
 *
 * All of it is plain data under `world.control`, so it clones with the
 * world. A roll-out clone carries the same shape with `mode: 'rollout'`
 * and nothing in it runs: a what-if store has no console watching it.
 */
import { FITTING_ROOM_COUNT } from './layout'
import type {
  ActionId, AreaId, Incident, LinkProfileId, Policy, SimEvent, StageId, ZoneForecast,
} from './types'
import type { World } from './world'

/** Edge nodes, in the order their readings are sent each second. */
export const NODES = ['cam-A', 'cam-B', 'cam-C', 'cam-D', 'cam-W', 'door-counter', 'room-sensors', 'pos'] as const
export const NODE = { camA: 0, camB: 1, camC: 2, camD: 3, camW: 4, door: 5, rooms: 6, pos: 7 } as const
export const NODE_COUNT = NODES.length
/** Nodes that would otherwise be streaming video: the five ceiling cameras. */
export const CAMERA_NODE_COUNT = 5

/** Cumulative counters as they stood at the previous sensor tick, to report per-second changes. */
export interface SenseSim {
  zoneIn: number[]
  zoneOut: number[]
  entered: number
  left: number
  payJoins: number
  served: number
  passes: number
}

export interface LinkSim {
  seq: number
  /** Sent and still travelling. */
  inflight: SimEvent[]
  /** Kept at the edge while the uplink is away, oldest first. */
  buffer: SimEvent[]
  /** Buffered readings being sent late after the uplink came back, oldest first. */
  backlog: SimEvent[]
  wasDown: boolean
  backfilling: boolean
  bytesSent: number
  messagesSent: number
  messagesLost: number
}

/** The store as the console knows it: the last reading each node delivered. */
export interface ObsSim {
  /** Capture time of the newest delivered reading per node, and how long it travelled. */
  capS: number[]
  lagS: number[]
  /** Head counts by zone number (C is the lane only; W is the walkway). */
  count: number[]
  confidence: number[]
  inside: number
  payQueue: number
  payWaitS: number
  spill: number
  overlapPct: number
  clearWidthM: number
  passPerMin: number
  fitQueue: number
  fitWaitS: number
  /** One letter per fitting room: f free, o occupied, r reset. */
  rooms: string
  /** Capture time at which each room was first seen in its present state. */
  roomSinceS: number[]
  attendant: boolean
  lanesOpen: number
  lanesBusy: number
  /** The walkway was reported obstructed since the last history sample. */
  redSinceSample: boolean
}

/** Exponentially weighted event count and exposure: rate = events / minutes. */
export interface RateEst { events: number; minutes: number }

export interface EstSim {
  zoneIn: RateEst[]
  zoneOut: RateEst[]
  storeIn: RateEst
  storeOut: RateEst
  payJoin: RateEst
  /** Payments per busy lane-minute. */
  payDone: RateEst
}

export interface ForecastSim {
  /** By zone number 1 to 4. Index 0 is unused. */
  zone: ZoneForecast[]
  storeIn: number
  storeOut: number
  store5: number
  storeLo: number
  storeHi: number
  q5: number
  q5Lo: number
  q5Hi: number
  pSpill5: number
  lanesNeeded: number
  payArrivalPerMin: number
  servicePerMinPerLane: number
  /** Crowd state per zone number 1 to 4 and the store at index 0, as an index into the ladder, with hysteresis. */
  state: number[]
  /** Since when the raw reading has been calmer than the shown state, or -1. */
  calmerSinceS: number[]
}

export type RuleKey = 'pay' | 'browse' | 'fit' | 'enter'
export const RULE_KEYS: readonly RuleKey[] = ['pay', 'browse', 'fit', 'enter']

export interface RuleSim {
  key: RuleKey
  /** When the present episode of the symptom began, or -1. */
  onsetS: number
  lastTrueS: number
  /** Since when the symptom has stayed below its clear level, or -1. */
  clearSinceS: number
  quietUntilS: number
  /** The open incident this rule owns, or null. */
  incidentId: string | null
}

/** Outcome of one candidate over the roll-out horizon. */
export interface Scored {
  id: ActionId
  feasible: boolean
  blocker: string | null
  staffMoves: number
  blockedS: number
  waitS: number
  peak: number
  /** The incident's metric every 10 s from the start of the roll-out. */
  curve: number[]
}

export interface ScoreSet {
  atS: number
  options: Scored[]
  recommended: ActionId
}

/** What a roll-out world reports while it runs. */
export interface Probe {
  startBlockedS: number
  symptomS: number
  peak: number
  waitStart: number
  waitSumStart: number
  curve: number[]
  nextSampleS: number
}

export interface Fork {
  action: ActionId
  feasible: boolean
  blocker: string | null
  staffMoves: number
  world: World | null
  probe: Probe | null
  done: boolean
}

/** One scoring of a rule's candidates, advanced a few steps at a time. */
export interface Job {
  rule: RuleKey
  startedS: number
  /** When, inside the roll-out, the action is taken to be decided and accepted. */
  forkAtS: number
  endS: number
  trunk: World | null
  trunkProbe: Probe | null
  forked: boolean
  forks: Fork[]
}

/** An incident as the engine holds it: the public record plus what drives it. */
export interface IncidentSim {
  pub: Incident
  rule: RuleKey | 'staff'
  /** Bumped on every change, so a snapshot can reuse its last copy. */
  rev: number
  /** Observed time the symptom began. */
  onsetS: number
  /** Latest scoring the options came from, or null while withheld. */
  score: ScoreSet | null
  lastScoredS: number
  /** Stand-in manager and staff: when they will act under the 'omniflow' policy, or -1. */
  autoDecideAtS: number
  autoAcceptAtS: number
  dispatchedAtS: number
  watchUntilS: number
  verifyAtS: number
  /** Every member of staff carrying this incident (prepare_peak sends two). */
  staffIds: string[]
  notThere: number
  /** A person on the floor confirmed the symptom: recommendations are not withheld before this time. */
  confirmedUntilS: number
  /** First explicit decision recorded for the median. */
  decisionLogged: boolean
  /** For a staff escalation: the incident whose task was not accepted. */
  parentId: string | null
  escalated: boolean
  receiptFromS: number
  nextActualS: number
}

/** One row per second of the recent past, for the before and after of a verified outcome. */
export interface HistorySim {
  t: number[]
  blockedS: number[]
  overAS: number[]
  fitLongS: number[]
  payQueue: number[]
  zoneA: number[]
  zoneC: number[]
  inside: number[]
  /** Running seconds the fitting queue has been at or above the rule length. */
  fitLongTotalS: number
}

/** Since when each kind of demand has been low, or -1, for sending people back to the floor. */
export interface ReleaseSim {
  counterSinceS: number
  marshalSinceS: number
  attendantSinceS: number
}

export interface ControlSim {
  /** 'live' is the store being watched. 'rollout' is a what-if copy: only the store itself runs. */
  mode: 'live' | 'rollout'
  policy: Policy
  link: LinkProfileId
  /** Simulated time the current uplink outage ends. Not down when in the past. */
  linkDownUntilS: number
  spillThreshold: number
  sense: SenseSim
  net: LinkSim
  obs: ObsSim
  est: EstSim
  fc: ForecastSim
  rules: RuleSim[]
  incidents: IncidentSim[]
  nextIncident: number
  jobs: Job[]
  /** Latest finished scoring per rule, or null. */
  scores: (ScoreSet | null)[]
  hist: HistorySim
  release: ReleaseSim
  /** Most recent events, oldest first, bounded. */
  events: SimEvent[]
  alertsRaised: number
  falseAlerts: number
  /** Seconds from alert to each explicit decision, and from obstruction to each walkway alert. */
  decisionS: number[]
  onsetToAlertS: number[]
}

export interface ScriptedAction { atS: number; action: ActionId; stage: StageId; area: AreaId }

function rate(): RateEst {
  return { events: 0, minutes: 0 }
}

function flat(): ZoneForecast {
  return { h2: 0, h5: 0, h10: 0, lo5: 0, hi5: 0 }
}

export function createControl(policy: Policy, link: LinkProfileId, spillThreshold: number): ControlSim {
  return {
    mode: 'live',
    policy,
    link,
    linkDownUntilS: -1,
    spillThreshold,
    sense: { zoneIn: [0, 0, 0, 0, 0, 0], zoneOut: [0, 0, 0, 0, 0, 0], entered: 0, left: 0, payJoins: 0, served: 0, passes: 0 },
    net: {
      seq: 0, inflight: [], buffer: [], backlog: [], wasDown: false, backfilling: false,
      bytesSent: 0, messagesSent: 0, messagesLost: 0,
    },
    obs: {
      capS: new Array<number>(NODE_COUNT).fill(-1), lagS: new Array<number>(NODE_COUNT).fill(0),
      count: [0, 0, 0, 0, 0, 0], confidence: [1, 1, 1, 1, 1, 1],
      inside: 0, payQueue: 0, payWaitS: 0, spill: 0, overlapPct: 0, clearWidthM: 0, passPerMin: 0,
      fitQueue: 0, fitWaitS: 0, rooms: 'f'.repeat(FITTING_ROOM_COUNT), roomSinceS: new Array<number>(FITTING_ROOM_COUNT).fill(0),
      attendant: false, lanesOpen: 0, lanesBusy: 0, redSinceSample: false,
    },
    est: {
      zoneIn: [rate(), rate(), rate(), rate(), rate(), rate()], zoneOut: [rate(), rate(), rate(), rate(), rate(), rate()],
      storeIn: rate(), storeOut: rate(), payJoin: rate(), payDone: rate(),
    },
    fc: {
      zone: [flat(), flat(), flat(), flat(), flat()],
      storeIn: 0, storeOut: 0, store5: 0, storeLo: 0, storeHi: 0,
      q5: 0, q5Lo: 0, q5Hi: 0, pSpill5: 0, lanesNeeded: 1, payArrivalPerMin: 0, servicePerMinPerLane: 0,
      state: [0, 0, 0, 0, 0], calmerSinceS: [-1, -1, -1, -1, -1],
    },
    rules: RULE_KEYS.map((key) => ({ key, onsetS: -1, lastTrueS: -1, clearSinceS: -1, quietUntilS: -1, incidentId: null })),
    incidents: [],
    nextIncident: 1,
    jobs: [],
    scores: RULE_KEYS.map(() => null),
    hist: { t: [], blockedS: [], overAS: [], fitLongS: [], payQueue: [], zoneA: [], zoneC: [], inside: [], fitLongTotalS: 0 },
    release: { counterSinceS: -1, marshalSinceS: -1, attendantSinceS: -1 },
    events: [],
    alertsRaised: 0,
    falseAlerts: 0,
    decisionS: [],
    onsetToAlertS: [],
  }
}

/** The control block of a roll-out copy: same shape, nothing in it, nothing runs. */
export function rolloutControl(from: ControlSim): ControlSim {
  const c = createControl('baseline', from.link, from.spillThreshold)
  c.mode = 'rollout'
  return c
}

export function ruleIndex(key: RuleKey): number {
  return RULE_KEYS.indexOf(key)
}
