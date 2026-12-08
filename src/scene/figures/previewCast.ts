/**
 * Who stands where in the figures preview, as a pure function of time, so a
 * capture at ?t=1.0 is the same every run. Positions use the store's floor
 * plan (see sim/layout.ts) so the product's cameras frame them the way they
 * frame the real crowd: the stream runs along the walkway, the queue stands
 * in the checkout zone and spills into the walkway.
 */
import type { FigureCrowd, FigureInstance } from './crowd'

export type PreviewView = 'wide' | 'close' | 'sheet'

type Motion =
  | { kind: 'stand' }
  /** Back and forth along the walkway, wrapping at the ends. */
  | { kind: 'lane'; x0: number; span: number; dir: 1 | -1; speed: number; start: number }
  /** A slow loop, the way people drift round a rack. */
  | { kind: 'loop'; cx: number; cz: number; radius: number; speed: number; start: number }
  /** Walk, stop, walk: shows the stride easing in and out. */
  | { kind: 'shuffle'; dirX: number; dirZ: number; speed: number; period: number; start: number }

interface Actor {
  x: number
  z: number
  heading: number
  variant: number
  staff: boolean
  bag: boolean
  emphasis: number
  /** What a stander is doing: 1 browsing at a rack, -1 queueing, 0 neither (see FigureInstance.activity). */
  activity: number
  motion: Motion
}

