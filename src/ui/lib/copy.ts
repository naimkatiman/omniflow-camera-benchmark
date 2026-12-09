/**
 * Every word and icon the interface uses for an engine key lives here, so one
 * idea always gets the same icon and the same two or three words.
 */
import {
  CircleSlash, Coffee, CreditCard, DoorOpen, Eye, Route, Shirt, Signpost, SquarePlus, Store, Tag, TrendingUp,
  UserRoundCheck, Users, type LucideIcon,
} from 'lucide-react'
import type { ActionId, Confidence, Incident, IncidentStatus, Measure, StaffTask, StageId } from '../../sim/types'
import { STORE_CAPACITY, ZONES } from '../../sim/layout'
import { DEFAULT_SPILL_THRESHOLD, FORECAST, RULES } from '../../sim/params'
import { LANES_SHORT_RULE, RULE_INFO, STAFF_RULE_NAME } from '../../sim/rules'
import { mmss } from './format'

/** This page's name among the OmniFlow pages (cook/briefs/sites-shell-contract.md), and the tab title made from it. */
export const PAGE_NAME = 'Store twin'
export const PAGE_TITLE = `${PAGE_NAME} | OmniFlow`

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

export interface ActionCopy { name: string; icon: LucideIcon; /** What the staff member needs, shown on the phone behind a badge with a tick: the training or the role. */ needs: string }

export const ACTIONS: Record<ActionId, ActionCopy> = {
  open_counter_3: { name: 'Open counter 3', icon: SquarePlus, needs: 'Cashier' },
  reorganise_queue: { name: 'Reorganise queue', icon: Route, needs: 'Queue marshal' },
  redirect_to_b: { name: 'Sign to B', icon: Signpost, needs: 'Sign switch' },
  assign_fitting_attendant: { name: 'Send attendant', icon: UserRoundCheck, needs: 'Fitting' },
  prepare_peak: { name: 'Prepare for peak', icon: TrendingUp, needs: 'Whole team' },
  verify_on_floor: { name: 'Verify on floor', icon: Eye, needs: 'Look and reply' },
  no_action: { name: 'Do nothing', icon: CircleSlash, needs: '' },
}

/**
 * The engine's rule keys (Incident.rule). The early checkout warning turns into the walkway alert in place, so the
 * title follows the rule, not the stage. A title uses a state word (Blocked, Building) only where the zone is in
 * that state whenever the rule fires, so a title never disagrees with the zone's own marker. An alert can change
 * rule while it is open (the two early checkout warnings), so the title is read from the rule every time.
 */
const RULE_TITLES: Record<string, string> = {
  queue_spill_forecast: 'Queue will reach walkway',
  queue_in_walkway_10s: 'Queue blocks walkway',
  checkout_lanes_short: 'Long checkout wait',
  zone_a_over_capacity_20s: 'Zone A blocked',
  fitting_queue_4_for_30s: 'Long fitting queue',
  store_may_reach_capacity_5min: 'Nearing capacity',
  task_not_accepted_60s: 'Task not accepted',
}

/** Minutes ahead the store-capacity forecast looks: the engine's name for the rule carries it (src/sim/rules.ts). */
const STORE_FORECAST_MIN = Number(/_(\d+)min$/.exec(RULE_INFO.enter.name)?.[1])

/**
 * What a rule tests (symptomOf in src/sim/rules.ts), in a short line for the card. Keyed by the name an incident
 * carries (Incident.rule), taken from the engine, and every number is one of its parameters: a retuned threshold
 * changes the key and the words with it.
 */
const RULE_WORDS: Record<string, string> = {
  // Either forecast counts: the chance of a spill, or the roll-out with nothing done (ruleNameOf).
  [RULE_INFO.lane.name]: `Queue forecast to reach the walkway within ${FORECAST.spillHorizonS / 60} min`,
  [LANES_SHORT_RULE]: `Queue of ${RULES.lane.queueAt}+ and too few lanes for ${RULES.lane.onS} s`,
  [RULE_INFO.browse.name]: `Zone A over ${ZONES.A.capacity} for ${RULES.browse.onS} s, room in zone B`,
  [RULE_INFO.fit.name]: `${RULES.fit.queueAt}+ waiting ${RULES.fit.onS} s, a room not reset or no attendant`,
  [RULE_INFO.enter.name]: `Store may reach ${STORE_CAPACITY * RULES.enter.atShare} people within ${STORE_FORECAST_MIN} min`,
  [STAFF_RULE_NAME]: `Task not accepted in ${RULES.staff.acceptWithinS} s`,
}

/**
 * The rule that raised an alert, in words; null for a rule name this file does not know. The walkway rule counts
 * from a number of people that the "Alert at" control sets (spillAt in src/sim/rules.ts, never under 1): pass the
 * run's own setting, or the words name the engine's default.
 */
