/**
 * Every tunable number of the simulated store, in one place.
 *
 * Each value says where it comes from:
 *   deck      the OmniFlow pitch deck (zone limits, room and counter counts, pool of 6)
 *   research  docs/research-requirements.md (published values, mostly topic queue-sim)
 *   synthetic a scenario input invented for this demo. Shown to viewers as a synthetic assumption.
 *   design    a design choice of this build, tunable
 *
 * Nothing here is a measurement of a real store.
 */

/** Fixed internal time step, seconds. Results are step-size sensitive, so it never varies between runs (research). */
export const DT_S = 0.25

export const ARRIVALS = {
  /** People per minute before and after the surge (synthetic). */
  basePerMin: 4,
  /**
   * People per minute on the plateau of the surge (synthetic). With the browse time below it fills the store to
   * the mid 80s while about 7 more arrive than leave each minute, so the 5 minute projection crosses the limit of 120.
   */
  peakPerMin: 15,
  /**
   * Rate of the candidate stream the arrivals are thinned from. Fixed, and
   * above any planned rate, so that changing the plan above keeps the same
   * candidates and only accepts more or fewer of them (design).
   */
  envelopePerMin: 20,
  /** The surge ramps up between these two times, holds, then ramps down (synthetic). */
  rampUpStartS: 270,
  plateauStartS: 540,
  plateauEndS: 960,
  rampDownEndS: 1290,
  /** Resolution of the planned profile handed to the timeline (design). */
  profileBinS: 30,
  /** Shoppers already inside when the scenario opens, so the store is not empty at t = 0 (synthetic). */
  initialInside: 16,
} as const

export const SHOPPER = {
  /** Share of shoppers whose first choice is zone A, where the sale is advertised (synthetic). */
  shareA: 0.75,
  /** With the sign on, share of A-bound newcomers who take the same promotion in zone B instead (synthetic). */
  signDivertShare: 0.45,
  /** Share who want to try something on (synthetic). */
  wantsFitShare: 0.17,
  /** Chance of buying after trying on, and without trying on (synthetic). */
  buyAfterFit: 0.8,
  buyNoFit: 0.5,
  /** Free walking speed range, m/s (research: 1.2 to 1.34, Weidmann). */
  freeSpeedMin: 1.2,
  freeSpeedMax: 1.34,
  /** Promotion stock in zone B at the start, items (synthetic). */
  stockB: 60,
} as const

export const BROWSE = {
  /**
   * Total time spent browsing, seconds: gamma with this mean and shape (synthetic). Sale shoppers linger: the
   * longer stay is what holds enough people on the floor for the store, not just one zone, to near its limit.
   */
  meanS: 150,
  shape: 3.2,
  /** A visit is split into stops at different racks of roughly this length (synthetic). */
  stopS: 62,
  maxStops: 4,
  /**
   * How far from a rack face a browsing shopper stands, and the spacing between spots (design). Close enough to the
   * rack that someone can still walk down the middle of an aisle with people browsing on both sides of it.
   */
  standOffM: 0.35,
  spotSpacingM: 0.72,
} as const

export const FITTING = {
  /** Time in a room, seconds: lognormal with this mean and log-sigma (synthetic). */
  meanS: 190,
  sigma: 0.35,
  /** Without an attendant a fitting-trained floor member walks a reset round this often (synthetic). */
  floorRoundEveryS: 230,
  /** Spread of the round interval, as a fraction either side (synthetic). */
  floorRoundJitter: 0.2,
  /** Seconds to check one vacated room and reset it (synthetic). */
  verifyS: 9,
  /** How long the head of the queue takes to notice a room came free without an attendant (synthetic). */
  noticeMinS: 5,
  noticeMaxS: 11,
  /** With an attendant the next shopper is waved straight in (synthetic). */
  attendantNoticeS: 1,
  /** A shopper skips trying on when the queue is at least this long: between min and max by patience (synthetic). */
  balkMin: 9,
  balkMax: 14,
  /** Waits averaged for the live figure on the room display (design). */
  recentWaits: 8,
} as const

export const CHECKOUT = {
  /** Time at a counter, seconds: lognormal with this mean and log-sigma (synthetic). */
  serviceMeanS: 21,
  serviceSigma: 0.4,
  /** Cashier log-in once at the counter, seconds (synthetic; research gives 60 to 120 s for the whole staff arrival delay). */
  loginS: 22,
  /** Seconds a marshal needs on the spot to re-lay the stanchions into the serpentine (synthetic). */
  queueSetupS: 18,
  /** Chance of walking away on seeing the queue: zero up to balkFrom people, rising by balkSlope per person, capped (synthetic). */
  balkFrom: 10,
  balkSlope: 0.07,
  balkCap: 0.6,
  recentWaits: 8,
} as const

