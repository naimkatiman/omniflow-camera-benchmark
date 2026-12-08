/**
 * Development-only export of the running scene for Blender. Loaded behind
 * `?export=1` on the dev server and never part of a production build.
 *
 * Two products, both sent to the driving script (scripts/blender-lib.mjs)
 * through a function it exposes on the page:
 *   static: the code-built store with its lightmap coordinates, for the bake.
 *   shot:   every solid in the current frame plus the camera, for the Cycles
 *           target renders. What a glTF file cannot carry is handled here:
 *           the patterned floor is rendered top-down into an albedo texture,
 *           the figures are posed and dressed on the CPU (exportFigures.ts),
 *           and every shader-drawn layer (heat, zone washes, floor marks,
 *           routes, text) is rendered from the shot camera into a linear EXR
 *           that the renderer lays back over its frame.
 */
import {
  AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, HalfFloatType, InstancedMesh,
  LinearSRGBColorSpace, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, RGBAFormat, SRGBColorSpace, Scene,
  UnsignedByteType, Vector3, WebGLRenderTarget, type Material, type Object3D, type PerspectiveCamera, type Vector2, type WebGLRenderer,
} from 'three'
import { EXRExporter } from 'three/examples/jsm/exporters/EXRExporter.js'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { STORE } from '../../sim/layout'
import { color } from '../../theme/tokens'
import { rigState } from '../CameraRig'
import { floorMaterial } from '../FloorMaterial'
import { storeGeometry } from '../build'
import { compareState } from '../compareState'
import { SLAB, SLAB_RECT, TABLE_Y } from '../dims'
import {
  E_SIDE, E_UP, FILL_COLOR, FILL_DIR, FILL_INTENSITY, GROUND_COLOR, KEY_COLOR, KEY_DIR, KEY_INTENSITY, SKY_COLOR, SKY_INTENSITY, paint, unlit,
} from '../lighting'
import { festiveLook } from '../materials'
import { ATLAS_SIZE } from './atlas'
import { isFigureMesh, poseFigures } from './exportFigures'

type Save = (name: string, base64: string, last: boolean) => Promise<void>
interface ExportWindow {
  __omniSave?: Save
  __omniExport?: ExportApi
  __camera?: { target?: [number, number, number]; preset?: string }
}

export interface ExportApi {
  staticModel: () => Promise<Record<string, unknown>>
  shot: () => Promise<Record<string, unknown>>
}

const FLOOR_TEXTURE_WIDTH = 4096
const OVERLAY_SAMPLES = 4
const CHUNK_BYTES = 3 * 1024 * 1024
/** Name prefix of an exported mesh that must not cast a shadow. Mirrored in blender/render_targets.py. */
const NO_SHADOW_PREFIX = 'ns__'

const rgb = (c: Color): [number, number, number] => [c.r, c.g, c.b]

/** The light rig as numbers, so the Blender scripts rebuild it from the same constants the page uses. */
function rigMeta(): Record<string, unknown> {
  return {
    keyDir: KEY_DIR.toArray(), keyIntensity: KEY_INTENSITY, keyColor: rgb(KEY_COLOR),
    fillDir: FILL_DIR.toArray(), fillIntensity: FILL_INTENSITY, fillColor: rgb(FILL_COLOR),
    skyIntensity: SKY_INTENSITY, skyColor: rgb(SKY_COLOR), groundColor: rgb(GROUND_COLOR),
    exposureUp: E_UP, exposureSide: E_SIDE,
    tableY: TABLE_Y, tableColor: rgb(paint(color.paper, E_UP)), backdrop: rgb(unlit(color.paper)),
    floorColor: rgb(paint(color.floor, E_UP)),
    slabRect: SLAB_RECT, slabCornerRadius: SLAB.cornerRadius, store: STORE, atlasSize: ATLAS_SIZE,
  }
}

async function send(name: string, bytes: Uint8Array): Promise<void> {
  const save = (window as unknown as ExportWindow).__omniSave
  if (!save) throw new Error('export: no receiver on the page')
  for (let offset = 0; offset === 0 || offset < bytes.length; offset += CHUNK_BYTES) {
    const part = bytes.subarray(offset, Math.min(bytes.length, offset + CHUNK_BYTES))
    let binary = ''
    for (let i = 0; i < part.length; i += 0x8000) binary += String.fromCharCode(...part.subarray(i, i + 0x8000))
    await save(name, btoa(binary), offset + CHUNK_BYTES >= bytes.length)
  }
}