export function ruleWords(rule: string, spillThreshold: number = DEFAULT_SPILL_THRESHOLD): string | null {
  if (rule === RULE_INFO.pay.name) return `${Math.max(1, spillThreshold)}+ queuing in the walkway for ${RULES.pay.onS} s`
  return RULE_WORDS[rule] ?? null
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

const NO_GAIN: Record<string, { words: string; tip: string }> = {
  line_stays_in_walkway: { words: 'Line stays', tip: 'The line stays in the walkway as long as with no action' },
  zone_stays_over_limit: { words: 'Still over', tip: 'The zone stays over its limit as long as with no action' },
  queue_stays_long: { words: 'Queue stays', tip: 'The queue stays as long as with no action' },
  wait_no_shorter: { words: 'No shorter', tip: 'The wait is no shorter than with no action' },
  peak_no_lower: { words: 'No lower', tip: 'The peak is no lower than with no action' },
  none_expected: { words: 'None expected', tip: 'None is predicted, with or without this action' },
}

/** Two words for why a possible action gains nothing over doing nothing (ActionOption.noGain), and the sentence behind them. */
export function noGainCopy(reason: string): { words: string; tip: string } {
  const known = NO_GAIN[reason]
  if (known) return known
  const words = reason.split('_').filter(Boolean).slice(0, 2).join(' ')
  return { words: words.charAt(0).toUpperCase() + words.slice(1), tip: 'No better than doing nothing' }
}

export const confidenceWord: Record<Confidence, string> = { high: 'Confident', likely: 'Likely', uncertain: 'Uncertain' }

export interface MeasureCopy {
  /** What the number is, with its place: the heading over an alert's option values. */
  name: string
  /** The unit, printed once beside the name. */
  unit: string
  tip: string
  format: (value: number) => string
  /** A difference against doing nothing as a figure and its word, in reading order: 'saves' '1:00', '3' 'fewer'. */
  gain: (difference: number) => readonly [string, string]
  /** Which of the two parts of a gain is the figure. */
  gainFigure: 0 | 1
}

const duration = (name: string, tip: string): MeasureCopy => ({
  name, tip, unit: 'min:sec', format: mmss, gain: (d) => [d > 0 ? 'saves' : 'adds', mmss(Math.abs(d))], gainFigure: 1,
})
const headCount = (name: string, tip: string): MeasureCopy => ({
  name, tip, unit: 'people', format: (v) => String(Math.round(v)),
  gain: (d) => [String(Math.round(Math.abs(d))), d > 0 ? 'fewer' : 'more'], gainFigure: 0,
})

const WALKWAY = duration('Walkway blocked', 'Time the walkway is blocked')
const CHECKOUT_WAIT = duration('Checkout wait', 'Average checkout wait')
const CHECKOUT_PEAK = headCount('Longest queue', 'Longest checkout queue')

/**
 * The engine predicts three numbers for every option and lists an alert by one of them (Incident.compare). What
 * each number is depends on the rule: blockedS is the seconds the rule's own symptom holds, waitS the average wait
 * at the checkout (at the fitting rooms for the fitting rule), peak the highest count of what the rule counts.
 */
const MEASURES: Record<StageId, Record<Measure, MeasureCopy>> = {
  pay: { blockedS: WALKWAY, waitS: CHECKOUT_WAIT, peak: CHECKOUT_PEAK },
  browse: {
    blockedS: duration('Zone A over limit', 'Time zone A is over its limit'),
    waitS: CHECKOUT_WAIT,
    peak: headCount('Zone A peak', 'Most people in zone A'),
  },
  fit: {
    blockedS: duration('Long fitting queue', 'Time the fitting queue is four or more'),
    waitS: duration('Fitting wait', 'Average wait for a fitting room'),
    peak: headCount('Longest queue', 'Longest fitting queue'),
  },
  enter: { blockedS: WALKWAY, waitS: CHECKOUT_WAIT, peak: headCount('Peak inside', 'Most people in the store') },
  staff: { blockedS: WALKWAY, waitS: CHECKOUT_WAIT, peak: CHECKOUT_PEAK },
}

/** The words for one of an alert's three predicted numbers; by default the one the alert is listed by. */
export function measureCopy(incident: Pick<Incident, 'stage' | 'compare'>, measure: Measure = incident.compare): MeasureCopy {
  return MEASURES[incident.stage][measure]
}

/**
 * What each rule counts (evidence.waiting) and its forecast receipt plots. The count itself is printed once, on the
 * device card of the stage, which is always open beside the full alert.
 */
export const METRIC: Record<StageId, string> = {
  pay: 'Checkout queue', browse: 'People in zone A', fit: 'Fitting queue', enter: 'People in the store', staff: 'Checkout queue',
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

/**
 * True or false once the engine has checked the action against its measure; null before that, or with no verdict.
 * The finding outlives the alert: the engine clears a checked alert in the same tick when its trouble is already gone,
 * and that best case must still read as a result.
 */
export function verdict(incident: Incident): boolean | null {
  return incident.status === 'verified' || incident.status === 'cleared' ? incident.outcome?.improved ?? null : null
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
