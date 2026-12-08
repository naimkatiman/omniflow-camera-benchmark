/**
 * The figure crowd: the one thing the live layers need to know about figures.
 *
 *   const crowd = createFigureCrowd(256)
 *   scene.add(crowd.object)
 *   // every frame:
 *   crowd.begin()
 *   crowd.write(slot, { x, z, heading, variant, walk })
 *   crowd.commit(ambientTime)
 *
 * Behind it: one instanced mesh per body variant (so 300 figures are about
 * ten draws, plus ten in the shadow pass), one instanced quad batch for the
 * contact shadows, and a vertex shader that walks the figures without
 * skeletons. The meshes arrive asynchronously; until they do, write and
 * commit quietly do nothing, so callers need no loading state of their own.
 */
import {
  BufferGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, type MeshDepthMaterial, type MeshStandardMaterial,
} from 'three'
import { ContactShadows } from './contactShadow'
import { createFigureDepthMaterial, createFigureMaterial, setFigureClock, setFigureGait, setFigureMotion } from './figureShader'
import { loadFigureAssets, type FigureAssets, type FigureVariant } from './manifest'
import { SHOPPER_OUTFITS, STAFF_OUTFIT, hairTone, scarfTone, skinTone } from './palette'

export interface FigureInstance {
  /** World metres, in the parent's space. */
  x: number
  z: number
  /** Radians, 0 faces +z: the engine's heading, passed straight through. */
  heading: number
  /** Which body. Shoppers: ShopperView.variant (0 to 7). Staff: any stable number, it picks one of the staff bodies. */
  variant: number
  /**
   * A stable number for the person (any integer). Clothes, skin, hair, size
   * and rhythm are derived from it, and some people get one of the bodies
   * the engine's eight variants do not cover, so the same person looks the
   * same whichever slot they are drawn in. Without it the slot is used and
   * variant picks the body directly.
   */
  person?: number
  /** 0 standing, 1 walking. Ease it over a few frames so starts and stops are soft. */
  walk: number
  /** True draws a staff body in system blue. Default false. */
  staff?: boolean
  /**
   * Metres per second the figure is covering. Sets the length of the step (a
   * slow walker takes short steps instead of slow long ones), the arm swing
   * that goes with it and the forward lean. Default: a stroll.
   */
  speed?: number
  /**
   * What the figure is doing while it stands: 0 nothing in particular, up to
   * 1 browsing at a rack it faces (it looks down and now and then reaches
   * forward), down to -1 waiting in a queue (it looks ahead, more people take
   * out a phone). Ease it. Default 0.
   */
  activity?: number
  /** Which outfit from the palette (any integer, it wraps). Default: derived from the slot, so it is stable per person. */
  outfit?: number
  /** Shopping bag in hand: false or 0 hides it, true or 1 shows it; a fraction eases it in. Default hidden. */
  bag?: boolean | number
  /** 0 to 1. Shifts the clothes towards the blocked tone, for a figure standing in the walkway. Default 0. */
  emphasis?: number
  /** Size multiplier, 0 to 1. Default 1. Not for people coming and going: a person does not grow, use `fade`. */
  scale?: number
  /**
   * How much of the figure is there, 0 to 1, for easing a person in and out at full size: the body thins to
   * nothing as a screen-door pattern, and its shadows with it. Default 1.
   */
  fade?: number
  /**
   * Metres this figure has walked so far, if the caller tracks it. Without it
   * the crowd measures the distance between successive writes to the same
   * slot. Either way the stride follows distance, so feet do not slide.
   */
  walkedM?: number
}

export interface FigureCrowdOptions {
  /** 'ghost' draws pale, see-through figures without shadows, for areas the store cannot see. Default 'solid'. */
  look?: 'solid' | 'ghost'
  /** Cast into the key light's shadow map. Default true for solid figures. */
  castShadow?: boolean
  /** Soft dark patch under the feet. Default true for solid figures. */
  contactShadow?: boolean
  /** Render order of the figure meshes (the ghost look is transparent and may need to sort after floor layers). Default 0. */
  renderOrder?: number
  /** Render order of the contact shadows: after the floor marks they should darken. Default 9. */
  shadowRenderOrder?: number
}