async function toGlb(scene: Scene): Promise<Uint8Array> {
  const result = await new GLTFExporter().parseAsync(scene, { binary: true, maxTextureSize: 8192 })
  if (!(result instanceof ArrayBuffer)) throw new Error('export: expected a binary glTF')
  return new Uint8Array(result)
}

/** Position, normal, colour and one uv set: everything Blender needs and nothing the exporter trips over. */
function plainGeometry(source: BufferGeometry, uvFrom: 'uv' | 'uv1' | null): BufferGeometry {
  const geo = new BufferGeometry()
  for (const name of ['position', 'normal', 'color'] as const) {
    const attribute = source.getAttribute(name)
    if (attribute) geo.setAttribute(name, attribute)
  }
  const uv = uvFrom ? source.getAttribute(uvFrom) : undefined
  if (uv) geo.setAttribute('uv', uv)
  if (source.index) geo.setIndex(source.index)
  return geo
}

/**
 * A digest of the static model that survives a last-bit difference in a
 * float: positions to a tenth of a millimetre, lightmap coordinates to a
 * sixteenth of a texel, colours to three decimals.
 */
async function geometryHash(parts: BufferGeometry[]): Promise<string> {
  const chunks: Int32Array[] = []
  for (const geo of parts) {
    for (const [name, scale] of [['position', 1e4], ['uv1', ATLAS_SIZE * 16], ['color', 1e3]] as const) {
      const attribute = geo.getAttribute(name)
      if (!attribute) continue
      const source = attribute.array
      const rounded = new Int32Array(source.length)
      for (let i = 0; i < source.length; i++) rounded[i] = Math.round(source[i] * scale)
      chunks.push(rounded)
    }
  }
  const total = chunks.reduce((n, c) => n + c.byteLength, 0)
  const all = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    all.set(new Uint8Array(c.buffer), offset)
    offset += c.byteLength
  }
  const digest = await crypto.subtle.digest('SHA-256', all)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function exportStatic(): Promise<Record<string, unknown>> {
  const store = storeGeometry()
  const scene = new Scene()
  const add = (name: string, source: BufferGeometry, roughness: number, tint?: Color): void => {
    const geo = plainGeometry(source, 'uv1')
    const material = new MeshStandardMaterial({ vertexColors: !tint, color: tint ?? new Color(1, 1, 1), roughness, metalness: 0 })
    material.name = name
    const mesh = new Mesh(geo, material)
    mesh.name = name
    scene.add(mesh)
  }
  add('matte', store.matte, 0.92)
  add('satin', store.satin, 0.38)
  add('floor', store.floor, 0.58, paint(color.floor, E_UP))
  const glb = await toGlb(scene)
  await send('static.glb', glb)
  return {
    ...rigMeta(),
    hash: await geometryHash([store.matte, store.satin, store.floor]),
    triangles: store.triangles,
    lightmapDensity: store.lightmapDensity,
    bytes: glb.length,
  }
}

interface Parts { solids: Mesh[]; figures: InstancedMesh[]; overlay: Mesh[]; floors: Mesh[]; lights: Object3D[] }

function isTable(material: Material): boolean {
  return material.customProgramCacheKey() === 'omniflow-table'
}

/** Sorts every visible mesh of the frame by how it can reach Blender. */
function collect(scene: Scene): Parts {
  const parts: Parts = { solids: [], figures: [], overlay: [], floors: [], lights: [] }
  scene.updateMatrixWorld(true)
  scene.traverseVisible((object) => {
    if ((object as { isLight?: boolean }).isLight) parts.lights.push(object)
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
    if (!material || !material.visible || material.colorWrite === false) return
    if (mesh instanceof InstancedMesh && mesh.count === 0) return
    if (material === floorMaterial) parts.floors.push(mesh)
    else if (isTable(material) || isContactShadow(mesh)) return
    else if (isFigureMesh(mesh)) parts.figures.push(mesh as InstancedMesh)
    else if (isShaderDrawn(mesh, material)) parts.overlay.push(mesh)
    else parts.solids.push(mesh)
  })
  return parts
}

/** The painted patch under each figure stands in for a shadow the offline renderer casts for real. */
function isContactShadow(mesh: Mesh): boolean {
  return mesh.geometry.getAttribute('aBase') !== undefined && mesh.geometry.getAttribute('aStep') !== undefined
}

