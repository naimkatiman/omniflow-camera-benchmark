/**
 * One fixed step of the watched store: the store itself, then the console
 * on top of it. Order within a step: the store moves, the edge senses it
 * (once per second), the uplink delivers what is due, the console updates
 * its picture and forecasts from what arrived, and only then do rules,
 * incidents, the stand-in manager and the roll-outs run. The console never
 * reads the store directly: everything it knows came over the uplink.
 */
import { stepStore } from './engine'
import { appendEvent } from './events'
import { updateForecasts } from './forecast'
import { isSampleTick } from './history'
import { stepIncidents, tickIncidents } from './incidents'
import { deliverReadings, sendReadings, stepLinkState } from './link'
import { applyReading, sampleObserved } from './observe'
import { DT_S, HEAT, SENSE } from './params'
import { stepJobs } from './rollout'
import { senseTick } from './sense'
import type { World } from './world'
import { updateHeat } from './zones'

const SENSE_EVERY_STEPS = Math.round(SENSE.everyS / DT_S)

/** Sensing, uplink and the observed picture. Returns true on a sensor tick. */
function stepSensing(w: World): boolean {
  stepLinkState(w)
  const tick = w.tick % SENSE_EVERY_STEPS === 0
  if (tick) sendReadings(w, senseTick(w))
  for (const r of deliverReadings(w)) {
    applyReading(w, r)
    appendEvent(w, r)
  }
  if (tick) updateForecasts(w)
  return tick
}

/** Advances the watched store by exactly one fixed step of DT_S seconds. */
export function stepWorld(w: World): void {
  stepStore(w)
  if (w.tick % HEAT.everySteps === 0) updateHeat(w)
  const tick = stepSensing(w)
  if (isSampleTick(w.tick, DT_S)) sampleObserved(w)
  // The baseline store has sensors but no OmniFlow: nothing is raised and nothing is scored.
  if (w.control.policy !== 'baseline') {
    if (tick) tickIncidents(w)
    stepIncidents(w)
    stepJobs(w)
  }
}

/**
 * Gives the console its first picture at t = 0, before any time has passed:
 * one reading from every node, taken as delivered.
 */
export function primeControl(w: World): void {
  const sense = w.control.sense
  sense.entered = w.tally.entered
  sense.left = w.tally.left
  sense.served = w.tally.served
  sense.payJoins = w.checkout.joins
  for (let zn = 0; zn < sense.zoneIn.length; zn++) {
    sense.zoneIn[zn] = w.zones.arrivals[zn]
    sense.zoneOut[zn] = w.zones.departures[zn]
  }
  for (const r of senseTick(w)) {
    applyReading(w, r)
    appendEvent(w, r)
  }
  updateForecasts(w)
  sampleObserved(w)
}
