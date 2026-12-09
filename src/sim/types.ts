/**
 * OmniFlow engine contract.
 *
 * This file is the frozen boundary between the simulation engine (src/sim/**)
 * and everything that draws it (src/scene/**, src/ui/**). The engine is plain
 * TypeScript with no DOM or three.js imports, so it runs unchanged in vitest.
 *
 * Units: metres, seconds, people. Time is simulation time unless a name says
 * "wall". World axes: x runs west to east, z runs north (back of store) to
 * south (shopfront). See layout.ts for the floor plan.
 *
 * Everything the engine produces is synthetic. Views must keep it labelled as
 * simulated (see docs/research-requirements.md).
 */

export type ZoneId = 'A' | 'B' | 'C' | 'D'
/** W is the main walkway (the through-route a queue can obstruct). */
export type AreaId = ZoneId | 'W'
/** The five stages of the shopper journey from the pitch deck. */
export type StageId = 'enter' | 'browse' | 'fit' | 'pay' | 'staff'

/** Crowd state ladder. Never drawn with colour alone: pair with icon and word. */
export type ZoneState = 'clear' | 'building' | 'spilling' | 'blocked'
/** Observation quality. good: fresh. stale: no message for more than 3 s. lost: more than 15 s. */
export type DataQuality = 'good' | 'stale' | 'lost'

/**
 * The one state of a stage. The rail, the zone cards, the 3D pills and the floor borders all show this and nothing
 * else. It is the crowd state of the stage's own place (enter: the store; browse: the worse of zones A and B; fit:
 * the fitting lane; pay: the checkout) and is never 'clear' while the stage has an open alert: an alert that is
 * new, watched, sent, accepted or in effect holds it at 'building' or worse, early warnings included.
 * StoreView.state and ZoneView.state carry the same floor, so enter equals store.state, fit equals zones.C.state,
 * pay equals zones.D.state and browse is the worse of zones.A.state and zones.B.state, always.
 * Staff: 'building' while a task sent to a phone has not been accepted, 'blocked' once it has gone unanswered long
 * enough to come back to the manager (the task_not_accepted alert), 'clear' otherwise.
 */
export interface StageView {
  id: StageId
  state: ZoneState
  /** The open alert the state includes (the oldest, if several), or null. With one set the state is never 'clear'. */
  alertId: string | null
}

export const SHOPPER_PHASES = [
  'entering', 'browsing', 'toFitting', 'fitQueue', 'fitting',
  'toCheckout', 'payQueue', 'paying', 'exiting',
] as const
export type ShopperPhase = (typeof SHOPPER_PHASES)[number]

/** Motion class used by the renderer to tell arriving, waiting and passing apart. */
export const MOTION_WALK = 0
export const MOTION_WAIT = 1
export const MOTION_BLOCKING = 2 // standing inside the walkway through-route

/**
 * Struct-of-arrays view of live shoppers. Arrays are owned by the engine and
 * reused between snapshot() calls: read them, never keep or mutate them.
 * Only indices [0, count) are valid. `id` exists so the renderer can
 * interpolate; it is never shown, logged or exported (no per-person data).
 */
export interface ShopperView {
  count: number
  id: Uint32Array
  x: Float32Array
  z: Float32Array
  heading: Float32Array // radians, 0 faces +z
  speed: Float32Array // m/s
  phase: Uint8Array // index into SHOPPER_PHASES
  motion: Uint8Array // MOTION_*
  zone: Uint8Array // 0 none, 1 A, 2 B, 3 C, 4 D, 5 W
  variant: Uint8Array // 0..7 stable look variant (height, garment tone)
}

export interface ZoneForecast {
  /** Predicted head count 2, 5 and 10 minutes ahead (fluid model on observed rates). */
  h2: number
  h5: number
  h10: number
  /** 10 to 90 percent band for the 5 minute value. Widens when inputs are stale. */
  lo5: number
  hi5: number
}

/**
 * What a zone's crowd state is read from: how full it is (zones A and B), how long its queue is (fitting), or how
 * far its queue has left the zone (checkout). A zone read from its queue can be over its limit and still amber.
 */
export type StateBasis = 'fill' | 'queue' | 'spill'

export interface ZoneView {
  id: ZoneId
  /**
   * Observed head count: what the sensor layer last delivered over the link. Everyone of this zone: the people in
   * its queue (`waiting`) and the people being served (in a fitting room, at a counter) or walking through.
   */
  count: number
  /**
   * Of `count`, the people standing in this zone's queue: the fitting lane for C, the checkout line for D, zero for
   * A and B. The same number as `FittingView.queue` and `CheckoutView.queue`. Label it "waiting", never as the zone
   * count. The engine always sets it; optional only so a hand-built snapshot still type-checks.
   */
  waiting?: number
  /** What `state` is read from. The engine always sets it. */
  basis?: StateBasis
  /** Ground truth in the simulated store. Views show `count`; this is for tests and the honesty panel. */
  trueCount: number
  capacity: number
  state: ZoneState
  quality: DataQuality
  /** Seconds since the newest delivered observation was captured. */
  ageS: number
  areaM2: number
  m2PerPerson: number
  forecast: ZoneForecast
  /** Seconds this zone has spent above capacity so far. */
  overCapS: number
}