/** Custom shaders and text glyph quads: drawn by programs a glTF material cannot describe. */
function isShaderDrawn(mesh: Mesh, material: Material): boolean {
  const flags = material as { isShaderMaterial?: boolean; isRawShaderMaterial?: boolean }
  if (flags.isShaderMaterial || flags.isRawShaderMaterial) return true
  const geometry = mesh.geometry as { isInstancedBufferGeometry?: boolean }
  if (geometry.isInstancedBufferGeometry) return true
  return 'text' in mesh && 'sync' in mesh
}

/** Runs `draw` with only the listed meshes visible, then puts every visibility back. */
function withOnly(scene: Scene, keep: Set<Object3D>, draw: () => void): void {
  const hidden: Object3D[] = []
  scene.traverse((object) => {
    const mesh = object as Mesh
    const drawable = mesh.isMesh || (object as { isLine?: boolean }).isLine || (object as { isPoints?: boolean }).isPoints
    if (drawable && object.visible && !keep.has(object)) {
      object.visible = false
      hidden.push(object)
    }
  })
  try {
    draw()
  } finally {
    for (const object of hidden) object.visible = true
  }
}

interface Saved { target: ReturnType<WebGLRenderer['getRenderTarget']>; autoClear: boolean; background: Scene['background']; clear: Color; alpha: number }

function saveState(gl: WebGLRenderer, scene: Scene): Saved {
  return { target: gl.getRenderTarget(), autoClear: gl.autoClear, background: scene.background, clear: gl.getClearColor(new Color()), alpha: gl.getClearAlpha() }
}

function restoreState(gl: WebGLRenderer, scene: Scene, s: Saved): void {
  gl.setRenderTarget(s.target)
  gl.autoClear = s.autoClear
  gl.setClearColor(s.clear, s.alpha)
  scene.background = s.background
}

/**
 * The floor as paint: its tiles, joints, zone inlays and chevrons, rendered
 * straight down under a light that returns the albedo unchanged. West is left
 * and north is up, as in the plan.
 */
function floorAlbedo(gl: WebGLRenderer, scene: Scene, parts: Parts): CanvasTexture {
  const floor = parts.floors[0]
  const origin = new Vector3().setFromMatrixPosition(floor.matrixWorld)
  const width = FLOOR_TEXTURE_WIDTH
  const height = Math.round((width * (STORE.z1 - STORE.z0)) / (STORE.x1 - STORE.x0))
  const camera = new OrthographicCamera(STORE.x0, STORE.x1, -STORE.z0, -STORE.z1, 1, 100)
  camera.up.set(0, 0, -1)
  camera.position.set(origin.x, 50, origin.z)
  camera.lookAt(origin.x, 0, origin.z)
  camera.updateMatrixWorld()
  const target = new WebGLRenderTarget(width, height, { type: UnsignedByteType, format: RGBAFormat, samples: 4, colorSpace: SRGBColorSpace })
  // Lambert under an ambient light of pi returns the albedo itself.
  const flat = new AmbientLight(0xffffff, Math.PI)
  const keep = new Set<Object3D>([floor])
  const state = saveState(gl, scene)
  const shadows = gl.shadowMap.enabled
  // The baked sky light scales ambient light, and this is ambient light: without this the paint would carry the bake.
  const occlusion = floorMaterial.aoMapIntensity
  floorMaterial.aoMapIntensity = 0
  for (const light of parts.lights) light.visible = false
  scene.add(flat)
  scene.background = null
  gl.shadowMap.enabled = false
  const pixels = new Uint8Array(width * height * 4)
  try {
    gl.setRenderTarget(target)
    gl.setClearColor(0x000000, 0)
    gl.autoClear = true
    withOnly(scene, keep, () => gl.render(scene, camera))
    gl.readRenderTargetPixels(target, 0, 0, width, height, pixels)
  } finally {
    scene.remove(flat)
    floorMaterial.aoMapIntensity = occlusion
    for (const light of parts.lights) light.visible = true
    gl.shadowMap.enabled = shadows
    gl.shadowMap.needsUpdate = true
    restoreState(gl, scene, state)
    target.dispose()
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('export: no 2d canvas')
  const image = context.createImageData(width, height)
  // The frame buffer is read bottom row first; a canvas wants the top row first.
  for (let y = 0; y < height; y++) image.data.set(pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4)
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255
  context.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/**
 * The shader-drawn layers as the shot camera sees them: linear light,
 * premultiplied by coverage, hidden where a solid stands in front. Laid over
 * the offline render before its tone curve, they land where the page draws them.
 */
async function overlayExr(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, parts: Parts, width: number, height: number): Promise<Uint8Array> {
  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, format: RGBAFormat, samples: OVERLAY_SAMPLES, colorSpace: LinearSRGBColorSpace })
  const depthOnly = new MeshBasicMaterial({ colorWrite: false })
  // What writes depth hides what is behind it. (The festive frames are always in the see-through pass, and write depth while they stand.)
  const occluders = new Set<Object3D>(parts.solids.filter((m) => {
    const material = Array.isArray(m.material) ? m.material[0] : m.material
    return material.depthWrite && material.opacity > 0.98
  }))
  for (const floor of parts.floors) occluders.add(floor)
  const state = saveState(gl, scene)
  try {
    scene.background = null
    gl.setRenderTarget(target)
    gl.setClearColor(0x000000, 0)
    gl.autoClear = false
    gl.clear(true, true, true)
    scene.overrideMaterial = depthOnly
    withOnly(scene, occluders, () => gl.render(scene, camera))
    scene.overrideMaterial = null
    // Figures hide what is behind them in the pose their own shader gives them.
    const bodies = parts.figures.filter((m) => !(m.material as Material).transparent)
    for (const body of bodies) (body.material as Material).colorWrite = false
    try {
      withOnly(scene, new Set<Object3D>(bodies), () => gl.render(scene, camera))
    } finally {
      for (const body of bodies) (body.material as Material).colorWrite = true
    }
    withOnly(scene, new Set<Object3D>(parts.overlay), () => gl.render(scene, camera))
    return await new EXRExporter().parse(gl, target, { type: HalfFloatType })
  } finally {
    scene.overrideMaterial = null
    restoreState(gl, scene, state)
    target.dispose()
    depthOnly.dispose()
  }
}

