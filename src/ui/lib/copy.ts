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

/** The engine's rule keys (Incident.rule). The early checkout warning turns into the walkway alert in place, so the title follows the rule, not the stage. */
const RULE_TITLES: Record<string, string> = {
  queue_spill_forecast: 'Queue will reach walkway',
  queue_in_walkway_10s: 'Queue blocks walkway',
  zone_a_over_capacity_20s: 'Zone A over limit',
  fitting_queue_4_for_30s: 'Fitting queue building',
  store_forecast_over_capacity_5min: 'Store nearing capacity',
  task_not_accepted_60s: 'Task not accepted',
}

/** What and where, in at most six words. A rule key this file does not know falls back to its stage. */
export function incidentTitle(incident: Incident): string {
  const known = RULE_TITLES[incident.rule]
  if (known) return known
  switch (incident.stage) {
    case 'enter': return 'Store nearing capacity'
    case 'browse': return incident.area === 'B' ? 'Zone B over limit' : 'Zone A over limit'
    case 'fit': return 'Fitting queue building'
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

export const confidenceWord: Record<Confidence, string> = { high: 'High', likely: 'Likely', uncertain: 'Uncertain' }

/** The four steps a dispatched incident walks through, and the single word shown for the current one. */
export const FOLLOW_STEPS: readonly { status: IncidentStatus; word: string }[] = [
  { status: 'dispatched', word: 'Sent' },
  { status: 'accepted', word: 'Accepted' },
  { status: 'actioned', word: 'In effect' },
  { status: 'verified', word: 'Verified' },
]

export interface TaskGroup { key: string; icon: LucideIcon; tip: string; tasks: StaffTask[] }

/** Staff pool grouped by where people are working. Icons carry the group, so no labels are needed. */
export const TASK_GROUPS: readonly TaskGroup[] = [
  { key: 'floor', icon: Store, tip: 'Shop floor', tasks: ['floor'] },
  { key: 'fitting', icon: Shirt, tip: 'Fitting rooms', tasks: ['fitting'] },
  { key: 'counter', icon: CreditCard, tip: 'Checkout counters', tasks: ['counter1', 'counter2', 'counter3'] },
  { key: 'queue', icon: Route, tip: 'Queue marshal', tasks: ['queue_marshal'] },
  { key: 'break', icon: Coffee, tip: 'On break', tasks: ['break'] },
]
