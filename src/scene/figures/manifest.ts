/**
 * Loads the figure meshes (public/models/figures.glb) and their manifest
 * (public/models/figures.json), both written by blender/figures/make_figures.py.
 * Loaded once and shared: two stores in the comparison draw the same vertex
 * buffers and the same shader programs.
 */
import { Mesh, type BufferGeometry } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

/** A joint centre: [height, fore and aft] in metres, in the figure's own space. */
export type Pivot = readonly [number, number]

export type Headwear = 'none' | 'scarf' | 'hat'

export interface FigureVariant {
  index: number
  /** Mesh name inside the GLB. */
  mesh: string
  name: string
  kind: 'shopper' | 'staff'
  /** Metres from the floor to the top of the head or headwear. */
  height: number
  triangles: number
  /** A scarf takes a cloth tone instead of a hair tone. */
  headwear: Headwear
  /** Top and skirt are one garment set and take neighbouring tones. */
  matchingSet: boolean
  /** neck is where the head turns and nods. */
  pivots: { hip: Pivot; knee: Pivot; ankle: Pivot; shoulder: Pivot; elbow: Pivot; hand: Pivot; neck: Pivot }
  gait: {
    /** Half a step in metres: one gait cycle covers four of these. */
    halfStep: number
    kneeFlex: number
    armSwing: number
    /** Hip to ankle, metres. */
    legLength: number
    /** 1 when the bag hangs from the left hand, -1 from the right. */
    bagSide: number
    /** Sideways position of the hand that carries the bag, metres: the point the bag folds away to. */
    bagX: number
  }
  shoulderWidth: number
  /** Sideways position of the left shoulder and elbow joints, metres: what the arms turn about when the hands fold across the body. */
  arm: { shoulderX: number; elbowX: number }
}

export interface FigureManifest {
  variants: readonly FigureVariant[]
  /** Variant indices of the shopper cast, in ShopperView.variant order. */
  shoppers: readonly number[]
  staff: readonly number[]
}

export interface FigureAssets {
  manifest: FigureManifest
  /**
   * One geometry per variant, indexed like manifest.variants. Attributes: position, normal, _fig
   * (limb, upper weight, lower weight, region; on the trunk the upper weight is the share of the head's turn).
   */
  geometries: readonly BufferGeometry[]
}

const BASE = import.meta.env.BASE_URL
export const FIGURES_GLB_URL = `${BASE}models/figures.glb`
export const FIGURES_JSON_URL = `${BASE}models/figures.json`

type Json = Record<string, unknown>

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function num(source: Json, key: string, where: string): number {
  const value = source[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`figures.json: ${where}.${key} is not a number`)
  return value
}

function text(source: Json, key: string, where: string): string {
  const value = source[key]
  if (typeof value !== 'string') throw new Error(`figures.json: ${where}.${key} is not text`)
  return value
}

function record(source: Json, key: string, where: string): Json {
  const value = source[key]
  if (!isRecord(value)) throw new Error(`figures.json: ${where}.${key} is missing`)
  return value
}

function pivot(source: Json, key: string, where: string): Pivot {
  const value = source[key]
  if (!Array.isArray(value) || value.length !== 2 || typeof value[0] !== 'number' || typeof value[1] !== 'number') {
    throw new Error(`figures.json: ${where}.${key} is not a [height, fore-aft] pair`)
  }
  return [value[0], value[1]]
}

function indices(source: Json, key: string, limit: number): number[] {
  const value = source[key]
  if (!Array.isArray(value) || value.length === 0) throw new Error(`figures.json: ${key} is empty`)
  return value.map((entry: unknown) => {
    if (typeof entry !== 'number' || !Number.isInteger(entry) || entry < 0 || entry >= limit) throw new Error(`figures.json: ${key} points outside the variants`)
    return entry
  })
}