/** Small deterministic generator: the cast must not change between page loads. */
function mulberry(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const QUEUE_LENGTH = 14
const SHOPPER_VARIANTS = 11
const STAFF_VARIANTS = 2
/** The sheet: every body once, this far apart. */
export const SHEET_COUNT = SHOPPER_VARIANTS + STAFF_VARIANTS
export const SHEET_PITCH_M = 0.86
/** Length of the beat a stop-and-go figure paces. */
const PACE_M = 2.4

function stander(x: number, z: number, heading: number, variant: number): Actor {
  return { x, z, heading, variant, staff: false, bag: false, emphasis: 0, activity: 0, motion: { kind: 'stand' } }
}

function crowdCast(count: number): Actor[] {
  const rand = mulberry(20261208)
  const cast: Actor[] = []
  let next = 0
  const variant = (): number => next++ % SHOPPER_VARIANTS

  // A queue of fourteen from the counters back into the walkway. The last four stand in the through-route.
  const headX = 11.4
  const headZ = 1.2
  for (let k = 0; k < QUEUE_LENGTH; k++) {
    const x = headX - k * 0.16 + (rand() - 0.5) * 0.14
    const z = headZ + k * 0.62 + (rand() - 0.5) * 0.08
    const actor = stander(x, z, Math.PI + 0.25 + (rand() - 0.5) * 0.5, variant())
    actor.emphasis = z > 5.5 ? 1 : 0
    actor.activity = -1
    cast.push(actor)
  }

  // Two staff: one at the head of the queue, one walking over.
  cast.push({ ...stander(12.6, 0.4, -2.2, 0), staff: true })
  cast.push({ ...stander(4, 4.4, 0, 1), staff: true, motion: { kind: 'lane', x0: 1.5, span: 7, dir: 1, speed: 1.3, start: 0.3 } })

  // The stream: both directions along the walkway, people leaving carry bags.
  const streamCount = Math.max(0, Math.min(46, count - 60))
  for (let k = 0; k < streamCount; k++) {
    const dir = k % 2 === 0 ? 1 : -1
    const lane = dir > 0 ? 6.3 : 7.6
    cast.push({
      x: 0, z: lane + (rand() - 0.5) * 0.7, heading: 0, variant: variant(), staff: false, bag: dir > 0 && k % 3 === 0, emphasis: 0, activity: 0,
      motion: { kind: 'lane', x0: -14, span: 22, dir, speed: 1.05 + rand() * 0.4, start: (k / streamCount) * 22 + rand() * 0.6 },
    })
  }

  // Browsers in the sale zone: mostly standing, some drifting, one stop-and-go.
  const browseCount = Math.max(0, count - cast.length)
  for (let k = 0; k < browseCount; k++) {
    const x = -13 + rand() * 11
    const z = -2.4 + rand() * 6.2
    const actor = stander(x, z, rand() * Math.PI * 2, variant())
    if (k % 5 === 1) actor.motion = { kind: 'loop', cx: x, cz: z, radius: 0.8 + rand() * 0.9, speed: 0.7 + rand() * 0.3, start: rand() * 6 }
    else if (k % 7 === 3) actor.motion = { kind: 'shuffle', dirX: Math.cos(k), dirZ: Math.sin(k), speed: 0.5, period: 5 + rand() * 2, start: rand() * 5 }
    else actor.activity = 1
    actor.bag = k % 9 === 4
    cast.push(actor)
  }
  return cast
}

/** Everyone walking, in rows across the whole floor: the frame-time case for two full stores. */
function loadCast(count: number): Actor[] {
  const rand = mulberry(7)
  const cast: Actor[] = []
  const rows = Math.ceil(count / 30)
  for (let k = 0; k < count; k++) {
    const row = k % rows
    const dir = row % 2 === 0 ? 1 : -1
    cast.push({
      x: 0, z: -8.5 + (row / Math.max(1, rows - 1)) * 17, heading: 0, variant: k % SHOPPER_VARIANTS, staff: k % 40 === 39, bag: k % 4 === 0, emphasis: 0, activity: 0,
      motion: { kind: 'lane', x0: -14, span: 28, dir, speed: 1.0 + rand() * 0.5, start: rand() * 28 },
    })
  }
  return cast
}

/** Every variant alone: front row standing and facing the camera, back row caught mid-stride from the side. */
function sheetCast(): Actor[] {
  const cast: Actor[] = []
  for (let v = 0; v < SHEET_COUNT; v++) {
    const staff = v >= SHOPPER_VARIANTS
    const variant = staff ? v - SHOPPER_VARIANTS : v
    const x = (v - (SHEET_COUNT - 1) / 2) * SHEET_PITCH_M
    // The standing row alternates queueing and browsing, so both sets of gestures can be checked on every body.
    cast.push({ ...stander(x, 1.5, 0.35, variant), staff, bag: !staff && v % 2 === 1, activity: staff ? 0 : v % 2 === 0 ? -1 : 1 })
    cast.push({
      x, z: -1.7, heading: Math.PI / 2 - 0.5, variant, staff, bag: !staff && v % 2 === 0, emphasis: 0, activity: 0,
      motion: { kind: 'shuffle', dirX: 0, dirZ: 0, speed: 1.2, period: 1e9, start: v * 0.37 },
    })
  }
  return cast
}

export function buildCast(view: PreviewView, count: number, load: boolean): Actor[] {
  if (view === 'sheet') return sheetCast()
  return load ? loadCast(count) : crowdCast(count)
}

/** Reused for every write: the frame loop allocates nothing. */
const scratch: FigureInstance = { x: 0, z: 0, heading: 0, variant: 0, walk: 0 }

export function writeCast(crowd: FigureCrowd, cast: readonly Actor[], t: number): void {
  crowd.begin()
  for (let slot = 0; slot < cast.length; slot++) {
    const actor = cast[slot]
    const m = actor.motion
    scratch.x = actor.x
    scratch.z = actor.z
    scratch.heading = actor.heading
    scratch.walk = 0
    scratch.speed = 0
    scratch.walkedM = 0
    scratch.activity = actor.activity
    if (m.kind === 'lane') {
      const walked = m.start + m.speed * t
      const along = ((walked % m.span) + m.span) % m.span
      scratch.x = m.dir > 0 ? m.x0 + along : m.x0 + m.span - along
      scratch.z = actor.z + Math.sin(walked * 0.31 + slot) * 0.12
      scratch.heading = m.dir > 0 ? Math.PI / 2 : -Math.PI / 2
      scratch.walk = 1
      scratch.speed = m.speed
      scratch.walkedM = walked
    } else if (m.kind === 'loop') {
      const walked = m.start + m.speed * t
      const a = walked / m.radius
      scratch.x = m.cx + Math.cos(a) * m.radius
      scratch.z = m.cz + Math.sin(a) * m.radius
      // Tangent of the circle, in the engine's convention (0 faces +z).
      scratch.heading = Math.atan2(-Math.sin(a), Math.cos(a))
      scratch.walk = 1
      scratch.speed = m.speed
      scratch.walkedM = walked
    } else if (m.kind === 'shuffle') {
      // Speed rises and falls as a raised cosine, so the distance walked has a closed form.
      const phase = ((t + m.start) * Math.PI * 2) / m.period
      const pace = m.period > 1e6 ? 1 : (1 - Math.cos(phase)) / 2
      const walked = m.period > 1e6 ? m.start + m.speed * t : m.speed * ((t + m.start) / 2 - (m.period / (4 * Math.PI)) * Math.sin(phase))
      // Pace out and back over a short beat: position moves exactly as far as the stride says.
      const lap = ((walked % (2 * PACE_M)) + 2 * PACE_M) % (2 * PACE_M)
      const back = lap > PACE_M
      const reach = (back ? 2 * PACE_M - lap : lap) - PACE_M / 2
      scratch.x = actor.x + m.dirX * reach
      scratch.z = actor.z + m.dirZ * reach
      if (m.dirX !== 0 || m.dirZ !== 0) scratch.heading = Math.atan2(m.dirX, m.dirZ) + (back ? Math.PI : 0)
      scratch.walk = Math.min(1, pace * 2.2)
      scratch.speed = m.speed * pace
      scratch.walkedM = walked
    }
    // A gesture belongs to standing: it fades out as the figure starts to walk.
    scratch.activity *= 1 - scratch.walk
    scratch.variant = actor.variant
    scratch.staff = actor.staff
    scratch.bag = actor.bag
    scratch.emphasis = actor.emphasis
    scratch.outfit = slot * 7 + 3
    crowd.write(slot, scratch)
  }
  crowd.commit(t)
}