export interface StoreView {
  inside: number
  capacity: number
  inPerMin: number
  outPerMin: number
  forecast5: number
  forecastLo: number
  forecastHi: number
  state: ZoneState
  quality: DataQuality
  ageS: number
}

export type RoomState = 'free' | 'occupied' | 'reset' // reset = vacated, not yet verified ready
export interface FittingView {
  rooms: { id: number; state: RoomState; sinceS: number }[]
  free: number
  /** People waiting in the lane beside the rooms. Zone C's `waiting`. */
  queue: number
  /** Rooms in use, as the door sensors report them. With `queue` and anyone walking the lane it makes zone C's count. */
  inRooms?: number
  waitAvgS: number
  attendant: boolean
}

export type CounterState = 'closed' | 'opening' | 'open'
export type QueueLayout = 'line' | 'serpentine'
export interface CheckoutView {
  counters: { id: number; state: CounterState; staffId: string | null; busy: boolean }[]
  /** People waiting in the line, not yet at a counter. Zone D's `waiting`. */
  queue: number
  /** Customers being served at a counter, as the tills report them. Part of zone D's count, not of `queue`. */
  atCounters?: number
  layout: QueueLayout
  /** Current queue polyline, head first, in world metres. */
  path: [number, number][]
  /** People standing inside the walkway through-route. */
  spill: number
  waitAvgS: number
  /** Predicted queue length in 5 minutes with its band, and chance of spilling by then (0..1). */
  q5: number
  q5Lo: number
  q5Hi: number
  pSpill5: number
  lanesOpen: number
  lanesNeeded: number
  arrivalPerMin: number
  servicePerMinPerLane: number
}

export type WalkwayLight = 'green' | 'amber' | 'red'
export interface WalkwayView {
  /** Clear width left for people passing the queue. Green at 2.0 m or more, amber 1.5 to 2.0, red below 1.5. */
  clearWidthM: number
  fullWidthM: number
  blockedPct: number
  light: WalkwayLight
  flowPerMinPerM: number
  /** Total seconds so far in which the walkway was obstructed (red). */
  blockedS: number
}

export type StaffTask = 'floor' | 'fitting' | 'counter1' | 'counter2' | 'counter3' | 'queue_marshal' | 'break'
export type StaffTaskState = 'working' | 'assigned' | 'accepted' | 'moving'
export interface StaffView {
  /** Role id such as S1. Staff are never named. */
  id: string
  x: number
  z: number
  heading: number
  task: StaffTask
  taskState: StaffTaskState
  cashier: boolean
  fitting: boolean
  /** Incident this person is responding to, if any. */
  incidentId: string | null
  /** Remaining walking route to the task, for drawing the dispatch path. */
  route: [number, number][]
}

export interface SignView {
  /** Customer sign in zone A pointing to the same promotion in zone B. */
  active: boolean
  stockB: number
  divertedSoFar: number
}

export type ActionId =
  | 'open_counter_3'
  | 'reorganise_queue'
  | 'redirect_to_b'
  | 'assign_fitting_attendant'
  | 'prepare_peak'
  | 'verify_on_floor'
  | 'no_action'

/**
 * One of the three numbers predicted for every option. blockedS: seconds the rule's symptom holds (the walkway
 * obstructed for the checkout and the entrance, zone A over its limit, a fitting queue of four or more). waitS: the
 * average wait in seconds (checkout wait; fitting wait for the fitting rule). peak: the highest count, in people
 * (checkout queue, people in zone A, fitting queue, people in the store).
 */
export type Measure = 'blockedS' | 'waitS' | 'peak'

/** One candidate response, scored by rolling the engine forward on common random numbers. */
export interface ActionOption {
  id: ActionId
  feasible: boolean
  /** Short machine reason when not feasible, e.g. no_cashier_available, no_stock_in_b, min_coverage. */
  blocker: string | null
  /** Predicted over the next 5 minutes. */
  predicted: { blockedS: number; waitS: number; peak: number }
  staffMoves: number
  recommended: boolean
  /**
   * Why a possible action is predicted to do no better than doing nothing on the number the alert is listed by
   * (Incident.compare), as a short machine reason: line_stays_in_walkway, zone_stays_over_limit, queue_stays_long,
   * wait_no_shorter, peak_no_lower, or none_expected when the symptom is not predicted either way. Null on an
   * option that gains, on one that cannot be taken (see blocker) and on no_action. The engine always sets it; it is
   * optional only so that a hand-made option without it still type-checks.
   */
  noGain?: string | null
}