export const QUEUE = {
  /** Speed of the shuffle forward, m/s (synthetic). */
  shuffleSpeed: 0.75,
  /** Speed while re-forming into a new layout, m/s (synthetic). */
  reformSpeed: 1.0,
  /** A member does not close in on the one ahead below this gap, metres (design). */
  minGapM: 0.62,
  /** A walker joins once this close to the tail slot, metres (design). */
  joinRadiusM: 0.9,
  /** Joiners aim beside the line first so they do not walk down it, metres (design). */
  approachOffsetM: 0.85,
  /**
   * People a re-lay sends round set off one after another, this many seconds apart, the one nearest the front
   * first: they walk round as the line they were, about a pace and a half apart, and keep their order (design).
   */
  relayStaggerS: 1.5,
} as const

export const MOVE = {
  /** Body radius used for collisions with fixtures, metres (design; the research footprint disc of 0.3 m is used for obstruction). */
  bodyRadiusM: 0.22,
  /** Clearance kept from fixtures when planning a path, metres (design). */
  clearanceM: 0.4,
  /** People closer than this push each other apart, metres (design). */
  separationRadiusM: 0.72,
  separationGain: 1.25,
  /**
   * Two people on the floor never stand or pass closer than this, centre to centre, metres (design). Set by the
   * figure that is drawn: 0.31 to 0.37 m deep and 0.53 to 0.68 m across the arms, so two of them closer than
   * half a metre are drawn touching.
   */
  keepApartM: 0.5,
  /** Someone held up long enough turns sideways and shoulders past at this distance instead, metres (design). */
  squeezeApartM: 0.3,
  /** A walker whose spot is taken by someone standing there stops this close to it and calls the trip done (design). */
  closeEnoughM: 0.9,
  /**
   * Against a knot nobody can leave: for someone who has got nowhere for this long, the people standing in the
   * way step aside, as people in a real crush make room when asked (design).
   */
  giveWayAfterS: 10,
  /** How far a person standing in the way steps aside in one step, metres (design). */
  stepAsideM: 0.1,
  /** Radius in which heads are counted for the local density, metres (design). */
  senseRadiusM: 1.2,
  /** Weidmann speed-density curve (research): v = vf * (1 - exp(-gamma * (1/rho - 1/rhoMax))). */
  weidmannGamma: 1.913,
  weidmannRhoMax: 5.4,
  /** Never slower than this share of free speed, so nobody freezes in a crowd (design). */
  minSpeedShare: 0.18,
  /** Speed share while shouldering past someone standing (design). */
  squeezeShare: 0.3,
  /** Velocity response time, seconds (design). */
  accelTauS: 0.35,
  /** An intermediate waypoint counts as reached inside this radius, metres (design). */
  waypointReachM: 0.45,
  arriveM: 0.12,
  /** Shorter trips skip the aisle graph and go straight, around fixtures (design). */
  directMaxM: 6.5,
  /** Anti-jam: after this long nearly still, a walker stops giving way and shoulders through for a moment (design). */
  stuckAfterS: 3,
  slipForS: 2.5,
  slipSpeedShare: 0.65,
  /** Stationary means slower than this, averaged over about 5 s (research). */
  stationarySpeed: 0.4,
  stationaryTauS: 2.5,
} as const

export const WALK = {
  /** Wall buffer taken off the walkway width, both walls together, metres (research: 0.2 per wall). */
  wallBufferM: 0.4,
  /** A standing person is a disc of this radius (research). */
  discRadiusM: 0.3,
  /** Extra room people leave around a queue (research). */
  lateralBufferM: 0.5,
  /** Leftover gaps narrower than this are unusable (research). */
  minGapM: 0.6,
  /** Rolling window for the passer flow, seconds (research: 60 s rolling flow). */
  flowWindowS: 60,
} as const

export const STAFF = {
  /** Staff walk a little brisker than shoppers, m/s (synthetic). */
  speed: 1.38,
  /** Pocketing the phone after accepting a task, seconds (synthetic). */
  acceptToMoveS: 2,
  /** Seconds spent looking when sent to check an area in person (synthetic). */
  inspectS: 12,
  /** On site and set up, a task waits this long for "ready" on the phone before it takes effect by itself (design, tunable). */
  readyGraceS: 6,
  /** The same pause where nobody is asked: inside a what-if roll-out (synthetic, matches the stand-in phone). */
  readyTypicalS: 3,
} as const

