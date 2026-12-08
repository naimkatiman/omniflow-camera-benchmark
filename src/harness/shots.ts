/**
 * The eight judged screen states from cook/SHOTS.md, as data.
 *
 * A shot is a recipe, not a timestamp: it says which state of the store the
 * still must show and lets the engine get there by itself from seed 7. That
 * keeps the stills valid when the engine's timing changes, and a still whose
 * state was never reached is reported as such instead of silently showing
 * something else.
 */
import type { ActionId, Decision, Incident, LinkProfileId, Snapshot, StageId } from '../sim/types'
import type { Panel } from '../state/store'

export const SHOT_IDS = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08'] as const
export type ShotId = (typeof SHOT_IDS)[number]

/** Applied before the run starts, so the whole replay happens under them. */
export interface ShotSettings {
  autopilot: boolean
  compare: boolean
  link: LinkProfileId
}

/** Performed in order once the reach predicate holds. */
export type ShotStep =
  | { kind: 'run'; seconds: number }
  | { kind: 'decide'; stage: StageId; decision: Decision; action?: ActionId }
  | { kind: 'dropLink'; seconds: number }
  | { kind: 'monteCarlo' }

/** Interface state set after the run, just before the frame is taken. */
export interface ShotUi {
  stage: StageId | null
  panel: Panel
  compare: boolean
}

export interface ShotDef {
  id: ShotId
  name: string
  /** Visible interface words allowed in the frame (cook/SHOTS.md). */
  wordBudget: number
  settings: ShotSettings
  /** The store state the still exists to show. Checked once per simulated second. */
  reach: (snap: Snapshot) => boolean
  /** Simulated time by which reach must hold, or the shot is reported as not reached. */
  reachLimitS: number
  steps: ShotStep[]
  /** Final check on the frame's snapshot. Returns what is wrong, or null when the state is as intended. */
  check: (snap: Snapshot) => string | null
  ui: ShotUi
}

/** Far enough into the half hour that both arms have lived through the surge and its tail. */
const COMPARE_AT_S = 1500
const SURGE_LIMIT_S = 1500
/** The pitch deck's entrance frame: 86 of 120 inside and still filling. */
const ENTER_INSIDE_MIN = 80
const ENTER_INSIDE_MAX = 92
const ZONE_B_DIVERTED_MIN = 12
const QUEUE_BEFORE_OUTAGE_MIN = 5

function incidentAt(snap: Snapshot, stage: StageId, status: Incident['status']): Incident | undefined {
  return snap.incidents.find((i) => i.stage === stage && i.status === status)
}

/** The engine first raises the checkout alert as a forecast and escalates it in place once people stand in the walkway. */
const WALKWAY_RULE = 'queue_in_walkway_10s'
/** The judged frames show the line already in the walkway, so the forecast stage of the same incident does not count. */
const newPayIncident = (snap: Snapshot): boolean =>
  snap.incidents.some((i) => i.stage === 'pay' && i.status === 'new' && i.rule === WALKWAY_RULE)
const stillWaitingForManager = (snap: Snapshot): string | null =>
  newPayIncident(snap) ? null : 'pay incident is no longer waiting for the manager'

const MANUAL: ShotSettings = { autopilot: false, compare: false, link: '5g' }
const AUTOPILOT: ShotSettings = { autopilot: true, compare: false, link: '5g' }