export type IncidentStatus =
  | 'new' // raised, waiting for the manager
  | 'watching' // manager chose "watch 60 s"
  | 'dispatched' // manager approved an action, staff task sent
  | 'accepted' // a staff member accepted and is on the way
  | 'actioned' // the action is in effect
  | 'verified' // outcome checked against the prediction
  | 'cleared'
  | 'dismissed'

export type Confidence = 'high' | 'likely' | 'uncertain'

export interface Incident {
  id: string
  stage: StageId
  area: AreaId
  status: IncidentStatus
  confidence: Confidence
  /** Which rule fired, as a short key such as queue_in_walkway_10s. */
  rule: string
  raisedAtS: number
  decidedAtS: number | null
  actionedAtS: number | null
  clearedAtS: number | null
  /** Seconds from the obstruction starting to this alert being raised. */
  onsetToAlertS: number
  evidence: { waiting: number; blockedPct: number; sustainedS: number }
  options: ActionOption[]
  /**
   * The predicted number this alert's options are listed and compared by: the one that carries most of the
   * recommendation's gain. On a scored alert with an action recommended, that action's value is lower than doing
   * nothing's. An alert is only raised with such an action: when nothing beats doing nothing, nothing is raised.
   */
  compare: Measure
  chosen: ActionId | null
  staffId: string | null
  /**
   * The person the task is out with has refused it on the phone. True from the refusal until the manager sends the
   * task on or takes it back; the task stays dispatched to the same person meanwhile and nobody can accept it.
   */
  declined: boolean
  /** When data for the area is stale or lost the engine withholds a dispatch recommendation. */
  withheld: boolean
  /**
   * Forecast receipt: the predicted curve frozen at decision time, and the
   * actual curve as it happens. Both sampled every 10 s from decision time.
   * Metric is queue length for pay, head count otherwise. lo and hi are the 10 to 90 percent band of the predicted
   * curve, sample for sample: the spread of people coming and going at the observed rates, widening with time. The
   * engine always sets both, each as long as `predicted`; they are optional only for hand-made receipts.
   */
  receipt: { predicted: number[]; noAction: number[]; actual: number[]; lo?: number[]; hi?: number[] } | null
  /**
   * Filled once verified: 2 minutes before against 2 minutes after the action took effect, on the rule's own measure.
   * blockedS is seconds the rule's symptom held (walkway obstructed for pay, zone A over its limit for browse, a
   * fitting queue of four or more for fit, the entrance warning on for enter); peak is the queue length for pay and
   * fit and the head count otherwise. `improved` is the verdict: fewer symptom seconds after than before, or as many
   * with a lower peak.
   */
  outcome: { blockedSBefore: number; blockedSAfter: number; peakBefore: number; peakAfter: number; improved: boolean } | null
}

export type LinkProfileId = '5g' | '4g' | 'poor4g' | 'wifi' | '5g_trace' | '4g_trace'
export interface LinkProfile {
  id: LinkProfileId
  label: string
  rttMs: number
  jitterMs: number
  lossPct: number
  upMbps: number
  /** Where the numbers come from. Shown next to the profile. */
  provenance: string
  /** When set, src/sim/link.ts replays per-second empirical RTT and uplink samples from src/sim/fiveGTraces.ts. */
  trace?: '5g' | '4g'
}

export interface LinkView {
  profile: LinkProfileId
  /** True while a simulated outage is in progress. */
  down: boolean
  /** Oldest observation age across zones, seconds. */
  ageS: number
  rttMs: number
  /** Current uplink throughput in Mbps (live trace reading on trace profiles, profile setting otherwise). */
  upMbps?: number
  /** Bytes of zone-count messages sent so far, and what continuous video would have sent. */
  bytesSent: number
  bytesVideoEquivalent: number
  messagesSent: number
  messagesLost: number
  backfilling: boolean
}

export interface Metrics {
  served: number
  entered: number
  left: number
  avgPayWaitS: number
  p90PayWaitS: number
  maxPayQueue: number
  walkwayBlockedS: number
  avgFitWaitS: number
  overCapS: number
  staffMoves: number
  alertsRaised: number
  /** Median seconds from alert raised to an explicit decision. */
  decisionMedianS: number
  obstructionToAlertS: number
}

/** Sampled every 10 simulated seconds. All arrays have the same length. */
export interface Series {
  t: number[]
  inside: number[]
  payQueue: number[]
  fitQueue: number[]
  zoneA: number[]
  zoneB: number[]
  blocked: number[] // 1 if the walkway was obstructed during the sample
  backfilled: number[] // 1 if the sample arrived late after an outage
}