export const HEAT = {
  /** The grid is refreshed once per this many steps (design: once per simulated second). */
  everySteps: 4,
  /** Memory of the heat layer, seconds (design). */
  tauS: 18,
  /** Spatial spread of one person, metres (design). */
  sigmaM: 0.62,
  /**
   * Standing density that reads as 1.0, people per square metre. 1.54 is the
   * Fruin queuing level-of-service D boundary of 0.65 m2 per person (research).
   */
  refDensity: 1.54,
  /** Weight of a person walking at free speed against one standing still (design). */
  movingWeight: 0.22,
} as const

/** Thresholds of the clear, building, spilling, blocked ladder. All design choices, shown as tunable. */
export const STATES = {
  /** Zones A and B and the store, by share of the limit. */
  buildingAt: 0.75,
  spillingAt: 0.95,
  /** Fitting, by queue length. */
  fitBuildingAt: 2,
  fitSpillingAt: 6,
  fitBlockedAt: 10,
  /** Checkout queue length that reads as building. Spilling and blocked follow the walkway. */
  payBuildingAt: 4,
} as const

export const SERIES = {
  /** Sampling period of the run history, seconds (research: 10 s bins). */
  everyS: 10,
} as const

export const SENSE = {
  /** Every edge node reports once per this many seconds (research: about one message per second). */
  everyS: 1,
  /** Size of one zone-count message on the wire, bytes (design: a small JSON envelope). */
  bytesPerMessage: 200,
  /** What one camera node would send as continuous video, megabits per second (synthetic assumption, shown as an estimate). */
  videoMbpsPerCamera: 2,
  /** Chance that a head count is off by one, at an empty zone and per person in view, capped (synthetic). */
  miscountBase: 0.02,
  miscountPerHead: 0.004,
  miscountCap: 0.16,
  /** A node's own confidence in its count falls with the crowd it is counting (synthetic). */
  confidenceFull: 0.98,
  confidenceLossPerHead: 0.004,
  confidenceFloor: 0.6,
} as const

export const LINK = {
  /** Seconds of readings each edge node keeps while the uplink is away. Older readings are overwritten (design). */
  edgeBufferS: 240,
  /** After an outage the buffer drains this many seconds of history per second, behind the live readings (design). */
  backfillSecondsPerS: 8,
} as const

export const FORECAST = {
  /** Memory of the rate estimates, seconds (research: weights times 0.9 every 30 s, about 5 minutes). */
  memoryS: 285,
  /** Weak prior of the Gamma-Poisson rate estimate: this many events over this many minutes (design). */
  priorEvents: 0.5,
  priorMin: 0.25,
  /** Checkout service rate assumed until the point of sale has reported enough payments, per lane per minute (design). */
  servicePriorPerMin: 2.4,
  servicePriorLaneMin: 1.5,
  /** Half-width of a 10 to 90 percent band in standard deviations. */
  bandZ: 1.2816,
  /** The band widens by this share per second of observation age, up to the cap (design). */
  widenPerAgeS: 0.15,
  widenCap: 5,
  /** Spill probability: paths, and the length of one step of a path, seconds (research: Monte Carlo on the fluid model). */
  spillPaths: 64,
  spillStepS: 30,
  spillHorizonS: 300,
  /** A crowd state steps down only after the calmer reading has held this long, seconds (design). */
  stateHoldS: 5,
} as const

/**
 * Alert rules. Every number here is a design starting point, shown as
 * tunable: none is a sourced or validated threshold.
 */
/**
 * How many of the queue must stand in the walkway before the walkway rule counts it, unless a run sets its own
 * (SimConfig.spillThreshold, the twin's "Alert at" control). One person there already narrows the walkway (design).
 */
export const DEFAULT_SPILL_THRESHOLD = 2

export const RULES = {
  /** A symptom that drops out for less than this is still the same episode, seconds. */
  graceS: 3,
  pay: { onS: 10, offS: 30 },
  /**
   * The checkout seen ahead of time: chance of the queue reaching the walkway within 5 minutes at or above `at`
   * (clear below `clearAt`), or a queue of `queueAt` while arrivals outrun the open lanes (clear at `queueClearAt`).
   */
  lane: { at: 0.5, clearAt: 0.25, queueAt: 8, queueClearAt: 5, onS: 25, offS: 60 },
  browse: { onS: 20, offS: 45, clearBelowCapacityBy: 2, roomInBBelowShare: 0.7 },
  /** A vacated room "sits in reset" once nobody has checked it for resetSitsS. */
  fit: { queueAt: 4, clearAt: 2, onS: 30, offS: 45, resetSitsS: 25 },
  /**
   * The entrance warning. It is on once the limit (`atShare` of the store limit) lies inside the 10 to 90 percent
   * band of the 5 minute forecast, that is, once the forecast gives the store at least a 1 in 10 chance of reaching
   * its limit within 5 minutes, and clear once the top of the band is back under `clearShare` of the limit. Waiting
   * for the forecast itself to cross the limit leaves no time to act: in this scenario it gets there at the peak
   * or not at all (seeds 7 and 101 to 110 with nobody acting: never for the 15 s the rule asks). Measured with the
   * band, manual mode: raised in 7 of the 11 seeds, at seed 7 at 812 s with 72 inside, 115 s before the peak of 91;
   * in the other 4 the store peaks at 69 to 79 of 120 and nothing is raised. Design values.
   */
  enter: { onS: 15, offS: 60, atShare: 1, clearShare: 0.92 },
  staff: { acceptWithinS: 60 },
  /** "Watch 60 s" returns the incident to the manager after this long. */
  watchS: 60,
  /** The outcome is checked this long after the action took effect, against the same span before it. */
  verifyAfterS: 120,
  /** A rule whose incident was verified but whose symptom is back may raise again after this long. */
  rearmS: 60,
  /** After "not a problem" the rule stays quiet for this long. */
  dismissQuietS: 180,
  /** A floor verdict of "still there" outranks stale data for this long. */
  floorConfirmHoldsS: 180,
} as const