/** Deepest a pleat may be for the offline render, as a share of the distance from one pleat to the next. */
const PLEAT_DEPTH_TO_PITCH = 0.3

/** Cloth that is reshaped every frame: the fitting room curtains. Double sided, vertex painted, indexed. */
function isCloth(mesh: Mesh, material: Material): boolean {
  const position = mesh.geometry.getAttribute('position') as BufferAttribute | undefined
  return material.side === DoubleSide && material.vertexColors && mesh.geometry.index !== null && position?.usage === DynamicDrawUsage
}

/**
 * A curtain drawn back is a stack of pleats three centimetres apart and three times as deep. Path traced, no light
 * reaches the bottom of them and the whole curtain renders as a dark slab, which is not what the page shows (its
 * shadow map cannot resolve a pleat). For the export each piece of cloth gets its pleats made no deeper than a
 * share of their pitch: a closed curtain is left as it is, a gathered one becomes a shallow ripple.
 */
function relaxPleats(source: BufferGeometry): BufferGeometry {
  const geo = plainGeometry(source, null)
  const from = source.getAttribute('position')
  const index = source.index
  if (!index) return geo
  const pos = new Float32Array(from.array as Float32Array)
  // Pieces of cloth are the connected parts of the mesh.
  const parent = new Int32Array(from.count)
  for (let i = 0; i < parent.length; i++) parent[i] = i
  const find = (start: number): number => {
    let i = start
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = find(index.getX(i))
    parent[find(index.getX(i + 1))] = a
    parent[find(index.getX(i + 2))] = a
  }
  const pieces = new Map<number, number[]>()
  for (let i = 0; i < from.count; i++) {
    const root = find(i)
    const members = pieces.get(root)
    if (members) members.push(i)
    else pieces.set(root, [i])
  }
  for (const members of pieces.values()) {
    if (members.length < 6) continue
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let zSum = 0
    for (const i of members) {
      x0 = Math.min(x0, pos[i * 3])
      x1 = Math.max(x1, pos[i * 3])
      y0 = Math.min(y0, pos[i * 3 + 1])
      zSum += pos[i * 3 + 2]
    }
    const zMid = zSum / members.length
    // Along the hem, each change of side is half a pleat.
    const hem = members.filter((i) => pos[i * 3 + 1] - y0 < 1e-4).sort((a, b) => pos[a * 3] - pos[b * 3])
    let crossings = 0
    for (let k = 1; k < hem.length; k++) {
      if ((pos[hem[k] * 3 + 2] - zMid) * (pos[hem[k - 1] * 3 + 2] - zMid) < 0) crossings++
    }
    let depth = 0
    for (const i of members) depth = Math.max(depth, Math.abs(pos[i * 3 + 2] - zMid))
    if (crossings < 2 || depth < 1e-4) continue
    const pitch = (2 * (x1 - x0)) / crossings
    const keep = Math.min(1, (PLEAT_DEPTH_TO_PITCH * pitch) / depth)
    if (keep >= 1) continue
    for (const i of members) pos[i * 3 + 2] = zMid + (pos[i * 3 + 2] - zMid) * keep
  }
  geo.setAttribute('position', new BufferAttribute(pos, 3))
  geo.computeVertexNormals()
  return geo
}