export interface SimEvent {
  seq: number
  /** Simulated time the event was captured at the edge, and when it reached the engine. */
  captureS: number
  arriveS: number
  source: string
  type: string
  area: AreaId | 'store'
  payload: Record<string, number | string | boolean>
  simulated: true
}

export interface Snapshot {
  timeS: number
  durationS: number
  seed: number
  policy: Policy
  shoppers: ShopperView
  /** One state per stage: what every surface shows for it. See StageView. */
  stages: Record<StageId, StageView>
  store: StoreView
  zones: Record<ZoneId, ZoneView>
  fitting: FittingView
  checkout: CheckoutView
  walkway: WalkwayView
  staff: StaffView[]
  sign: SignView
  incidents: Incident[]
  link: LinkView
  metrics: Metrics
  series: Series
  /** Heat grid, row-major, HEAT_COLS by HEAT_ROWS (see layout.ts). 0..1 smoothed crowd pressure. */
  heat: Float32Array
  /** Most recent events, newest last (bounded). */
  events: SimEvent[]
  /** Planned arrival rate per minute across the scenario, one value per 30 s, for the timeline. */
  arrivalProfile: number[]
}

/**
 * baseline: fixed staffing, no interventions.
 * omniflow: the engine decides and dispatches by itself after a short human-like delay.
 * manual: alerts wait for decide() from the manager.
 */
export type Policy = 'baseline' | 'omniflow' | 'manual'

export interface SimConfig {
  seed: number
  policy: Policy
  /** Scenario length in simulated seconds. Default 1800. */
  durationS?: number
  link?: LinkProfileId
  /** People standing in the walkway before it counts as a spill. The one live parameter. Default 2. */
  spillThreshold?: number
  /** Multiplies the planned arrival rate. Default 1. */
  demandScale?: number
  /**
   * Under the manual policy: simulated staff answer their own phones (accept a task after a few seconds, mark it
   * ready on arrival) instead of waiting for staffReply(). Default false. Under omniflow staff always answer.
   */
  standInPhones?: boolean
  /**
   * A systematic camera error, for testing how wrong the cameras may be: every head count a camera reports (zone
   * counts, the queues, the people standing in the walkway) is multiplied by this and rounded. 1.4 is a camera that
   * counts 40% high. Default 1, which leaves every reading as it is.
   */
  countScale?: number
  /**
   * A manager who acts late, for testing what the early warning is worth: under the omniflow policy the stand-in
   * manager waits this many seconds more before deciding on each alert, on top of its usual short think. Default 0.
   */
  decideDelayS?: number
}

export type Decision = 'dispatch' | 'watch' | 'dismiss'
/**
 * 'ready' is the staff member's own confirmation that the task is in effect (counter open, attendant on post).
 * It is optional: once the staff member has arrived the engine puts the action into effect by itself after a
 * short grace period, so a run never stalls on a tap that does not come.
 */
/**
 * What a member of staff can answer on the phone. 'decline' is for a task still waiting to be accepted: it goes
 * straight back to the manager as the staff alert, who sends it on or takes it back.
 */
export type StaffReply = 'accept' | 'decline' | 'ready' | 'confirm' | 'not_there' | 'cant_tell'

export interface Sim {
  readonly config: Required<SimConfig>
  readonly timeS: number
  /** Advance by dtS seconds using fixed internal sub-steps. Deterministic for a given seed and call sequence. */
  step(dtS: number): void
  runTo(timeS: number): void
  /**
   * Returns a new top-level object with fresh plain objects for every field
   * except typed arrays (shoppers.*, heat), which are reused between calls.
   * Cheap enough to call once per rendered frame.
   */
  snapshot(): Snapshot
  setPolicy(policy: Policy): void
  decide(incidentId: string, decision: Decision, action?: ActionId): void
  staffReply(incidentId: string, reply: StaffReply): void
  setLink(profile: LinkProfileId): void
  /** Simulate an outage of the uplink for the given number of seconds. */
  dropLink(durationS: number): void
  setSpillThreshold(people: number): void
  /** Hand the staff phones to the simulated staff (true) or hold them for staffReply() (false). Only matters under manual. */
  setStandInPhones(on: boolean): void
  /** Independent deep copy, including the random stream, for what-if roll-outs. */
  clone(): Sim
}

export interface ArmSummary {
  metrics: Metrics
  series: Series
  staffHours: number
}
export interface ComparisonResult {
  seed: number
  baseline: ArmSummary
  omniflow: ArmSummary
}
export interface Spread { median: number; q1: number; q3: number }
export interface MonteCarloResult {
  seeds: number[]
  baseline: { walkwayBlockedS: Spread; avgPayWaitS: Spread; avgFitWaitS: Spread; overCapS: Spread; served: Spread }
  omniflow: { walkwayBlockedS: Spread; avgPayWaitS: Spread; avgFitWaitS: Spread; overCapS: Spread; served: Spread }
}
