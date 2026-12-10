// Shared contract between the deck shell, the 3D stage and the content.
// Owner: the lead. Builders read this file and do not edit it. If something is
// missing, say so in your progress file and work with what is here.

export type ZoneId = 'A' | 'B' | 'C' | 'D'

/** Crowd state of a zone. State is never colour alone: each has a word and a badge shape. */
export type ZoneState = 'none' | 'clear' | 'building' | 'spilling' | 'blocked' | 'uncertain'

/** Named camera framings. The stage owns the numbers (public/models/poses.json). */
export type PoseName =
  | 'overview' // whole model, exactly the product's S01 pose; the title video ends on it
  | 'journey' // high three-quarter view with room for the five-station rail along the bottom
  | 'enter' // entrance and people counter
  | 'browse' // zone A crowd, sale sign, zone B
  | 'fit' // the eight fitting rooms and the waiting lane
  | 'pay' // counters, queue, walkway, exit
  | 'staff' // sales floor to counter 3
  | 'loop' // whole model, smaller and centred, room for the loop diagram around it
  | 'backdrop' // whole model pushed back and veiled; the slide content sits in front

/** Blender-authored choreography groups in public/models/store.glb. */
export type ChoreoGroup = 'queue' | 'staff' | 'arrivals' | 'peel'

/** Named time windows inside a group's timeline (public/models/choreo.json). */
export type ChoreoSegment =
  | 'queue_spill' // the checkout line forms and runs out into the walkway
  | 'queue_fold' // the same line folds into a serpentine inside zone D
  | 'staff_dispatch' // one cashier-trained staff member walks to counter 3
  | 'staff_return' // and walks back when demand falls
  | 'arrivals' // shoppers come in through the entrance faster than others leave
  | 'peel_to_b' // a few shoppers (not all) leave zone A for zone B

/** Where a group's timeline should sit for a step: frozen at the start or end of a segment, or played through it. */
export interface ChoreoCue {
  segment: ChoreoSegment
  at: 'start' | 'end' | 'play'
}

/** Anchors the stage can project to screen space, for DOM gauges and labels. */
export type AnchorName =
  | 'zoneA'
  | 'zoneB'
  | 'zoneC'
  | 'zoneD'
  | 'entrance'
  | 'exit'
  | 'walkway'
  | 'saleSign'
  | 'fittingDisplay'
  | 'counter3'
  | 'stationEnter'
  | 'stationBrowse'
  | 'stationTryOn'
  | 'stationPay'
  | 'stationOperate'

/** Everything the 3D stage needs to know for one step of one slide. Missing fields mean "off" or "rest". */
export interface StageCue {
  pose: PoseName
  /** Zone floor wash and border. Omitted zones are 'none' (plain ink hairline). */
  zones?: Partial<Record<ZoneId, ZoneState>>
  /** Heat contours on zone A, 0 to 1. */
  heat?: number
  /** Red hatch on the walkway stretch the checkout line blocks. */
  walkwayHatch?: boolean
  /** In-world sale sign lit, with floor chevrons from zone A to zone B. */
  signOn?: boolean
  /** Blue route drawn on the floor. 'journey' runs entrance, zone A, fitting, checkout, staff. */
  route?: 'none' | 'journey' | 'dispatch'
  /** How many of the five journey stations are reached (0 to 5). Only read when route is 'journey'. */
  journeyProgress?: number
  /** Choreography per group. Omitted groups sit at their rest time from choreo.json. */
  choreo?: Partial<Record<ChoreoGroup, ChoreoCue>>
  /** Paper veil over the stage, 0 (none) to 1 (hidden). Used when the slide content is the subject. */
  veil?: number
}

export interface ScreenPoint {
  /** CSS pixels from the left edge of the stage canvas. */
  x: number
  /** CSS pixels from the top edge of the stage canvas. */
  y: number
  /** False when the anchor is behind the camera or outside the canvas. */
  visible: boolean
}

export interface StageApplyOptions {
  /** True: jump to the cue with no glide and no playback (segments marked 'play' land on their end). Used on first paint, in still mode and with reduced motion. */
  immediate: boolean
}

export interface Stage {
  /** Resolves when the model is loaded and the first frame is drawn. Rejects when WebGL or the model is unavailable. */
  readonly ready: Promise<void>
  apply(cue: StageCue, options: StageApplyOptions): void
  project(anchor: AnchorName): ScreenPoint
  /** Called after every rendered frame, so DOM overlays can follow the camera. Returns an unsubscribe function. */
  onFrame(listener: () => void): () => void
  /** True while a camera glide or a played segment is still running. Still-mode capture waits for false. */
  isSettled(): boolean
  resize(): void
  dispose(): void
}

export interface StageOptions {
  canvas: HTMLCanvasElement
  /** Base URL for public assets, normally import.meta.env.BASE_URL. */
  assetBase: string
  /** Deterministic capture: no ambient motion, no glide, fixed pixel ratio 1. */
  still: boolean
  reducedMotion: boolean
}

export type CreateStage = (options: StageOptions) => Stage

// ---------------------------------------------------------------------------
// Content

export interface Gauge {
  anchor: AnchorName
  /** Zone letter or short name shown beside the ring. */
  label: string
  /** Second line, the zone's role. */
  role?: string
  count: number
  capacity: number
  state: Exclude<ZoneState, 'none'>
  /** Step index from which the gauge is shown (default 0). */
  fromStep?: number
}

/** A short on-screen block: at most a head and one line. */
export interface Beat {
  /** Problem, Detect, Respond and so on. Sentence case. */
  role: string
  head: string
  line: string
  /** Step index at which this beat becomes the active one. */
  step: number
  /** Name of a VectorCraft icon in public/art (without .svg). */
  icon?: string
}

/** An honesty line. These are part of the design: body size or larger, never hidden behind a step. */
export interface Caveat {
  text: string
  /** 'pill' sits beside the thing it qualifies; 'line' is a full sentence at the foot of the slide. */
  kind: 'pill' | 'line'
}

export interface SlideStep {
  /** What changes on this step, for the presenter view and for tests. */
  label: string
  stage: StageCue
}

export interface SlideContent {
  /** 1 to 10, same order as the source deck. */
  n: number
  id: string
  /** Layout the shell uses for this slide. */
  layout: 'title' | 'journey' | 'stage' | 'loop' | 'value' | 'evidence'
  /** Small sentence-case chip, for example "Stage 4 of 5: Checkout". Not an all-caps eyebrow. */
  chip?: string
  headline: string
  sub?: string
  beats?: Beat[]
  gauges?: Gauge[]
  /** The mock device or result panel for the slide. Free-form per layout; see slides.ts. */
  panel?: Record<string, unknown>
  /** One closing line at the foot (pilot measure, result, forecast). */
  closing?: { label: string; text: string }
  caveats: Caveat[]
  /** At least one step. Step 0 is the state the slide opens in. */
  steps: SlideStep[]
  /** Speaker notes. First the source deck's notes word for word, then the card text that moved off the slide. */
  notes: string[]
}
