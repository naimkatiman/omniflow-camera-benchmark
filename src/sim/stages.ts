/**
 * One state per stage of the shopper journey: the single thing the rail,
 * the zone cards, the 3D pills and the floor borders show, so they cannot
 * disagree.
 *
 * A stage's state is the crowd state of its own place (the store for the
 * entrance, the worse of zones A and B for browsing, the fitting lane, the
 * checkout), and it is never 'clear' while the stage has an open alert: an
 * alert the manager has not finished with holds the stage at 'building' at
 * least, early warnings included. The same floor is put on the place the
 * alert is about (StoreView.state, ZoneView.state), so a surface that reads
 * the place and one that reads the stage always show the same word.
 *
 * Pure over the public types: the snapshot uses it, and so can anything
 * that builds a Snapshot by hand.
 */
import type { Incident, IncidentStatus, StageId, StageView, ZoneId, ZoneState } from './types'

export const STAGE_IDS: readonly StageId[] = ['enter', 'browse', 'fit', 'pay', 'staff']

/** An alert is open from the moment it is raised until it is verified, cleared or dismissed. */
const OPEN: readonly IncidentStatus[] = ['new', 'watching', 'dispatched', 'accepted', 'actioned']
const RANK: Record<ZoneState, number> = { clear: 0, building: 1, spilling: 2, blocked: 3 }
/** The least an open alert makes of its stage. */
const ALERT_FLOOR: ZoneState = 'building'

/** The place whose state an alert of each stage holds up. The staff stage has no place of its own. */
export type AlertPlace = 'store' | ZoneId
const PLACE_OF_STAGE: Record<Exclude<StageId, 'staff'>, AlertPlace> = { enter: 'store', browse: 'A', fit: 'C', pay: 'D' }

function worse(a: ZoneState, b: ZoneState): ZoneState {
  return RANK[a] >= RANK[b] ? a : b
}

/** The oldest open alert of a stage, or null. */
function openAlert(incidents: readonly Incident[], stage: StageId): Incident | null {
  let found: Incident | null = null
  for (const i of incidents) {
    if (i.stage !== stage || !OPEN.includes(i.status)) continue
    if (found === null || i.raisedAtS < found.raisedAtS) found = i
  }
  return found
}

/** The state shown for a place: its crowd state, held at 'building' or worse while an alert about it is open. */
export function shownState(place: AlertPlace, crowd: ZoneState, incidents: readonly Incident[]): ZoneState {
  for (const i of incidents) {
    if (i.stage === 'staff' || !OPEN.includes(i.status) || PLACE_OF_STAGE[i.stage] !== place) continue
    return worse(crowd, ALERT_FLOOR)
  }
  return crowd
}

/**
 * The staff stage: blocked once a task has gone unanswered long enough to come back to the manager, building
 * while a task sent to a phone has not been accepted yet, clear otherwise.
 */
function staffStage(incidents: readonly Incident[]): StageView {
  const unanswered = openAlert(incidents, 'staff')
  if (unanswered !== null) return { id: 'staff', state: 'blocked', alertId: unanswered.id }
  let waiting: Incident | null = null
  for (const i of incidents) {
    if (i.status === 'dispatched' && (waiting === null || i.raisedAtS < waiting.raisedAtS)) waiting = i
  }
  return waiting === null ? { id: 'staff', state: 'clear', alertId: null } : { id: 'staff', state: ALERT_FLOOR, alertId: waiting.id }
}

/**
 * The five stage states from the store, the zones and the incident list. The states passed in may be the bare
 * crowd states or already carry the alert floor: applying it twice changes nothing.
 */
export function stageViews(
  store: { state: ZoneState }, zones: Record<ZoneId, { state: ZoneState }>, incidents: readonly Incident[],
): Record<StageId, StageView> {
  const at = (stage: Exclude<StageId, 'staff'>, crowd: ZoneState): StageView => ({
    id: stage, state: shownState(PLACE_OF_STAGE[stage], crowd, incidents), alertId: openAlert(incidents, stage)?.id ?? null,
  })
  return {
    enter: at('enter', store.state),
    browse: at('browse', worse(shownState('A', zones.A.state, incidents), zones.B.state)),
    fit: at('fit', zones.C.state),
    pay: at('pay', zones.D.state),
    staff: staffStage(incidents),
  }
}
