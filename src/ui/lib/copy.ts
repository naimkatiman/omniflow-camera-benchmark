/**
 * Every word and icon the interface uses for an engine key lives here, so one
 * idea always gets the same icon and the same two or three words.
 */
import {
  CircleSlash, Coffee, CreditCard, DoorOpen, Eye, Route, Shirt, Signpost, SquarePlus, Store, Tag, TrendingUp,
  UserRoundCheck, Users, type LucideIcon,
} from 'lucide-react'
import type { ActionId, Confidence, Incident, IncidentStatus, StaffTask, StageId } from '../../sim/types'

export interface StageCopy { id: StageId; label: string; /** The place in the store, for the tooltip. */ place: string; icon: LucideIcon; hotkey: string }

export const STAGES: readonly StageCopy[] = [
  { id: 'enter', label: 'Enter', place: 'Entrance', icon: DoorOpen, hotkey: '1' },
  { id: 'browse', label: 'Browse', place: 'Racks and sign', icon: Tag, hotkey: '2' },
  { id: 'fit', label: 'Fit', place: 'Fitting rooms', icon: Shirt, hotkey: '3' },
  { id: 'pay', label: 'Pay', place: 'Checkout', icon: CreditCard, hotkey: '4' },
  { id: 'staff', label: 'Staff', place: 'Staff phone', icon: Users, hotkey: '5' },
]

export const stageIcon: Record<StageId, LucideIcon> = {
  enter: DoorOpen, browse: Tag, fit: Shirt, pay: CreditCard, staff: Users,
}

export interface ActionCopy { name: string; icon: LucideIcon; /** What the staff member needs, shown on the phone. */ needs: string }

export const ACTIONS: Record<ActionId, ActionCopy> = {
  open_counter_3: { name: 'Open counter 3', icon: SquarePlus, needs: 'Cashier trained' },
  reorganise_queue: { name: 'Reorganise queue', icon: Route, needs: 'Queue marshal' },
  redirect_to_b: { name: 'Sign to B', icon: Signpost, needs: 'Sign switch' },
  assign_fitting_attendant: { name: 'Send attendant', icon: UserRoundCheck, needs: 'Fitting trained' },
  prepare_peak: { name: 'Prepare for peak', icon: TrendingUp, needs: 'Whole team' },
  verify_on_floor: { name: 'Verify on floor', icon: Eye, needs: 'Look and reply' },
  no_action: { name: 'Do nothing', icon: CircleSlash, needs: '' },
}

/**
 * The engine's rule keys (Incident.rule). The early checkout warning turns into the walkway alert in place, so the
 * title follows the rule, not the stage. A title uses a state word (Blocked, Building) only where the zone is in
 * that state whenever the rule fires, so a title never disagrees with the zone's own marker.
 */
const RULE_TITLES: Record<string, string> = {
  queue_spill_forecast: 'Queue will reach walkway',
  queue_in_walkway_10s: 'Queue blocks walkway',
  zone_a_over_capacity_20s: 'Zone A blocked',
  fitting_queue_4_for_30s: 'Long fitting queue',
  store_may_reach_capacity_5min: 'Nearing capacity',
  task_not_accepted_60s: 'Task not accepted',
}

/** What and where, in at most six words. A rule key this file does not know falls back to its stage. */
export function incidentTitle(incident: Incident): string {
  const known = RULE_TITLES[incident.rule]
  if (known) return known
  switch (incident.stage) {
    case 'enter': return 'Nearing capacity'
    case 'browse': return incident.area === 'B' ? 'Zone B blocked' : 'Zone A blocked'
    case 'fit': return 'Long fitting queue'
    case 'pay': return 'Queue blocks walkway'
    case 'staff': return 'Task not accepted'
  }
}

const BLOCKERS: Record<string, string> = {
  no_cashier_available: 'No cashier',
  no_cashier: 'No cashier',
  no_stock_in_b: 'No stock',
  zone_b_full: 'B is full',
  min_coverage: 'Floor cover',
  no_staff_available: 'No staff',
  no_attendant_available: 'No attendant',
  already_open: 'Already open',
  already_active: 'Already on',
  not_in_walkway: 'Not in walkway',
  stale_data: 'Stale data',
}