export interface FigureCrowd {
  /** Add this to the scene (or to the store's group). Holds every mesh of the crowd. */
  readonly object: Group
  readonly capacity: number
  /** False until the meshes have loaded. Nothing is drawn before that. */
  readonly ready: boolean
  /** Resolves when the meshes have loaded; rejects if they cannot be loaded. */
  readonly whenReady: Promise<void>
  /** Start a frame: every slot is hidden until it is written again. */
  begin(): void
  /**
   * Draw one figure this frame. slot is a stable number below capacity for
   * as long as the same person is on screen: the crowd keeps that person's
   * stride and standing rhythm under it.
   */
  write(slot: number, figure: FigureInstance): void
  /** Upload the frame. timeS is the clock for standing figures' slow weight shift: pass a frozen clock for repeatable captures. */
  commit(timeS: number): void
  dispose(): void
}

/** Stride speed at which the forward lean is full. */
const FULL_LEAN_MPS = 1.4
const STROLL_MPS = 1.1
/**
 * Step length as a share of the body's full step: the share at a standstill
 * and what each metre per second adds. A queue shuffle (0.75 m/s) takes steps
 * two thirds as long as a brisk walk does.
 */
const STRIDE_AT_REST = 0.4
const STRIDE_PER_MPS = 0.36
const STRIDE_MIN = 0.4
/** Each person takes steps up to this much longer or shorter than the next at the same pace: two people walking side by side fall out of step. */
const STRIDE_SPREAD = 0.13
/** How many body variants the engine hands out. Bodies after these are given to people by the crowd. */
const ENGINE_VARIANTS = 8
/** Each person is up to this much broader or slighter than their body variant. */
const GIRTH_SPREAD = 0.07
/** A jump further than this between two frames is a cut in time, not a step. */
const TELEPORT_M = 1.5
/** Each person is up to this much taller or shorter than their body variant. */
const HEIGHT_SPREAD = 0.04
const REFERENCE_HEIGHT_M = 1.7
const TAU = Math.PI * 2

/** Reduced motion: null follows the system setting. */
let motionOverride: boolean | null = null
const reducedQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null

function applyMotion(): void {
  const reduced = motionOverride ?? reducedQuery?.matches ?? false
  setFigureMotion(!reduced)
}
reducedQuery?.addEventListener('change', applyMotion)
applyMotion()

/**
 * How strongly walking figures are posed, 0 to 1, for every crowd at once.
 * Lower it when the simulation is played fast, so a crowd at 30x glides
 * instead of flailing. Standing figures are not affected.
 */
export function setFigureGaitStrength(strength: number): void {
  setFigureGait(strength)
}

/** Step length for a pace, as a share of the full step. */
function strideShare(speedMps: number): number {
  return Math.min(1, Math.max(STRIDE_MIN, STRIDE_AT_REST + STRIDE_PER_MPS * speedMps))
}

/**
 * Force reduced motion on or off, or pass null to follow the system setting
 * again. Under reduced motion limbs rest and standing figures do not sway;
 * figures still move to where the simulation puts them.
 */
export function setFigureReducedMotion(reduced: boolean | null): void {
  motionOverride = reduced
  applyMotion()
}

/** Stable pseudo-random number in [0, 1) for a slot or a person and a channel. */
function hash(key: number, channel: number): number {
  // Folded first: the sine of a number in the millions loses the digits that tell two people apart.
  const v = Math.sin((key % 9973) * 127.1 + channel * 311.7 + 1.3) * 43758.5453
  return v - Math.floor(v)
}

interface SharedMaterials {
  lit: MeshStandardMaterial
  depth: MeshDepthMaterial
}

/** Materials are shared by every crowd with the same look, so two stores cost no extra programs. */
const materialCache = new Map<string, SharedMaterials>()

function materialsFor(variant: FigureVariant, ghost: boolean): SharedMaterials {
  const key = `${variant.index}:${ghost ? 'ghost' : 'solid'}`
  let entry = materialCache.get(key)
  if (!entry) {
    entry = { lit: createFigureMaterial(variant, { ghost }), depth: createFigureDepthMaterial(variant) }
    materialCache.set(key, entry)
  }
  return entry
}

interface Batch {
  variant: FigureVariant
  mesh: InstancedMesh<BufferGeometry, MeshStandardMaterial>
  gait: InstancedBufferAttribute
  look: InstancedBufferAttribute
  state: InstancedBufferAttribute
  fade: InstancedBufferAttribute
  count: number
  /** Metres covered by one full gait cycle at scale 1. */
  cycleM: number
}

class Crowd implements FigureCrowd {
  readonly object = new Group()
  readonly capacity: number
  readonly whenReady: Promise<void>
  ready = false

  private readonly ghost: boolean
  private readonly castShadow: boolean
  private readonly renderOrder: number
  private readonly shadows: ContactShadows | null
  private batches: Batch[] = []
  private shopperBatches: Batch[] = []
  private staffBatches: Batch[] = []
  private frame = 1
  /** Per slot: where it was last frame (or how far it had walked), how far through its gait cycle it is, and when it was last written. */
  private readonly lastX: Float32Array
  private readonly lastZ: Float32Array
  private readonly lastWalked: Float32Array
  private readonly cycle: Float32Array
  private readonly seen: Uint32Array