export const OPTIMISER = {
  /** Every candidate is rolled forward this far, seconds (brief: 5 minutes). */
  horizonS: 300,
  /**
   * Fixed steps of roll-out work done per fixed step of the live store, so a frame never pays for a whole roll-out:
   * more while an alert is waiting for its first scoring, fewer for routine re-scoring (design).
   */
  urgentStepsPerTick: 56,
  stepsPerTick: 24,
  /** Options of an incident still waiting for the manager are scored again this often, seconds. */
  rescoreEveryS: 30,
  /** An alert nobody has touched for this long is re-scored at the slower pace instead (design: roll-outs are not free). */
  rescoreSlowAfterS: 120,
  rescoreSlowEveryS: 120,
  /** Scoring starts this long before a rule's on-delay ends, so the options are ready when the alert is raised. */
  leadS: 15,
  /** A scoring older than this is not shown as the basis of a new alert, seconds. */
  freshForS: 50,
  /** Assumed seconds from alert to decision and from task to acceptance inside a roll-out (synthetic). */
  decideDelayS: 6,
  acceptDelayS: 8,
  /** Cost of an outcome: obstructed seconds, plus these weights on average wait (s) and peak head count or queue (design). */
  waitWeight: 0.5,
  peakWeight: 4,
  /** An action must beat doing nothing by at least this much cost to be recommended (design). */
  minGain: 6,
} as const

/** The stand-ins for the manager and the staff phone under the 'omniflow' policy (synthetic). */
export const POLICY = {
  decideMinS: 4.5,
  decideMaxS: 7.5,
  acceptMinS: 6,
  acceptMaxS: 10,
  /** The stand-in phone marks a task ready this long after it has arrived and finished setting up. */
  readyMinS: 2.5,
  readyMaxS: 3.5,
} as const

/** When demand has fallen, people go back to the floor (deck). Design values. */
export const RELEASE = {
  counterQueueAtMost: 1,
  counterForS: 90,
  marshalQueueAtMost: 4,
  marshalForS: 60,
  attendantQueueAtMost: 0,
  attendantForS: 150,
  /** The customer sign is stood down once zone A has stayed below its clear level this long. */
  signForS: 120,
  /** Whoever holds the door goes back to their post once the entrance warning has stayed clear this long, seconds. */
  doorForS: 90,
} as const

/**
 * The entrance. The deck asks for entry flow to be reviewed "under approved safety procedures" and names none, so
 * the procedure here is an assumption of this build, and the simplest one: nothing is held back below the limit.
 */
export const ENTRY = {
  /**
   * With a member of staff holding the door, newcomers wait outside while the store holds this share of its limit
   * and come in as others leave: one out, one in (assumption; share of the store limit of 120). Nobody waiting
   * outside gives up (assumption).
   */
  holdAtShare: 1,
  /**
   * The door is the first job given up when staff run short: nobody holds it as the last person on the floor.
   * Only with the store itself at this share of its limit does the door come before walking the floor (design).
   */
  doorFirstAtShare: 0.9,
  /** People come through the door at least this far apart, centre to centre, metres (design: a pace, not shoulder to shoulder). */
  spacingM: 0.75,
} as const

export const SIGN = {
  /** The sign pauses itself once zone B is this full and starts again once B is back down to the lower share (design). */
  offAtShareB: 0.85,
  onAgainAtShareB: 0.65,
  /** With this little promotion stock left in B the sign goes off for good (design). */
  minStock: 6,
  /** Seconds a member of staff needs at the sign to switch it (synthetic). */
  switchS: 4,
} as const
