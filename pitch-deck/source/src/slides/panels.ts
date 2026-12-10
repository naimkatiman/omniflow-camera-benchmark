// Typed views of the free-form panel objects in slides.ts. Each reader takes exactly what the content
// gives and fails loudly in the console (not on screen) if a field the renderer needs is missing.

import type { AnchorName } from '../contracts'

type Obj = Record<string, unknown>

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

function str(o: Obj, key: string): string {
  const v = o[key]
  if (typeof v !== 'string') {
    console.warn(`panel field "${key}" is not text`)
    return ''
  }
  return v
}
function optStr(o: Obj, key: string): string | undefined {
  const v = o[key]
  return typeof v === 'string' ? v : undefined
}
function num(o: Obj, key: string, fallback = 0): number {
  const v = o[key]
  return typeof v === 'number' ? v : fallback
}
function obj(o: Obj, key: string): Obj {
  const v = o[key]
  return isObj(v) ? v : {}
}
function list(o: Obj, key: string): unknown[] {
  const v = o[key]
  return Array.isArray(v) ? v : []
}
const strs = (o: Obj, key: string): string[] => list(o, key).filter((v): v is string => typeof v === 'string')

export interface MotionVideo {
  webm: string
  mp4?: string
  poster: string
}
function video(o: Obj): MotionVideo | undefined {
  const m = obj(o, 'motion')
  const webm = optStr(m, 'webm')
  const poster = optStr(m, 'poster')
  return webm && poster ? { webm, mp4: optStr(m, 'mp4'), poster } : undefined
}

// --- 1 title
export interface TitlePanel {
  promise: string
  context: string
  event: string
  team: string
  members: string
  floorLabels: string[]
  heroVideo: { webm: string; mp4: string; poster: string }
  wordmark: string
}
export function titlePanel(p: Obj): TitlePanel {
  const hv = obj(p, 'heroVideo')
  return {
    promise: str(p, 'promise'),
    context: str(p, 'context'),
    event: str(p, 'event'),
    team: str(p, 'team'),
    members: str(p, 'members'),
    floorLabels: strs(p, 'floorLabels'),
    heroVideo: { webm: str(hv, 'webm'), mp4: str(hv, 'mp4'), poster: str(hv, 'poster') },
    wordmark: str(p, 'wordmark'),
  }
}

// --- 2 journey
export interface Station {
  n: string
  stage: string
  problem: string
  source: string
  icon: string
  sourceIcon: string
  anchor: AnchorName
}
export interface JourneyPanel {
  rail: string
  stations: Station[]
}
export function journeyPanel(p: Obj): JourneyPanel {
  return {
    rail: str(p, 'rail'),
    stations: list(p, 'stations').filter(isObj).map((s) => ({
      n: str(s, 'n'),
      stage: str(s, 'stage'),
      problem: str(s, 'problem'),
      source: str(s, 'source'),
      icon: str(s, 'icon'),
      sourceIcon: str(s, 'sourceIcon'),
      anchor: str(s, 'anchor') as AnchorName,
    })),
  }
}

// --- 3 forecast
export interface ForecastPanel {
  label: string
  count: number
  capacity: number
  projected: number
  horizon: string
  projectedLine: string
  action: string
  motion?: MotionVideo
  fromStep: number
  projectedFromStep: number
}
export function forecastPanel(p: Obj): ForecastPanel {
  return {
    label: str(p, 'label'),
    count: num(p, 'count'),
    capacity: num(p, 'capacity'),
    projected: num(p, 'projected'),
    horizon: str(p, 'horizon'),
    projectedLine: str(p, 'projectedLine'),
    action: str(p, 'action'),
    motion: video(p),
    fromStep: num(p, 'fromStep'),
    projectedFromStep: num(p, 'projectedFromStep'),
  }
}

// --- 4 sign
export interface SignPanel {
  label: string
  lines: string[]
  detail: string
  footnote: string
  mapCaption: string
  motion?: MotionVideo
  fromStep: number
}
export function signPanel(p: Obj): SignPanel {
  return {
    label: str(p, 'label'),
    lines: strs(p, 'lines'),
    detail: str(p, 'detail'),
    footnote: str(p, 'footnote'),
    mapCaption: str(p, 'mapCaption'),
    motion: video(p),
    fromStep: num(p, 'fromStep'),
  }
}

// --- 5 fitting
export type RoomState = 'occupied' | 'unknown' | 'check' | 'free'
export interface FittingPanel {
  label: string
  plan: string
  available: number
  roomsTotal: number
  waiting: number
  lines: string[]
  status: string
  rooms: RoomState[][]
  roomWords: Record<RoomState, string>
  motion?: MotionVideo
  displayFromStep: number
}
export function fittingPanel(p: Obj): FittingPanel {
  const words = obj(p, 'roomWords')
  return {
    label: str(p, 'label'),
    plan: str(p, 'plan'),
    available: num(p, 'available'),
    roomsTotal: num(p, 'roomsTotal'),
    waiting: num(p, 'waiting'),
    lines: strs(p, 'lines'),
    status: str(p, 'status'),
    rooms: list(p, 'rooms').map((row) => (Array.isArray(row) ? (row.filter((v) => typeof v === 'string') as RoomState[]) : [])),
    roomWords: {
      occupied: str(words, 'occupied'),
      unknown: str(words, 'unknown'),
      check: str(words, 'check'),
      free: str(words, 'free'),
    },
    motion: video(p),
    displayFromStep: num(p, 'displayFromStep'),
  }
}