/** What the offline renderer needs to rebuild a material: the importer's own reading of a glTF material is not relied on. */
interface MaterialNote {
  kind: 'lit' | 'unlit'
  color: [number, number, number]
  opacity: number
  transparent: boolean
  roughness: number
  vertexColors: boolean
  map: boolean
  /** 1, or the share of its colour a festive prop keeps while the link is down. */
  saturation: number
}

interface MaterialBook { byKey: Map<string, Material>; notes: Record<string, MaterialNote> }

/** A glTF-safe copy of a material: colour, finish, texture and transparency, without shader patches or baked maps. */
function plainMaterial(source: Material, tint: Color | null, book: MaterialBook, solid: number | null = null): Material {
  const key = `${source.uuid}:${tint ? tint.getHexString() : ''}:${solid ?? ''}`
  const known = book.byKey.get(key)
  if (known) return known
  const from = source as MeshStandardMaterial
  // `solid` stands for an opacity the page applies in its shader: such a material is only see-through below 1.
  const opacity = solid ?? source.opacity
  const transparent = solid === null ? source.transparent : solid < 0.999
  const base = { transparent, opacity, side: source.side, vertexColors: source.vertexColors }
  const tone = from.color ? from.color.clone() : new Color(1, 1, 1)
  if (tint) tone.multiply(tint)
  const unlitSource = (source as { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial === true
  const made = unlitSource
    ? new MeshBasicMaterial({ ...base, color: tone, map: from.map ?? null })
    : new MeshStandardMaterial({ ...base, color: tone, map: from.map ?? null, roughness: from.roughness ?? 0.8, metalness: from.metalness ?? 0 })
  made.name = `m${book.byKey.size}`
  book.notes[made.name] = {
    kind: unlitSource ? 'unlit' : 'lit', color: rgb(tone), opacity, transparent,
    roughness: unlitSource ? 1 : from.roughness ?? 0.8, vertexColors: source.vertexColors, map: Boolean(from.map),
    saturation: source.userData.festive === true ? festiveLook.saturation : 1,
  }
  book.byKey.set(key, made)
  return made
}

/** The triangles of an unindexed geometry whose `aEnd` mark is `end`, with position, normal and colour. */
function oneEnd(source: BufferGeometry, end: number): BufferGeometry {
  const mark = source.getAttribute('aEnd')
  const keep: number[] = []
  for (let i = 0; i < mark.count; i++) if (Math.round(mark.getX(i)) === end) keep.push(i)
  const geo = new BufferGeometry()
  for (const name of ['position', 'normal', 'color'] as const) {
    const from = source.getAttribute(name)
    const values = new Float32Array(keep.length * 3)
    keep.forEach((i, k) => values.set([from.getX(i), from.getY(i), from.getZ(i)], k * 3))
    geo.setAttribute(name, new BufferAttribute(values, 3))
  }
  return geo
}

function exportScene(parts: Parts, floorTexture: CanvasTexture): { scene: Scene; materials: Record<string, MaterialNote> } {
  const out = new Scene()
  const materials: MaterialBook = { byKey: new Map(), notes: {} }
  const geometries = new Map<string, BufferGeometry>()
  const plain = (source: BufferGeometry): BufferGeometry => {
    let geo = geometries.get(source.uuid)
    if (!geo) {
      geo = plainGeometry(source, 'uv')
      geometries.set(source.uuid, geo)
    }
    return geo
  }
  const place = (geometry: BufferGeometry, material: Material, world: Matrix4, name: string): void => {
    const mesh = new Mesh(geometry, material)
    mesh.name = name
    mesh.matrixAutoUpdate = false
    mesh.matrix.copy(world)
    out.add(mesh)
  }
  const world = new Matrix4()
  const tint = new Color()
  let serial = 0
  for (const mesh of parts.solids) {
    const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
    const geometry = isCloth(mesh, source) ? relaxPleats(mesh.geometry) : plain(mesh.geometry)
    // What casts no shadow on the page casts none in the offline render: the prefix is read by render_targets.py.
    const name = `${mesh.castShadow ? '' : NO_SHADOW_PREFIX}${mesh.name || source.name || mesh.geometry.type}_${serial++}`
    const frameSolid = source.userData.solid as Vector2 | undefined
    if (mesh instanceof InstancedMesh) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, world)
        world.premultiply(mesh.matrixWorld)
        if (mesh.instanceColor) mesh.getColorAt(i, tint)
        place(geometry, plainMaterial(source, mesh.instanceColor ? tint : null, materials), world, `${name}_${i}`)
      }
    } else if (frameSolid && mesh.geometry.getAttribute('aEnd')) {
      // The two festive frames are one mesh on the page and fade one by one in its shader: one mesh each here.
      for (const end of [0, 1]) {
        place(oneEnd(mesh.geometry, end), plainMaterial(source, null, materials, frameSolid.getComponent(end)), mesh.matrixWorld, `${name}_${end}`)
      }
    } else {
      place(geometry, plainMaterial(source, null, materials), mesh.matrixWorld, name)
    }
  }
  const identity = new Matrix4()
  parts.figures.forEach((figures, i) => {
    const source = figures.material as MeshStandardMaterial
    const skin = new MeshStandardMaterial({ vertexColors: true, color: source.color, roughness: source.roughness, metalness: 0, transparent: source.transparent, opacity: source.opacity })
    skin.name = `figures${i}`
    materials.notes[skin.name] = {
      kind: 'lit', color: rgb(source.color), opacity: source.opacity, transparent: source.transparent, roughness: source.roughness, vertexColors: true, map: false, saturation: 1,
    }
    place(poseFigures(figures), skin, identity, `figures_${figures.name}_${i}`)
  })
  const floorSkin = new MeshStandardMaterial({ map: floorTexture, roughness: floorMaterial.roughness, metalness: 0 })
  floorSkin.name = 'floor'
  materials.notes.floor = { kind: 'lit', color: [1, 1, 1], opacity: 1, transparent: false, roughness: floorMaterial.roughness, vertexColors: false, map: true, saturation: 1 }
  parts.floors.forEach((floor, i) => place(plain(floor.geometry), floorSkin, floor.matrixWorld, `floor_${i}`))
  return { scene: out, materials: materials.notes }
}

