/**
 * The shopper journey between facilities: who a shopper is (drawn once at
 * the door), browsing from rack to rack, and the decisions after browsing
 * and after trying on. The fitting and checkout modules take over where a
 * shopper reaches their queue.
 */
import { ENTRANCE, EXIT, MARSHAL_POINT, QUEUE_PATH_LINE, type Pt } from './layout'
import { navFor } from './nav'
import { BROWSE, CHECKOUT, FITTING, MOVE, SHOPPER, WALK } from './params'
import { fitJoinPoint, payJoinPoint } from './queues'
import { STREAM, rand, randGamma, randLogNormal } from './rng'
import { SPOTS, pickSpot } from './spots'
import { PH, SUB_DWELL, SUB_WALK, ZONE_A, ZONE_B, type Shopper, type World } from './world'

/** Shoppers stand this far inside the shopfront line when they appear and when they are gone. */
const DOOR_INSET_M = 0.3
/** Free width of a door opening that people actually use, as a share of its width. */
const DOOR_USE = 0.7

const LINE_X = QUEUE_PATH_LINE[0][0]
/** How far from the line's centre a person passing it walks: their body, the standing disc, a little air. */
const LINE_KEEP_M = MOVE.bodyRadiusM + WALK.discRadiusM + 0.15

const tmp: Pt = [0, 0]

function setPath(s: Shopper, pts: Pt[]): void {
  s.path = pts
  const end = pts[pts.length - 1]
  s.goalX = end[0]
  s.goalZ = end[1]
}

/** Plans the walk to a point through the store as it stands now, stanchions included. */
function walkTo(w: World, s: Shopper, x: number, z: number): void {
  setPath(s, navFor(w.checkout.layout).route([s.x, s.z], [x, z]))
}

/**
 * Creates a shopper standing in the entrance. Everything personal is drawn
 * here, in a fixed order, from the traits and service streams, so shopper
 * number k is the same person in every arm of a same-seed comparison. Only
 * the sign can change which zone they head for.
 */
export function createShopper(w: World): Shopper {
  const r = w.rng
  const zoneU = rand(r, STREAM.traits)
  const divertU = rand(r, STREAM.traits)
  const fitU = rand(r, STREAM.traits)
  const buyU = rand(r, STREAM.traits)
  const patienceU = rand(r, STREAM.traits)
  const speedU = rand(r, STREAM.traits)
  const variantU = rand(r, STREAM.traits)
  const doorU = rand(r, STREAM.traits)
  const browseS = randGamma(r, STREAM.service, BROWSE.meanS, BROWSE.shape)
  const fitS = randLogNormal(r, STREAM.service, FITTING.meanS, FITTING.sigma)
  const payS = randLogNormal(r, STREAM.service, CHECKOUT.serviceMeanS, CHECKOUT.serviceSigma)

  let home: number = zoneU < SHOPPER.shareA ? ZONE_A : ZONE_B
  let diverted = false
  if (home === ZONE_A && w.sign.active && w.sign.stockB > 0 && divertU < SHOPPER.signDivertShare) {
    home = ZONE_B
    diverted = true
    w.sign.divertedSoFar++
  }
  const stops = Math.min(BROWSE.maxStops, Math.max(1, Math.round(browseS / BROWSE.stopS)))
  const doorSpan = (ENTRANCE.x1 - ENTRANCE.x0) * DOOR_USE
  const doorOff = (doorU - 0.5) * doorSpan
  const x = ENTRANCE.centre[0] + doorOff
  return {
    id: w.nextShopperId++,
    x, z: ENTRANCE.z - DOOR_INSET_M, vx: 0, vz: 0, heading: Math.PI, path: [],
    freeSpeed: SHOPPER.freeSpeedMin + (SHOPPER.freeSpeedMax - SHOPPER.freeSpeedMin) * speedU,
    stuckS: 0, slipS: 0, jamS: 0, noclip: false,
    phase: PH.entering, sub: SUB_WALK, timerS: 0, speedAvg: 1, face: Math.PI,
    variant: Math.min(7, Math.floor(variantU * 8)),
    home, diverted, wantsFit: fitU < SHOPPER.wantsFitShare, buyU, patienceU,
    stopS: browseS / stops, stopsLeft: stops, fitS, payS, doorOff,
    spot: -1, room: -1, counter: -1, waitFromS: 0, rejoining: false, tried: false,
    goalX: x, goalZ: ENTRANCE.z, prevX: x, zn: -1, gone: false,
  }
}

export function releaseSpot(w: World, s: Shopper): void {
  if (s.spot >= 0 && w.spotUser[s.spot] === s.id) w.spotUser[s.spot] = 0
  s.spot = -1
}

/** Picks the next rack to look at in the shopper's zone and starts walking there. */
export function beginStop(w: World, s: Shopper): void {
  const rackNow = s.spot >= 0 ? SPOTS[s.spot].rack : -1
  releaseSpot(w, s)
  const spot = pickSpot(w.rng, w.spotUser, s.home, rackNow, tmp)
  s.spot = spot
  if (spot >= 0) w.spotUser[spot] = s.id
  s.sub = SUB_WALK
  walkTo(w, s, tmp[0], tmp[1])
}