/** One or two words for why an option cannot be used. Unknown keys fall back to their own first two words. */
export function blockerWords(blocker: string | null): string {
  if (!blocker) return 'Unavailable'
  const known = BLOCKERS[blocker]
  if (known) return known
  const words = blocker.split('_').filter(Boolean).slice(0, 2).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export const confidenceWord: Record<Confidence, string> = { high: 'Confident', likely: 'Likely', uncertain: 'Uncertain' }

export interface MeasureCopy {
  /** Names the seconds the rule's symptom holds: an option's predicted.blockedS and the outcome's blockedS. */
  symptom: string
  /** The same, under a card whose title already names the place. */
  symptomShort: string
  symptomTip: string
  /** What the rule counts (evidence.waiting) and the forecast receipt plots, for tooltips and for screen readers. */
  metric: string
}

/**
 * Each rule counts its own thing, so each stage has its own words for the engine's shared fields. The count itself
 * is printed once, on the device card of the stage, which is always open beside the full alert.
 */
export const MEASURES: Record<StageId, MeasureCopy> = {
  pay: { symptom: 'Walkway blocked', symptomShort: 'Blocked', symptomTip: 'Time the walkway is blocked', metric: 'Checkout queue' },
  browse: { symptom: 'Zone A blocked', symptomShort: 'Blocked', symptomTip: 'Time zone A is over its limit', metric: 'People in zone A' },
  fit: { symptom: 'Long queue', symptomShort: 'Long queue', symptomTip: 'Time the fitting queue is four or more', metric: 'Fitting queue' },
  enter: { symptom: 'Walkway blocked', symptomShort: 'Walkway blocked', symptomTip: 'Time the walkway is blocked', metric: 'People in the store' },
  staff: { symptom: 'Walkway blocked', symptomShort: 'Blocked', symptomTip: 'Time the walkway is blocked', metric: 'Checkout queue' },
}

/** The word for an action that is in effect, on the manager's card and on the staff phone. */
export const ACTIVE_WORD = 'Active'

/** The four steps a dispatched incident walks through, and the single word shown for the current one. */
export const FOLLOW_STEPS: readonly { status: IncidentStatus; word: string }[] = [
  { status: 'dispatched', word: 'Sent' },
  { status: 'accepted', word: 'Accepted' },
  { status: 'actioned', word: ACTIVE_WORD },
  { status: 'verified', word: 'Checked' },
]

/** True or false once the engine has checked the action against its measure; null before that, or with no verdict. */
export function verdict(incident: Incident): boolean | null {
  return incident.status === 'verified' ? incident.outcome?.improved ?? null : null
}

/** Where an incident has got to, in one or two words. Once checked it is the engine's verdict. */
export function followWord(incident: Incident): string | null {
  const worked = verdict(incident)
  if (worked !== null) return worked ? 'Worked' : 'No change'
  return FOLLOW_STEPS.find((s) => s.status === incident.status)?.word ?? null
}

export interface TaskGroup { key: string; icon: LucideIcon; /** One word beside the head count. */ label: string; tip: string; tasks: StaffTask[] }

/** Staff pool grouped by where people are working. */
export const TASK_GROUPS: readonly TaskGroup[] = [
  { key: 'floor', icon: Store, label: 'Floor', tip: 'Shop floor', tasks: ['floor'] },
  { key: 'fitting', icon: Shirt, label: 'Fitting', tip: 'Fitting rooms', tasks: ['fitting'] },
  { key: 'counter', icon: CreditCard, label: 'Counters', tip: 'Checkout counters', tasks: ['counter1', 'counter2', 'counter3'] },
  { key: 'queue', icon: Route, label: 'Queue', tip: 'Queue marshal', tasks: ['queue_marshal'] },
  { key: 'break', icon: Coffee, label: 'Break', tip: 'On break', tasks: ['break'] },
]