async function exportShot(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): Promise<Record<string, unknown>> {
  const parts = collect(scene)
  if (parts.floors.length === 0) throw new Error('export: the store floor is not in the scene')
  const width = gl.domElement.width
  const height = gl.domElement.height
  const floorTexture = floorAlbedo(gl, scene, parts)
  const exr = await overlayExr(gl, scene, camera, parts, width, height)
  await send('overlay.exr', exr)
  const built = exportScene(parts, floorTexture)
  const glb = await toGlb(built.scene)
  await send('scene.glb', glb)
  floorTexture.dispose()

  camera.updateMatrixWorld()
  const position = new Vector3().setFromMatrixPosition(camera.matrixWorld)
  const forward = new Vector3(0, 0, -1).transformDirection(camera.matrixWorld)
  const up = new Vector3(0, 1, 0).transformDirection(camera.matrixWorld)
  const published = (window as unknown as ExportWindow).__camera
  return {
    ...rigMeta(),
    camera: {
      position: position.toArray(), forward: forward.toArray(), up: up.toArray(), fov: camera.fov, aspect: camera.aspect,
      target: published?.target ?? null, preset: published?.preset ?? null, tiltShift: rigState.tiltShift,
    },
    width, height,
    materials: built.materials,
    stores: compareState.baselineMounted ? [compareState.mainX, compareState.baselineX] : [compareState.mainX],
    counts: { solids: parts.solids.length, figures: parts.figures.reduce((n, m) => n + m.count, 0), overlay: parts.overlay.length, floors: parts.floors.length },
    bytes: glb.length,
  }
}

/** Publishes the two export calls on the window for the driving script. */
export function installExport(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void {
  const api: ExportApi = {
    staticModel: exportStatic,
    shot: () => exportShot(gl, scene, camera),
  }
  ;(window as unknown as ExportWindow).__omniExport = api
}
