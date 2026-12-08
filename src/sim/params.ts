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
  /** People per minute on the plateau of the surge (synthetic). */
  peakPerMin: 14,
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
  /** Total time spent browsing, seconds: gamma with this mean and shape (synthetic). */
  meanS: 115,
  shape: 3.2,
  /** A visit is split into stops at different racks of roughly this length (synthetic). */
  stopS: 62,
  maxStops: 4,
  /** How far from a rack face a browsing shopper stands, and the spacing between spots (design). */
  standOffM: 0.45,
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
  serviceMeanS: 23,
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
  /** Window for the observed arrival and service rates, seconds (design). */
  rateWindowS: 120,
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
} as const

export const MOVE = {
  /** Body radius used for collisions with fixtures, metres (design; the research footprint disc of 0.3 m is used for obstruction). */
  bodyRadiusM: 0.22,
  /** Clearance kept from fixtures when planning a path, metres (design). */
  clearanceM: 0.4,
  /** People closer than this push each other apart, metres (design). */
  separationRadiusM: 0.72,
  separationGain: 1.25,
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
  /** Anti-jam: after this long nearly still, a walker slips through the crowd for a moment (design). */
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
  /** Window for the entrance in and out rates, seconds (design). */
  rateWindowS: 60,
} as const