/** Arrived at a rack: stand and look for one stop's worth of time. */
export function beginDwell(s: Shopper): void {
  s.phase = PH.browsing
  s.sub = SUB_DWELL
  s.timerS = s.stopS
  s.stopsLeft--
  if (s.spot >= 0) s.face = SPOTS[s.spot].face
  else s.face = s.heading
}

/** A stop ended: another rack, or on to the next stage. */
export function endDwell(w: World, s: Shopper): void {
  if (s.stopsLeft > 0) {
    beginStop(w, s)
    return
  }
  releaseSpot(w, s)
  if (s.wantsFit) {
    s.phase = PH.toFitting
    s.sub = SUB_WALK
    fitJoinPoint(w, tmp)
    walkTo(w, s, tmp[0], tmp[1])
  } else decideToBuy(w, s)
}

/**
 * Buy or leave. The chance depends on whether the shopper got to try the
 * item on, which is how a fitting queue that makes people give up costs
 * sales further down the journey.
 */
export function decideToBuy(w: World, s: Shopper): void {
  let chance: number = s.tried ? SHOPPER.buyAfterFit : SHOPPER.buyNoFit
  // Zone B sells the promotion from its own stock: none left, nothing to buy there.
  if (s.home === ZONE_B && w.sign.stockB <= 0) chance = 0
  if (s.buyU < chance) {
    if (s.home === ZONE_B) w.sign.stockB--
    s.phase = PH.toCheckout
    s.sub = SUB_WALK
    payJoinPoint(w, tmp)
    walkTo(w, s, tmp[0], tmp[1])
  } else beginExit(w, s)
}

/**
 * Where this shopper leaves through the exit door. Normally anywhere along
 * the opening. When the checkout line stands right across the walkway it
 * also splits the door, and people use the part on their own side of it.
 */
function exitPoint(w: World, s: Shopper, out: Pt): void {
  const share = s.doorOff / (ENTRANCE.x1 - ENTRANCE.x0) + 0.5
  let lo = EXIT.centre[0] - ((EXIT.x1 - EXIT.x0) * DOOR_USE) / 2
  let hi = EXIT.centre[0] + ((EXIT.x1 - EXIT.x0) * DOOR_USE) / 2
  if (w.checkout.layout === 'line' && !w.walkway.passable) {
    if (s.x < LINE_X) hi = Math.max(lo, LINE_X - LINE_KEEP_M)
    else lo = Math.min(hi, LINE_X + LINE_KEEP_M)
  }
  out[0] = lo + (hi - lo) * share
  out[1] = EXIT.z - DOOR_INSET_M
}

export function beginExit(w: World, s: Shopper): void {
  s.phase = PH.exiting
  s.sub = SUB_WALK
  exitPoint(w, s, tmp)
  walkTo(w, s, tmp[0], tmp[1])
}

/** Re-plans the way out when the usable part of the door has changed since the trip was planned. */
export function aimAtExit(w: World, s: Shopper): void {
  exitPoint(w, s, tmp)
  if (Math.abs(tmp[0] - s.goalX) > 0.25) walkTo(w, s, tmp[0], tmp[1])
}

/** How wide a berth the people sent round give the member of staff re-laying the ropes, metres. */
const ROUND_MARSHAL_M = 0.95
/** How far either side of the marshal that berth starts and ends, metres along the walkway. */
const ROUND_MARSHAL_ALONG_M = 0.9

/**
 * Plans the walk of someone a re-lay has sent round to the way in. The shortest way runs along the new south
 * rope, and the marshal stands a step outside that rope: whoever stood near it passes on the walkway side of the
 * marshal, not between the marshal and the rope, where the second person through used to wedge.
 */
export function walkRound(w: World, s: Shopper, join: Pt): void {
  const nav = navFor(w.checkout.layout)
  const passZ = MARSHAL_POINT[1] + ROUND_MARSHAL_M
  const side = Math.sign(MARSHAL_POINT[0] - s.x)
  const near: Pt = [MARSHAL_POINT[0] - side * ROUND_MARSHAL_ALONG_M, passZ]
  const far: Pt = [MARSHAL_POINT[0] + side * ROUND_MARSHAL_ALONG_M, passZ]
  // Only for someone who has the marshal between them and the way in, and stands nearer the rope than the berth.
  if (side === 0 || s.z >= passZ || Math.sign(join[0] - far[0]) !== side) {
    walkTo(w, s, join[0], join[1])
    return
  }
  setPath(s, [near, far, ...nav.route(far, join)])
}

/**
 * Keeps a walker who is heading for a queue aimed at the place to join,
 * which moves as the queue grows and shrinks. Re-plans the trip when the
 * tail has moved a long way (a layout change), otherwise just nudges the
 * final waypoint.
 */
export function aimAtJoinPoint(w: World, s: Shopper, join: Pt): void {
  if (s.path.length === 0 || Math.hypot(join[0] - s.goalX, join[1] - s.goalZ) > 2.5) {
    walkTo(w, s, join[0], join[1])
    return
  }
  const end = s.path[s.path.length - 1]
  end[0] = join[0]
  end[1] = join[1]
}