export const SHOTS: readonly ShotDef[] = [
  {
    id: 'S01',
    name: 'overview',
    wordBudget: 30,
    settings: MANUAL,
    reach: newPayIncident,
    reachLimitS: SURGE_LIMIT_S,
    steps: [],
    check: stillWaitingForManager,
    ui: { stage: null, panel: null, compare: false },
  },
  {
    id: 'S02',
    name: 'pay',
    wordBudget: 60,
    settings: MANUAL,
    reach: newPayIncident,
    reachLimitS: SURGE_LIMIT_S,
    // The alert is raised with two people past the checkout edge. Thirty seconds on, with the manager still
    // undecided, the spill it warned of is there to see (seven people at seed 7).
    steps: [{ kind: 'run', seconds: 30 }],
    check: stillWaitingForManager,
    ui: { stage: 'pay', panel: null, compare: false },
  },
  {
    id: 'S03',
    name: 'browse',
    wordBudget: 40,
    settings: AUTOPILOT,
    reach: (snap) => snap.sign.active && snap.zones.B.count >= ZONE_B_DIVERTED_MIN,
    reachLimitS: SURGE_LIMIT_S,
    steps: [],
    check: (snap) => (snap.sign.active ? null : 'customer sign is not active'),
    ui: { stage: 'browse', panel: null, compare: false },
  },
  {
    id: 'S04',
    name: 'fit',
    wordBudget: 40,
    settings: AUTOPILOT,
    reach: (snap) => snap.fitting.attendant,
    reachLimitS: SURGE_LIMIT_S,
    // A minute on post, so rooms have cycled and the lane shows the attendant's effect.
    steps: [{ kind: 'run', seconds: 60 }],
    check: (snap) => (snap.fitting.attendant ? null : 'fitting attendant is not on post'),
    ui: { stage: 'fit', panel: null, compare: false },
  },
  {
    id: 'S05',
    name: 'staff',
    wordBudget: 50,
    settings: MANUAL,
    reach: newPayIncident,
    reachLimitS: SURGE_LIMIT_S,
    // Thirty seconds of manager thinking time, the same spill as S02, then the task is caught three seconds after
    // it left for the staff phone.
    steps: [
      { kind: 'run', seconds: 30 },
      { kind: 'decide', stage: 'pay', decision: 'dispatch', action: 'open_counter_3' },
      { kind: 'run', seconds: 3 },
    ],
    check: (snap) => {
      const incident = incidentAt(snap, 'pay', 'dispatched')
      if (!incident) return 'no pay incident in status dispatched'
      if (incident.chosen !== 'open_counter_3') return `dispatched action is ${incident.chosen ?? 'none'}`
      const onTask = snap.staff.find((s) => s.incidentId === incident.id)
      if (!onTask) return 'no staff member carries the task'
      if (onTask.taskState !== 'assigned') return `staff task state is ${onTask.taskState}`
      return onTask.route.length > 0 ? null : 'assigned staff member has no route'
    },
    ui: { stage: 'staff', panel: null, compare: false },
  },
  {
    id: 'S06',
    name: 'compare',
    wordBudget: 50,
    settings: { autopilot: true, compare: true, link: '5g' },
    // Half a second of slack: the engine advances in fixed sub-steps and may land a hair short.
    reach: (snap) => snap.timeS >= COMPARE_AT_S - 0.5,
    reachLimitS: COMPARE_AT_S,
    steps: [{ kind: 'monteCarlo' }],
    check: () => null,
    ui: { stage: null, panel: null, compare: true },
  },
  {
    id: 'S07',
    name: 'link',
    wordBudget: 45,
    settings: MANUAL,
    reach: (snap) => snap.checkout.queue >= QUEUE_BEFORE_OUTAGE_MIN,
    reachLimitS: SURGE_LIMIT_S,
    // Thirty seconds into a two minute outage every zone is past the 15 s "lost" threshold.
    steps: [{ kind: 'dropLink', seconds: 120 }, { kind: 'run', seconds: 30 }],
    check: (snap) => {
      if (!snap.link.down) return 'simulated outage is not in progress'
      return Object.values(snap.zones).some((z) => z.quality === 'lost') ? null : 'no zone has lost its data'
    },
    ui: { stage: null, panel: 'link', compare: false },
  },
  {
    id: 'S08',
    name: 'enter',
    wordBudget: 40,
    settings: MANUAL,
    reach: (snap) =>
      snap.store.inside >= ENTER_INSIDE_MIN && snap.store.inside <= ENTER_INSIDE_MAX && snap.store.inPerMin > snap.store.outPerMin,
    reachLimitS: SURGE_LIMIT_S,
    steps: [],
    check: () => null,
    ui: { stage: 'enter', panel: null, compare: false },
  },
]

export function findShot(id: string | null): ShotDef | null {
  if (!id) return null
  const wanted = id.toUpperCase()
  return SHOTS.find((s) => s.id === wanted) ?? null
}