  constructor(capacity: number, options: FigureCrowdOptions) {
    this.capacity = capacity
    this.ghost = options.look === 'ghost'
    this.castShadow = options.castShadow ?? !this.ghost
    this.renderOrder = options.renderOrder ?? 0
    this.shadows = options.contactShadow ?? !this.ghost ? new ContactShadows(capacity, options.shadowRenderOrder ?? 9) : null
    this.lastX = new Float32Array(capacity)
    this.lastZ = new Float32Array(capacity)
    this.lastWalked = new Float32Array(capacity)
    this.cycle = new Float32Array(capacity)
    this.seen = new Uint32Array(capacity)
    if (this.shadows) this.object.add(this.shadows.mesh)
    this.whenReady = loadFigureAssets().then((assets) => this.build(assets))
    // The promise is also exposed; a caller that ignores it must not get an unhandled rejection on top of an empty floor.
    this.whenReady.catch(() => undefined)
  }

  private build(assets: FigureAssets): void {
    const { capacity } = this
    this.batches = assets.manifest.variants.map((variant, i) => {
      // Each crowd owns a copy of the vertex data (a few kilobytes per variant). Sharing the buffers between
      // crowds would let one crowd's dispose free the buffers another is still drawing with.
      const geometry: BufferGeometry = assets.geometries[i].clone()
      const gait = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
      const look = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
      const state = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
      const fade = new InstancedBufferAttribute(new Float32Array(capacity).fill(1), 1)
      for (const attribute of [gait, look, state, fade]) attribute.setUsage(DynamicDrawUsage)
      geometry.setAttribute('aGait', gait)
      geometry.setAttribute('aLook', look)
      geometry.setAttribute('aState', state)
      geometry.setAttribute('aFade', fade)
      const materials = materialsFor(variant, this.ghost)
      const mesh = new InstancedMesh(geometry, materials.lit, capacity)
      mesh.customDepthMaterial = materials.depth
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.count = 0
      mesh.castShadow = this.castShadow
      mesh.receiveShadow = !this.ghost
      // Instances move every frame, so bounds computed at creation would cull them wrongly.
      mesh.frustumCulled = false
      mesh.renderOrder = this.renderOrder
      mesh.name = variant.mesh
      this.object.add(mesh)
      return { variant, mesh, gait, look, state, fade, count: 0, cycleM: variant.gait.halfStep * 4 }
    })
    this.shopperBatches = assets.manifest.shoppers.map((i) => this.batches[i])
    this.staffBatches = assets.manifest.staff.map((i) => this.batches[i])
    this.ready = true
  }

  begin(): void {
    for (const batch of this.batches) batch.count = 0
    this.shadows?.begin()
  }

