import { useApp } from '../../state/store'
import { CHECKOUT, SIGN, STAFF } from '../../sim/params'
import type { Snapshot, StaffTask, StaffView } from '../../sim/types'

/** On site for an incident's task: the walk is over and the task has not yet been put into effect. */
export function isOnSite(staff: StaffView): boolean {
  return staff.incidentId !== null && staff.taskState === 'working'
}

/**
 * Engine time at which each task was first seen on site. The engine does not report arrivals, so the interface notes
 * them itself, from every snapshot and not only while the phone is on screen: a phone opened late must not show a full
 * countdown for a wait that is nearly over.
 */
const seenAtS = new Map<string, number>()

function note(snap: Snapshot): void {
  const onSite = new Set<string>()
  for (const s of snap.staff) {
    if (!isOnSite(s) || s.incidentId === null) continue
    onSite.add(s.incidentId)
    const at = seenAtS.get(s.incidentId)
    // First sight of it, or the clock went back (seek, reset): count from here.
    if (at === undefined || at > snap.timeS) seenAtS.set(s.incidentId, snap.timeS)
  }
  for (const id of [...seenAtS.keys()]) if (!onSite.has(id)) seenAtS.delete(id)
}

useApp.subscribe((s) => note(s.snap))

/** When the task of this incident was first seen on site, in engine seconds, or null while nobody is there. */
export function arrivedAtS(snap: Snapshot, incidentId: string): number | null {
  note(snap)
  return seenAtS.get(incidentId) ?? null
}

/**
 * Seconds the engine allows on site before it puts the task into effect without a tap: the set-up for that post, then
 * the grace. The engine varies the set-up by about a sixth from run to run, so this is the typical figure and the
 * countdown drawn from it can be a few seconds out.
 */
export function fallbackS(task: StaffTask): number {
  const setupS = task === 'queue_marshal' ? CHECKOUT.queueSetupS
    : task === 'fitting' ? 0
      : task === 'floor' || task === 'break' ? SIGN.switchS
        : CHECKOUT.loginS
  return setupS + STAFF.readyGraceS
}
