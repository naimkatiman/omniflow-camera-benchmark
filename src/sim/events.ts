/**
 * The event log. Sensor readings and everything the console and the staff
 * do are stamped from the one simulated clock and appended to the same
 * envelope. Payloads hold zone aggregates and role ids only: nothing about
 * any one shopper ever enters it.
 */
import type { AreaId, SimEvent } from './types'
import type { World } from './world'

/** Snapshot.events returns this many of the most recent events. */
export const EVENT_LIMIT = 200
/** The log is trimmed in blocks so appending stays cheap. */
const TRIM_AT = EVENT_LIMIT * 2

export type EventPayload = SimEvent['payload']

/** Appends an event that has reached the console. Event objects are never changed afterwards. */
export function appendEvent(w: World, event: SimEvent): void {
  const log = w.control.events
  log.push(event)
  if (log.length >= TRIM_AT) log.splice(0, log.length - EVENT_LIMIT)
}

/** Logs something that happened at the console or on a staff phone: no uplink in between, so both times are now. */
export function logEvent(
  w: World, source: string, type: string, area: AreaId | 'store', payload: EventPayload,
): void {
  appendEvent(w, {
    seq: w.control.net.seq++, captureS: w.timeS, arriveS: w.timeS, source, type, area, payload, simulated: true,
  })
}

export function recentEvents(w: World): SimEvent[] {
  const log = w.control.events
  return log.length > EVENT_LIMIT ? log.slice(log.length - EVENT_LIMIT) : log.slice()
}