  write(slot: number, figure: FigureInstance): void {
    if (!this.ready || slot < 0 || slot >= this.capacity) return
    const cast = figure.staff ? this.staffBatches : this.shopperBatches
    // Everything personal hangs off this number.
    const who = figure.person === undefined ? slot : Math.abs(Math.trunc(figure.person))
    let body = ((figure.variant % cast.length) + cast.length) % cast.length
    if (figure.person !== undefined && !figure.staff && cast.length > ENGINE_VARIANTS) {
      // The engine knows eight bodies. Every body gets an equal share of the crowd: people drawn for one of
      // the later bodies wear it, the others keep the engine's.
      const drawn = Math.floor(hash(who, 8) * cast.length)
      body = drawn < ENGINE_VARIANTS ? ((figure.variant % ENGINE_VARIANTS) + ENGINE_VARIANTS) % ENGINE_VARIANTS : drawn
    }
    const batch = cast[body]
    if (batch.count >= this.capacity) return
    const k = batch.count++
    const { variant } = batch

    // Each person is a little taller or shorter, broader or slighter than the body they share with others.
    const fade = Math.min(1, Math.max(0, figure.fade ?? 1))
    const scale = figure.scale ?? 1
    const size = scale * (1 + (hash(who, 1) - 0.5) * 2 * HEIGHT_SPREAD)
    const girth = size * (1 + (hash(who, 6) - 0.5) * 2 * GIRTH_SPREAD)
    const m = batch.mesh.instanceMatrix.array
    const o = k * 16
    const c = Math.cos(figure.heading) * girth
    const s = Math.sin(figure.heading) * girth
    m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0
    m[o + 4] = 0; m[o + 5] = size; m[o + 6] = 0; m[o + 7] = 0
    m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0
    m[o + 12] = figure.x; m[o + 13] = 0; m[o + 14] = figure.z; m[o + 15] = 1

    // The length of the step follows the pace, and the cycle follows the distance covered at that step
    // length, so a planted foot stays where it was put down. Each slot starts somewhere else in the cycle
    // so a crowd never marches in step.
    const speed = figure.speed ?? STROLL_MPS
    const stride = strideShare(speed) * (1 + (hash(who, 7) - 0.5) * 2 * STRIDE_SPREAD)
    const cycleM = batch.cycleM * stride * Math.max(girth, 0.05)
    if (this.seen[slot] === this.frame - 1) {
      const d = figure.walkedM !== undefined
        ? figure.walkedM - this.lastWalked[slot]
        : Math.hypot(figure.x - this.lastX[slot], figure.z - this.lastZ[slot])
      // Walked distance only ever grows; a drop means the slot now holds someone else.
      if (d < 0) this.cycle[slot] = hash(who, 2)
      else if (d < TELEPORT_M) this.cycle[slot] = (this.cycle[slot] + d / cycleM) % 1
    } else {
      this.cycle[slot] = hash(who, 2)
    }
    const cycle = this.cycle[slot]
    this.lastX[slot] = figure.x
    this.lastZ[slot] = figure.z
    this.lastWalked[slot] = figure.walkedM ?? 0
    this.seen[slot] = this.frame

    const walk = Math.min(1, Math.max(0, figure.walk))
    const g = batch.gait.array
    const q = k * 4
    g[q] = cycle
    g[q + 1] = walk
    g[q + 2] = Math.min(1.3, speed / FULL_LEAN_MPS)
    g[q + 3] = hash(who, 3) * TAU

    const pick = Math.abs(Math.trunc(figure.outfit ?? hash(who, 4) * 9973))
    const outfit = figure.staff ? STAFF_OUTFIT : SHOPPER_OUTFITS[pick % SHOPPER_OUTFITS.length]
    const l = batch.look.array
    l[q] = outfit.top
    // A baju kurung is one cloth: the skirt takes the tone of the tunic.
    l[q + 1] = variant.matchingSet ? outfit.top : outfit.bottom
    l[q + 2] = variant.headwear === 'scarf' && !figure.staff ? scarfTone(pick, outfit.top) : hairTone(hash(who, 9))
    l[q + 3] = skinTone(hash(who, 5))

    const st = batch.state.array
    st[q] = typeof figure.bag === 'number' ? Math.min(1, Math.max(0, figure.bag)) : figure.bag ? 1 : 0
    st[q + 1] = figure.emphasis ?? 0
    st[q + 2] = stride
    st[q + 3] = Math.min(1, Math.max(-1, figure.activity ?? 0))
    batch.fade.array[k] = fade

    const heightScale = variant.height / REFERENCE_HEIGHT_M
    this.shadows?.add(figure.x, figure.z, figure.heading, heightScale * size, g[q], walk, (variant.gait.halfStep * stride) / heightScale, Math.min(1, scale) * fade)
  }

  commit(timeS: number): void {
    if (!this.ready) return
    setFigureClock(timeS)
    for (const batch of this.batches) {
      const n = batch.count
      batch.mesh.count = n
      const matrix = batch.mesh.instanceMatrix
      matrix.clearUpdateRanges()
      matrix.addUpdateRange(0, n * 16)
      matrix.needsUpdate = true
      for (const attribute of [batch.gait, batch.look, batch.state]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, n * 4)
        attribute.needsUpdate = true
      }
      batch.fade.clearUpdateRanges()
      batch.fade.addUpdateRange(0, n)
      batch.fade.needsUpdate = true
    }
    this.shadows?.end()
    this.frame++
  }

  /**
   * Frees the GPU buffers. The crowd stays usable: drawing it again uploads
   * them again, so a component that is unmounted and remounted (as React's
   * strict mode does on purpose) keeps working with the same crowd.
   */
  dispose(): void {
    for (const batch of this.batches) {
      batch.mesh.geometry.dispose()
      batch.mesh.dispose()
    }
    this.shadows?.dispose()
  }
}

/**
 * A crowd of up to `capacity` figures. Returns at once; the meshes load in
 * the background and appear when ready.
 */
export function createFigureCrowd(capacity: number, options: FigureCrowdOptions = {}): FigureCrowd {
  if (!Number.isInteger(capacity) || capacity < 1) throw new Error(`createFigureCrowd: capacity must be a positive integer, got ${capacity}`)
  return new Crowd(capacity, options)
}
