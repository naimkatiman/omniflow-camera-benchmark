import { useApp } from '../../state/store'
import { CHECKOUT, SIGN, STAFF } from '../../sim/params'
import type { ActionId, Incident, Snapshot, StaffView } from '../../sim/types'

/** On site for an incident's task: the walk is over and the task has not yet been put into effect. */
export function isOnSite(staff: StaffView): boolean {
  return staff.incidentId !== null && staff.taskState === 'working'
}

/**
 * Engine time at which each person sent for a task was first seen on site, keyed by incident and person. The engine
 * does not report arrivals, so the interface notes them itself, from every snapshot and not only while the phone is on
 * screen: a phone opened late must not show a full countdown for a wait that is nearly over. Each person is noted
 * separately because the engine times each one from their own arrival: a task for three is in effect when the last
 * of them is.
 */
const seenAtS = new Map<string, number>()

const keyOf = (incidentId: string, staffId: string): string => `${incidentId}\u0000${staffId}`

function note(snap: Snapshot): void {
  const onSite = new Set<string>()
  for (const s of snap.staff) {
    if (!isOnSite(s) || s.incidentId === null) continue
    const key = keyOf(s.incidentId, s.id)
    onSite.add(key)
    const at = seenAtS.get(key)
    // First sight of it, or the clock went back (seek, reset): count from here.
    if (at === undefined || at > snap.timeS) seenAtS.set(key, snap.timeS)
  }
  for (const key of [...seenAtS.keys()]) if (!onSite.has(key)) seenAtS.delete(key)
}

useApp.subscribe((s) => note(s.snap))

/**
 * Seconds the engine allows one person on site before it puts their part into effect without a tap: the set-up for
 * that post, then the grace (src/sim/staff.ts). Someone who stays on the floor task was sent on an errand, and which
 * errand follows from the action. The engine varies a set-up by about a sixth from run to run, so this is the
 * typical figure and the countdown drawn from it can be a few seconds out.
 */
function fallbackS(staff: StaffView, action: ActionId | null): number {
  // Switching the sign takes a moment; at the door there is nothing to set up.
  if (staff.task === 'floor' || staff.task === 'break') return (action === 'redirect_to_b' ? SIGN.switchS : 0) + STAFF.readyGraceS
  const setupS = staff.task === 'queue_marshal' ? CHECKOUT.queueSetupS : staff.task === 'fitting' ? 0 : CHECKOUT.loginS
  return setupS + STAFF.readyGraceS
}

export interface Fallback { /** Seconds until the engine acts without a tap. */ leftS: number; /** Out of how many. */ totalS: number }

/**
 * The wait before the engine puts an incident's task into effect by itself, or null while anyone sent is still on
 * the way. It runs out with whoever finishes last, which on a task for several people is usually the last to arrive.
 */
export function fallbackLeft(snap: Snapshot, incident: Incident): Fallback | null {
  note(snap)
  const sent = snap.staff.filter((s) => s.incidentId === incident.id)
  if (sent.length === 0 || !sent.every(isOnSite)) return null
  let last: Fallback | null = null
  for (const s of sent) {
    const totalS = fallbackS(s, incident.chosen)
    const leftS = Math.min(totalS, Math.max(0, (seenAtS.get(keyOf(incident.id, s.id)) ?? snap.timeS) + totalS - snap.timeS))
    if (last === null || leftS > last.leftS) last = { leftS, totalS }
  }
  return last
}