function parseVariant(raw: unknown, index: number): FigureVariant {
  const where = `variants[${index}]`
  if (!isRecord(raw)) throw new Error(`figures.json: ${where} is not an object`)
  const kind = text(raw, 'kind', where)
  if (kind !== 'shopper' && kind !== 'staff') throw new Error(`figures.json: ${where}.kind is ${kind}`)
  const headwear = text(raw, 'headwear', where)
  if (headwear !== 'none' && headwear !== 'scarf' && headwear !== 'hat') throw new Error(`figures.json: ${where}.headwear is ${headwear}`)
  const pivots = record(raw, 'pivots', where)
  const gait = record(raw, 'gait', where)
  const arm = record(raw, 'arm', where)
  return {
    index,
    mesh: text(raw, 'mesh', where),
    name: text(raw, 'name', where),
    kind,
    height: num(raw, 'height', where),
    triangles: num(raw, 'triangles', where),
    headwear,
    matchingSet: raw.matchingSet === true,
    pivots: {
      hip: pivot(pivots, 'hip', where),
      knee: pivot(pivots, 'knee', where),
      ankle: pivot(pivots, 'ankle', where),
      shoulder: pivot(pivots, 'shoulder', where),
      elbow: pivot(pivots, 'elbow', where),
      hand: pivot(pivots, 'hand', where),
      neck: pivot(pivots, 'neck', where),
    },
    gait: {
      halfStep: num(gait, 'halfStep', where),
      kneeFlex: num(gait, 'kneeFlex', where),
      armSwing: num(gait, 'armSwing', where),
      legLength: num(gait, 'legLength', where),
      bagSide: num(gait, 'bagSide', where),
      bagX: num(gait, 'bagX', where),
    },
    shoulderWidth: num(raw, 'shoulderWidth', where),
    arm: { shoulderX: num(arm, 'shoulderX', where), elbowX: num(arm, 'elbowX', where) },
  }
}

/** Checks the manifest instead of trusting it: a stale or hand-edited file fails here with a message, not in the shader. */
export function parseFigureManifest(raw: unknown): FigureManifest {
  if (!isRecord(raw) || !Array.isArray(raw.variants)) throw new Error('figures.json: no variants')
  const variants = raw.variants.map(parseVariant)
  return { variants, shoppers: indices(raw, 'shoppers', variants.length), staff: indices(raw, 'staff', variants.length) }
}

/** Address of the folder both files are fetched from, with its closing slash. The app's own models folder unless a caller names another. */
let directory = `${BASE}models/`

async function load(): Promise<FigureAssets> {
  const [response, gltf] = await Promise.all([fetch(`${directory}figures.json`), new GLTFLoader().loadAsync(`${directory}figures.glb`)])
  if (!response.ok) throw new Error(`figures.json: HTTP ${response.status}`)
  const manifest = parseFigureManifest(await response.json())
  const byName = new Map<string, BufferGeometry>()
  gltf.scene.traverse((node) => {
    if (node instanceof Mesh) byName.set(node.name, node.geometry as BufferGeometry)
  })
  const geometries = manifest.variants.map((variant) => {
    const geometry = byName.get(variant.mesh)
    if (!geometry) throw new Error(`figures.glb: mesh ${variant.mesh} is missing`)
    if (!geometry.getAttribute('_fig')) throw new Error(`figures.glb: mesh ${variant.mesh} has no _fig attribute`)
    return geometry
  })
  return { manifest, geometries }
}

let pending: Promise<FigureAssets> | null = null

/**
 * The figure meshes and manifest. The first call starts the download; every later call shares it.
 * `base` is for a host that is not the app (the world kit in src/kit, which ships both files beside its own module):
 * the address of the folder that holds figures.glb and figures.json, with its closing slash. It applies to this
 * download and any later retry.
 */
export function loadFigureAssets(base?: string): Promise<FigureAssets> {
  if (base !== undefined && pending === null) directory = base
  pending ??= load().catch((error: unknown) => {
    // Let a later mount try again instead of caching the failure for the life of the page.
    pending = null
    throw error
  })
  return pending
}