// --- 6 compare
export interface CompareOption {
  name: string
  seconds: number
  text: string
  chosen: boolean
}
export interface ComparePanel {
  label: string
  axis: string
  horizonSeconds: number
  big: { text: string; seconds: number; name: string }
  options: CompareOption[]
  aside: string
  motion?: MotionVideo
  fromStep: number
}
export function comparePanel(p: Obj): ComparePanel {
  const big = obj(p, 'big')
  return {
    label: str(p, 'label'),
    axis: str(p, 'axis'),
    horizonSeconds: num(p, 'horizonSeconds', 300),
    big: { text: str(big, 'text'), seconds: num(big, 'seconds'), name: str(big, 'name') },
    options: list(p, 'options').filter(isObj).map((o) => ({ name: str(o, 'name'), seconds: num(o, 'seconds'), text: str(o, 'text'), chosen: o.chosen === true })),
    aside: str(p, 'aside'),
    motion: video(p),
    fromStep: num(p, 'fromStep'),
  }
}

// --- 7 phone
export interface PhonePanel {
  label: string
  frame: string
  task: string
  rule: string
  flow: string
  states: string[]
  checks: string[]
  lottie?: string
  checksFromStep: number
  taskFromStep: number
}
export function phonePanel(p: Obj): PhonePanel {
  return {
    label: str(p, 'label'),
    frame: str(p, 'frame'),
    task: str(p, 'task'),
    rule: str(p, 'rule'),
    flow: str(p, 'flow'),
    states: strs(p, 'states'),
    checks: strs(p, 'checks'),
    lottie: optStr(obj(p, 'motion'), 'lottie'),
    checksFromStep: num(p, 'checksFromStep'),
    taskFromStep: num(p, 'taskFromStep'),
  }
}

// --- 8 loop
export interface LoopNode {
  name: string
  line: string
  icon: string
}
export interface LoopPanel {
  loop: string
  pulse: string
  nodes: LoopNode[]
  dashboardLabel: string
  exampleTask: string
  dashboardFromStep: number
}
export function loopPanel(p: Obj): LoopPanel {
  return {
    loop: str(p, 'loop'),
    pulse: str(p, 'pulse'),
    nodes: list(p, 'nodes').filter(isObj).map((n) => ({ name: str(n, 'name'), line: str(n, 'line'), icon: str(n, 'icon') })),
    dashboardLabel: str(p, 'dashboardLabel'),
    exampleTask: str(p, 'exampleTask'),
    dashboardFromStep: num(p, 'dashboardFromStep'),
  }
}

// --- 9 value
export interface StaffRow {
  name: string
  hours: number[]
  total: number
  fromStep: number
}
export interface ValuePanel {
  chartLabel: string
  rows: StaffRow[]
  legend: string
  savingLabel: string
  saving: string
  sum: string
  period: string
  scope: string
  motion?: MotionVideo
  savingFromStep: number
  benefits: InfoList
}
/** A labelled card of short head-and-line items (slide 9 benefits, slide 10 next step). */
export interface InfoList {
  label: string
  items: { head: string; line: string }[]
}
function infoList(o: Obj): InfoList {
  return {
    label: str(o, 'label'),
    items: list(o, 'items').filter(isObj).map((i) => ({ head: str(i, 'head'), line: str(i, 'line') })),
  }
}
export function valuePanel(p: Obj): ValuePanel {
  return {
    benefits: infoList(obj(p, 'benefits')),
    chartLabel: str(p, 'chartLabel'),
    rows: list(p, 'rows').filter(isObj).map((r) => ({
      name: str(r, 'name'),
      hours: list(r, 'hours').filter((v): v is number => typeof v === 'number'),
      total: num(r, 'total'),
      fromStep: num(r, 'fromStep'),
    })),
    legend: str(p, 'legend'),
    savingLabel: str(p, 'savingLabel'),
    saving: str(p, 'saving'),
    sum: str(p, 'sum'),
    period: str(p, 'period'),
    scope: str(p, 'scope'),
    motion: video(p),
    savingFromStep: num(p, 'savingFromStep'),
  }
}

// --- 10 evidence
export interface Demo {
  text: string
  url: string
  image?: string
  alt?: string
  icon?: string
  /** One line of test status under the link. */
  note?: string
}
export interface EvidencePanel {
  codebuddy: { label: string; image: string; alt: string; caption: string }
  demosLabel: string
  demos: Demo[]
  next: InfoList
}
export function evidencePanel(p: Obj): EvidencePanel {
  const cb = obj(p, 'codebuddy')
  return {
    codebuddy: { label: str(cb, 'label'), image: str(cb, 'image'), alt: str(cb, 'alt'), caption: str(cb, 'caption') },
    demosLabel: str(p, 'demosLabel'),
    demos: list(p, 'demos').filter(isObj).map((d) => ({ text: str(d, 'text'), url: str(d, 'url'), image: optStr(d, 'image'), alt: optStr(d, 'alt'), icon: optStr(d, 'icon'), note: optStr(d, 'note') })),
    next: infoList(obj(p, 'next')),
  }
}
