/**
 * Parts for a layout that is not the store: slab, floor, walls, counters, stanchion runs, racks, display posts,
 * lantern strings and banners, all in the twin's paint and proportions.
 *
 * Where the twin already builds the thing (a checkout counter, a rack, a display post), its own builder is run
 * into a spare batch and the one object is cut out of the result, so a change to the twin's counter arrives here
 * with the next build of the kit. Where the twin's builder is fixed to the store plan or lives inside a React
 * component (the slab, a wall run, a stanchion, the banner), the part is built here from the twin's dimensions
 * (scene/dims.ts), paint (scene/materials.ts) and batch builder (scene/build/GeoBatch.ts).
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Shape, SphereGeometry, Vector3, Vector4,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildCheckout } from '../scene/build/checkout'
import { buildFixtures } from '../scene/build/fixtures'
import { GeoBatch } from '../scene/build/GeoBatch'
import { ornamentGeometry } from '../scene/build/ornaments'
import { buildRacks } from '../scene/build/racks'
import { followViewport, hairlineMaterial } from '../scene/build/hairlines'
import { Batches, capLine } from '../scene/build/shell'
import { COUNTER, FESTIVE, SLAB, STAND, WALL } from '../scene/dims'
import { E_SIDE, E_UP, blend, paint, unlit } from '../scene/lighting'
import { LIT } from '../scene/live/shared'
import { satinUnbaked, tone, withFestiveSaturation } from '../scene/materials'
import { mulberry32 } from '../scene/rand'
import { COUNTERS, COUNTER_SIZE, RACKS, SALE_SIGN } from '../sim/layout'
import { color } from '../theme/tokens'
import type { Pt, Rect } from './base'
import { createLettering, type Lettering, type LetteringOptions } from './text'

/** The twin's paint for parts that carry no baked sky light: the same card and lacquer as scene/materials.ts. */
const matteUnbaked = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })
const festivePaint = withFestiveSaturation(new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 }))
const bannerCloth = withFestiveSaturation(new MeshStandardMaterial({ color: paint(color.maroon), roughness: 0.85 }))
const postInk = new MeshStandardMaterial({ color: LIT.ink, roughness: 0.38, metalness: 0 })
const beltCloth = new MeshStandardMaterial({ color: LIT.maroon, roughness: 0.85, metalness: 0 })
const BRASS = blend(blend(color.gold, color.model, 0.42), color.ink, 0.14)
const brass = paint(BRASS)
const cordTint = unlit(blend(BRASS, color.ink, 0.2))

/** A mesh for wall-top ink lines and cords: the twin's hairline material, drawn after the floor layers. */
function hairlines(geometry: BufferGeometry): Mesh {
  const mesh = new Mesh(geometry, hairlineMaterial)
  mesh.renderOrder = 40
  followViewport(mesh)
  return mesh
}
const bannerGold = paint(blend(color.gold, color.model, 0.25), E_SIDE)

/** What a builder callback paints with: the twin's two finishes and its calibrated tones. */
export { tone }
export type { Batches, GeoBatch }

interface Pair { matte: BufferGeometry; satin: BufferGeometry }

function pairMeshes(pair: Pair, name: string): Group {
  const group = new Group()
  group.name = name
  for (const [geometry, material] of [[pair.matte, matteUnbaked], [pair.satin, satinUnbaked]] as const) {
    if (geometry.getAttribute('position').count === 0) continue
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}

/** The triangles of `geo` that lie wholly inside the plan box, moved so (ox, oz) becomes the origin. */
function cutOut(geo: BufferGeometry, box: Rect, ox: number, oz: number): BufferGeometry {
  const position = geo.getAttribute('position').array as Float32Array
  const normal = geo.getAttribute('normal').array as Float32Array
  const colour = geo.getAttribute('color').array as Float32Array
  const keep: number[] = []
  for (let t = 0; t < position.length; t += 9) {
    let inside = true
    for (let k = 0; k < 9 && inside; k += 3) {
      const x = position[t + k]
      const z = position[t + k + 2]
      inside = x >= box.x0 && x <= box.x1 && z >= box.z0 && z <= box.z1
    }
    if (inside) keep.push(t)
  }
  const p = new Float32Array(keep.length * 9)
  const n = new Float32Array(keep.length * 9)
  const c = new Float32Array(keep.length * 9)
  keep.forEach((t, i) => {
    for (let k = 0; k < 9; k++) {
      p[i * 9 + k] = position[t + k] - (k % 3 === 0 ? ox : k % 3 === 2 ? oz : 0)
      n[i * 9 + k] = normal[t + k]
      c[i * 9 + k] = colour[t + k]
    }
  })
  const out = new BufferGeometry()
  out.setAttribute('position', new BufferAttribute(p, 3))
  out.setAttribute('normal', new BufferAttribute(n, 3))
  out.setAttribute('color', new BufferAttribute(c, 3))
  out.computeBoundingBox()
  out.computeBoundingSphere()
  return out
}

function cutPair(source: Pair, box: Rect, ox: number, oz: number): Pair {
  return { matte: cutOut(source.matte, box, ox, oz), satin: cutOut(source.satin, box, ox, oz) }
}

const sources: { checkout?: Pair; racks?: Pair; fixtures?: Pair } = {}
const cuts = new Map<string, Pair>()

function runBuilder(build: (b: Batches) => void): Pair {
  const b = new Batches()
  build(b)
  return { matte: b.matte.build(), satin: b.satin.build() }
}

function counterPair(): Pair {
  let pair = cuts.get('counter')
  if (!pair) {
    sources.checkout ??= runBuilder(buildCheckout)
    const c = COUNTERS[0]
    // Wide enough for the customer ledge and the top's overhang, short of the next counter and of the credenza.
    pair = cutPair(sources.checkout, { x0: c.x - COUNTER_SIZE.w / 2 - 0.4, x1: c.x + COUNTER_SIZE.w / 2 + 0.2, z0: c.z - COUNTER_SIZE.d / 2 - 0.2, z1: c.z + COUNTER_SIZE.d / 2 + 0.2 }, c.x, c.z)
    cuts.set('counter', pair)
  }
  return pair
}

function rackPair(id: string): Pair {
  const key = `rack:${id}`
  let pair = cuts.get(key)
  if (!pair) {
    const rack = RACKS.find((r) => r.id === id)
    if (!rack) throw new Error(`OmniFlow world: no rack "${id}". Known: ${RACKS.map((r) => r.id).join(', ')}`)
    sources.racks ??= runBuilder(buildRacks)
    pair = cutPair(sources.racks, { x0: rack.x - rack.w / 2 - 0.3, x1: rack.x + rack.w / 2 + 0.3, z0: rack.z - rack.d / 2 - 0.45, z1: rack.z + rack.d / 2 + 0.45 }, rack.x, rack.z)
    cuts.set(key, pair)
  }
  return pair
}

function standPair(): Pair {
  let pair = cuts.get('stand')
  if (!pair) {
    sources.fixtures ??= runBuilder((b) => buildFixtures(b, new GeoBatch()))
    const r = STAND.baseRadius + 0.05
    pair = cutPair(sources.fixtures, { x0: SALE_SIGN[0] - r, x1: SALE_SIGN[0] + r, z0: SALE_SIGN[1] - r, z1: SALE_SIGN[1] + r }, SALE_SIGN[0], SALE_SIGN[1])
    cuts.set('stand', pair)
  }
  return pair
}

/** Outer footprint of the base slab for a floor: past the wall face by the twin's lip, as SLAB_RECT is for the store. */
export function slabRectFor(floor: Rect): Rect {
  const out = WALL.thickness + SLAB.lip
  return { x0: floor.x0 - out, z0: floor.z0 - out, x1: floor.x1 + out, z1: floor.z1 + out }
}

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number): Shape {
  const s = new Shape()
  s.moveTo(x0 + r, y0)
  s.lineTo(x1 - r, y0)
  s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x1, y1 - r)
  s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false)
  s.lineTo(x0 + r, y1)
  s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x0, y0 + r)
  s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

/** The twin's base slab (scene/build/shell.ts) for any footprint. */
export function createSlab(rect: Rect): Mesh {
  const bevel = 0.045
  const shape = roundedRect(rect.x0 + bevel, -rect.z1 + bevel, rect.x1 - bevel, -rect.z0 - bevel, SLAB.cornerRadius - bevel)
  const extruded = new ExtrudeGeometry(shape, {
    depth: SLAB.thickness - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 14,
  })
  extruded.rotateX(-Math.PI / 2)
  extruded.translate(0, SLAB.top - SLAB.thickness + bevel, 0)
  const b = new GeoBatch()
  b.add(extruded, 0, 0, 0, tone.whiteTop)
  extruded.dispose()
  const mesh = new Mesh(b.build(), matteUnbaked)
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.name = 'slab'
  return mesh
}

const f = (n: number): string => (Number.isInteger(n) ? `${n}.0` : `${n}`)
const MAX_BANDS = 4

const TILE_HEAD = /* glsl */ `
varying vec2 vPlan;
uniform vec4 uBands[${MAX_BANDS}];
const float TILE = 1.2;
const float JOINT = 0.02;
float planHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float planNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(planHash(i), planHash(i + vec2(1.0, 0.0)), u.x), mix(planHash(i + vec2(0.0, 1.0)), planHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float planRect(vec2 p, vec4 r) {
  vec2 d = abs(p - r.xy) - r.zw;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float planJoint(float c) {
  float d = fwidth(c);
  float dist = abs(fract(c / TILE - 0.5) - 0.5) * TILE;
  float w = max(JOINT, d);
  return (1.0 - smoothstep(w * 0.5 - d * 0.5, w * 0.5 + d * 0.5, dist)) * min(1.0, JOINT / w);
}
`
const TILE_BODY = /* glsl */ `
{
  vec2 pp = vPlan;
  float px = max(fwidth(pp.x), fwidth(pp.y));
  float tileTone = planHash(floor(pp / TILE)) - 0.5;
  float mottle = planNoise(pp * 0.42) * 0.6 + planNoise(pp * 2.6) * 0.4 - 0.5;
  vec3 base = diffuseColor.rgb * (1.0 + tileTone * 0.02 + mottle * 0.034);
  float walk = 0.0;
  for (int i = 0; i < ${MAX_BANDS}; i++) {
    if (uBands[i].z > 0.0) walk = max(walk, 1.0 - smoothstep(-px, px, planRect(pp, uBands[i])));
  }
  base *= mix(1.0, ${f(1.045)}, walk);
  float joint = max(planJoint(pp.x), planJoint(pp.y));
  base *= 1.0 - joint * 0.2;
  diffuseColor.rgb = base;
}
`

/**
 * The twin's floor (scene/FloorMaterial.ts: polished concrete tiles with fine joints, drawn from plan coordinates)
 * without the store's own zone inlays and chevrons, which that material has built in. `bands` are lighter
 * through-routes, as the store's walkway is.
 */
export function createFloor(rect: Rect, bands: readonly Rect[] = []): Mesh {
  const uniform = { value: Array.from({ length: MAX_BANDS }, (_, i) => {
    const r = bands[i]
    return r ? new Vector4((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, (r.x1 - r.x0) / 2, (r.z1 - r.z0) / 2) : new Vector4(0, 0, 0, 0)
  }) }
  const material = new MeshStandardMaterial({ color: paint(color.floor, E_UP), roughness: 0.58, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBands = uniform
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPlan;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan = (modelMatrix * vec4(position, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${TILE_HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${TILE_BODY}`)
  }
  material.customProgramCacheKey = () => 'omniflow-kit-floor'
  const geometry = new PlaneGeometry(rect.x1 - rect.x0, rect.z1 - rect.z0).rotateX(-Math.PI / 2)
  const mesh = new Mesh(geometry, material)
  mesh.position.set((rect.x0 + rect.x1) / 2, 0, (rect.z0 + rect.z1) / 2)
  mesh.receiveShadow = true
  mesh.name = 'floor'
  return mesh
}

/** The twin's queue stanchion (scene/live/Checkout.tsx): sized to read as posts and a rope from the overview. */
const POST_HEIGHT_M = 0.96
const BELT_Y = 0.87
const POST = { poleR: 0.03, baseTopR: 0.17, baseBottomR: 0.19, baseH: 0.035, ballR: 0.045 }
const BELT = { height: 0.05, width: 0.04 }
/** No belt is longer than this: a longer run gets posts in between. */
const MAX_SPACING_M = 1.6

let postGeometry: BufferGeometry | null = null
let beltGeometry: BoxGeometry | null = null

function stanchionGeometry(): { post: BufferGeometry; belt: BoxGeometry } {
  if (!postGeometry) {
    const base = new CylinderGeometry(POST.baseTopR, POST.baseBottomR, POST.baseH, 24).translate(0, POST.baseH / 2, 0)
    const pole = new CylinderGeometry(POST.poleR, POST.poleR, POST_HEIGHT_M - POST.baseH, 12).translate(0, POST.baseH + (POST_HEIGHT_M - POST.baseH) / 2, 0)
    const head = new SphereGeometry(POST.ballR, 14, 10).translate(0, POST_HEIGHT_M, 0)
    postGeometry = mergeGeometries([base, pole, head])
    for (const g of [base, pole, head]) g.dispose()
  }
  beltGeometry ??= new BoxGeometry(1, BELT.height, BELT.width)
  return { post: postGeometry, belt: beltGeometry }
}

const m4 = new Matrix4()
const pos = new Vector3()
const quat = new Quaternion()
const scl = new Vector3()
const UP = new Vector3(0, 1, 0)

/** Posts and belts as two instanced meshes. `posts` are x, z pairs; `belts` are index pairs of posts. */
export function createStanchionMeshes(maxPosts: number, maxBelts: number): {
  group: Group
  set(posts: ArrayLike<number>, postCount: number, belts: ArrayLike<number>, beltCount: number, rise?: ArrayLike<number>): void
} {
  const { post, belt } = stanchionGeometry()
  const postMesh = new InstancedMesh(post, postInk, maxPosts)
  const beltMesh = new InstancedMesh(belt, beltCloth, maxBelts)
  for (const mesh of [postMesh, beltMesh]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.receiveShadow = true
  }
  const group = new Group()
  group.name = 'stanchions'
  group.add(postMesh, beltMesh)
  return {
    group,
    set: (posts, postCount, belts, beltCount, rise) => {
      for (let i = 0; i < postCount; i++) {
        const s = rise ? rise[i] : 1
        m4.makeScale(s, s, s).setPosition(posts[i * 2], 0, posts[i * 2 + 1])
        m4.toArray(postMesh.instanceMatrix.array, i * 16)
      }
      postMesh.count = postCount
      let drawn = 0
      for (let j = 0; j < beltCount; j++) {
        const a = belts[j * 2]
        const b = belts[j * 2 + 1]
        const taut = rise ? (Math.min(rise[a], rise[b]) - 0.9) / 0.1 : 1
        if (taut <= 0) continue
        const dx = posts[b * 2] - posts[a * 2]
        const dz = posts[b * 2 + 1] - posts[a * 2 + 1]
        pos.set((posts[a * 2] + posts[b * 2]) / 2, BELT_Y, (posts[a * 2 + 1] + posts[b * 2 + 1]) / 2)
        quat.setFromAxisAngle(UP, -Math.atan2(dz, dx))
        scl.set(Math.max(Math.hypot(dx, dz), 0.001), Math.min(taut, 1), 1)
        m4.compose(pos, quat, scl)
        m4.toArray(beltMesh.instanceMatrix.array, drawn * 16)
        drawn++
      }
      beltMesh.count = drawn
      postMesh.instanceMatrix.needsUpdate = true
      beltMesh.instanceMatrix.needsUpdate = true
    },
  }
}

interface Hang { x: number; y: number; z: number; scale: number; yaw: number; phase: number; phase2: number }
/** Sway amplitude in radians, the twin's: about a degree and a half. */
const SWAY = 0.028
const dummy = new Object3D()

/** One instanced draw of ornaments that sway from the frame clock (scene/Festive.tsx). */
export function createOrnaments(kind: 'lantern' | 'ketupat' | 'crescent', hangs: readonly Hang[]): { mesh: InstancedMesh; pose(t: number): void } {
  const mesh = new InstancedMesh(ornamentGeometry()[kind], festivePaint, hangs.length)
  mesh.receiveShadow = true
  mesh.name = kind
  const pose = (t: number): void => {
    hangs.forEach((h, i) => {
      dummy.position.set(h.x, h.y, h.z)
      dummy.rotation.set(Math.sin(t * 1.05 + h.phase) * SWAY, h.yaw, Math.sin(t * 0.83 + h.phase2) * SWAY * 0.7)
      dummy.scale.setScalar(h.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  pose(0)
  // Instances spread far from the mesh origin: without this the whole row is culled as one small sphere.
  mesh.computeBoundingSphere()
  return { mesh, pose }
}

export type { Hang }

export interface Placed { x: number; z: number; /** Turn about the vertical, radians. */ ry?: number }

export interface Parts {
  /**
   * A checkout counter, the twin's own: till, card reader, customer ledge and lane light pole. With ry 0 the cashier
   * stands on the +x side and the customer on the -x side, as in the store. `number` is lettered on the top.
   */
  counter(at: Placed & { number?: number | string }): Group
  /** A run of queue stanchions through the points, with posts added so no belt is longer than 1.6 m. */
  stanchions(points: readonly Pt[]): Group
  /** A cut wall in the twin's white with its ink line along the top. Default height 1.3 m, thickness 0.18 m. */
  wall(run: { from: Pt; to: Pt; height?: number; thickness?: number }): Group
  /** One of the store's own racks by its id in the plan ('A1' to 'A6' and 'B1' to 'B4' are rails, 'A7', 'A8', 'B5' tables). Default 'A2'. */
  rack(at: Placed & { like?: string }): Group
  /** The twin's free-standing display post (1.42 m): mount a sign or a screen above it. */
  stand(at: Placed): Group
  /**
   * A string of festive ornaments between two points: a weighted brass post at each end, a sagging cord, and the
   * twin's lanterns swaying on it, well above head height. `count` defaults to one every 1.9 m.
   */
  lanterns(run: { from: Pt; to: Pt; count?: number; height?: number; posts?: boolean; kind?: 'lantern' | 'ketupat' | 'crescent' }): Group
  /** The sale banner: maroon cloth with gold trim and tassels and gold lettering. `y` is the cloth's centre height (default 2.62). */
  banner(at: Placed & { text?: string; width?: number; height?: number; y?: number; posts?: boolean }): Group
  /** A word on the floor or on an upright face, in the interface typeface and the twin's paint. */
  lettering(text: string, at: { x: number; y?: number; z: number; ry?: number }, options: LetteringOptions): Group
  /**
   * Anything else, built with the twin's batch builder and paint: `b.matte` is card, plaster and fabric, `b.satin`
   * powder coat and lacquer; each has box, rbox, cyl, rod and ball (see scene/build/GeoBatch.ts); `tone` holds the
   * calibrated colours (white, whiteTop, ink, inkTop, gold, goldTop, maroon, raya, system, stone, line, mirror).
   */
  build(make: (b: Batches, tones: typeof tone) => void, at?: Placed): Group
  /** Takes a part off the slab and frees what it alone holds. */
  remove(part: Object3D): void
}

export interface PartsInternal extends Parts {
  /** Poses what sways. Returns true when something does. */
  tick(t: number): boolean
  dispose(): void
}

export function createParts(root: Object3D, wake: () => void): PartsInternal {
  const swaying = new Map<Object3D, (t: number) => void>()
  const owned = new Map<Object3D, () => void>()

  const put = (group: Group, at: Placed | undefined, free?: () => void): Group => {
    if (at) {
      group.position.set(at.x, 0, at.z)
      group.rotation.y = at.ry ?? 0
    }
    root.add(group)
    if (free) owned.set(group, free)
    wake()
    return group
  }

  const parts: PartsInternal = {
    counter: (at) => {
      const group = pairMeshes(counterPair(), 'counter')
      let lettering: Lettering | null = null
      if (at.number !== undefined) {
        lettering = createLettering(String(at.number), { size: 0.4, paint: paint(color.model, E_UP), weight: 700, flat: true })
        lettering.mesh.position.set(0.36, COUNTER.topY + 0.002, 0.52)
        group.add(lettering.mesh)
      }
      return put(group, at, () => lettering?.dispose())
    },

    stanchions: (points) => {
      const posts: number[] = []
      const belts: number[] = []
      const post = (x: number, z: number): number => {
        for (let i = 0; i < posts.length / 2; i++) if (Math.hypot(posts[i * 2] - x, posts[i * 2 + 1] - z) < 0.06) return i
        posts.push(x, z)
        return posts.length / 2 - 1
      }
      if (points.length > 0) {
        let prev = post(points[0][0], points[0][1])
        for (let i = 1; i < points.length; i++) {
          const [ax, az] = points[i - 1]
          const [bx, bz] = points[i]
          const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / MAX_SPACING_M))
          for (let s = 1; s <= steps; s++) {
            const next = post(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps)
            if (next !== prev) belts.push(prev, next)
            prev = next
          }
        }
      }
      const rig = createStanchionMeshes(Math.max(posts.length / 2, 1), Math.max(belts.length / 2, 1))
      rig.set(posts, posts.length / 2, belts, belts.length / 2)
      return put(rig.group, undefined, () => rig.group.children.forEach((c) => (c as InstancedMesh).dispose()))
    },

    wall: ({ from, to, height = WALL.height, thickness = WALL.thickness }) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      const b = new Batches()
      const h = height - SLAB.top
      b.matte.box(length, h, thickness, 0, SLAB.top + h / 2, 0, tone.white)
      // The ink line along the cut, as the store's own walls carry it.
      capLine(b, -length / 2, 0, length / 2, 0, height)
      const pair = { matte: b.matte.build(), satin: b.satin.build() }
      const group = pairMeshes(pair, 'wall')
      const lines = hairlines(b.lines.build())
      group.add(lines)
      group.position.set((from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2)
      group.rotation.y = -Math.atan2(to[1] - from[1], to[0] - from[0])
      return put(group, undefined, () => { pair.matte.dispose(); pair.satin.dispose(); lines.geometry.dispose() })
    },

    rack: (at) => put(pairMeshes(rackPair(at.like ?? 'A2'), 'rack'), at),

    stand: (at) => put(pairMeshes(standPair(), 'stand'), at),

    lanterns: ({ from, to, count, height = FESTIVE.postHeight, posts = true, kind = 'lantern' }) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      const n = count ?? Math.max(1, Math.floor((length - 1.6) / 1.9) + 1)
      const barY = height - 0.03
      const sag = Math.min(FESTIVE.sag, length * 0.03)
      const along = (t: number): [number, number, number] => {
        const u = t * 2 - 1
        return [from[0] + (to[0] - from[0]) * t, barY - sag * (1 - u * u), from[1] + (to[1] - from[1]) * t]
      }
      const b = new Batches()
      const fine = new GeoBatch()
      if (posts) {
        for (const [x, z] of [from, to]) {
          b.satin.cyl(0.17, 0.2, 0.035, x, 0.0175, z, tone.ink, undefined, 24)
          b.satin.cyl(0.05, 0.062, 0.1, x, 0.085, z, tone.ink, undefined, 14)
          fine.cyl(0.04, 0.05, height - 0.13, x, 0.13 + (height - 0.13) / 2, z, brass, undefined, 12)
          fine.ball(0.062, x, height + 0.03, z, tone.gold)
        }
      }
      // The cord: a hairline, as over the store's walkway (build/fixtures.ts).
      const steps = Math.max(8, Math.round(length / 0.45))
      b.lines.thread(Array.from({ length: steps + 1 }, (_, i) => along(i / steps)), 0.02, cordTint, 0.9, true)
      const pair = { matte: b.matte.build(), satin: b.satin.build() }
      const group = pairMeshes(pair, 'lanterns')
      const cord = hairlines(b.lines.build())
      group.add(cord)
      // Tall thin parts are drawn like the rest but cast no shadow: theirs would be a stripe a step away from its foot.
      const fineGeometry = fine.build()
      const fineMesh = new Mesh(fineGeometry, satinUnbaked)
      fineMesh.receiveShadow = true
      group.add(fineMesh)
      const rand = mulberry32(88 + Math.round(from[0] * 31 + from[1] * 17))
      const yawOfRun = -Math.atan2(to[1] - from[1], to[0] - from[0])
      const hangs: Hang[] = Array.from({ length: n }, (_, i) => {
        const [x, y, z] = along((i + 0.5) / n)
        return { x, y, z, scale: FESTIVE.scales[i % 2], yaw: yawOfRun + (rand() - 0.5) * 0.5, phase: rand() * Math.PI * 2, phase2: rand() * Math.PI * 2 }
      })
      const ornaments = createOrnaments(kind, hangs)
      group.add(ornaments.mesh)
      swaying.set(group, ornaments.pose)
      return put(group, undefined, () => {
        swaying.delete(group)
        pair.matte.dispose()
        pair.satin.dispose()
        fineGeometry.dispose()
        cord.geometry.dispose()
        ornaments.mesh.dispose()
      })
    },

    banner: (at) => {
      const width = at.width ?? 5.4
      const height = at.height ?? 1.12
      const y = at.y ?? 2.62
      const text = at.text ?? 'SALE'
      const group = new Group()
      group.name = 'banner'
      const clothGeometry = new BoxGeometry(width, height, 0.016)
      const cloth = new Mesh(clothGeometry, bannerCloth)
      cloth.position.y = y
      cloth.castShadow = true
      cloth.receiveShadow = true
      const trim = new GeoBatch()
      for (const edge of [1, -1]) trim.box(width, 0.035 * (height / 1.12), 0.03, 0, y + edge * (height / 2 - 0.07 * (height / 1.12)), 0, tone.gold)
      for (const side of [1, -1]) {
        const tx = side * (width / 2 - 0.02)
        trim.ball(0.035, tx, y - height / 2 - 0.03, 0.014, tone.gold)
        trim.cyl(0.02, 0.04, 0.24, tx, y - height / 2 - 0.18, 0.014, tone.gold, undefined, 10)
      }
      const trimGeometry = trim.build()
      const trimMesh = new Mesh(trimGeometry, festivePaint)
      trimMesh.castShadow = true
      const word = createLettering(text, { size: 0.66 * (height / 1.12), paint: bannerGold, weight: 700, spacing: 0.16, doubleSide: false })
      word.mesh.position.set(0, y - 0.01, 0.011)
      const back = createLettering(text, { size: 0.66 * (height / 1.12), paint: bannerGold, weight: 700, spacing: 0.16 })
      back.mesh.position.set(0, y - 0.01, -0.011)
      back.mesh.rotation.y = Math.PI
      group.add(cloth, trimMesh, word.mesh, back.mesh)
      let frame: Pair | null = null
      if (at.posts !== false) {
        const b = new Batches()
        const top = y + height / 2 + 0.07
        for (const sx of [-1, 1]) {
          const x = sx * (width / 2 + 0.07)
          b.satin.cyl(0.17, 0.2, 0.035, x, 0.0175, 0, tone.ink, undefined, 24)
          b.satin.cyl(0.02, 0.02, top, x, top / 2, 0, tone.ink, undefined, 10)
          b.satin.ball(0.032, x, top + 0.01, 0, tone.gold)
        }
        b.satin.rod(-width / 2 - 0.07, top - 0.05, 0, width / 2 + 0.07, top - 0.05, 0, 0.013, tone.ink)
        for (let i = 0; i < 8; i++) b.satin.cyl(0.006, 0.006, 0.09, -width / 2 + 0.2 + (i * (width - 0.4)) / 7, y + height / 2 + 0.03, 0, tone.gold, undefined, 5)
        frame = { matte: b.matte.build(), satin: b.satin.build() }
        group.add(pairMeshes(frame, 'banner-frame'))
      }
      return put(group, at, () => {
        clothGeometry.dispose()
        trimGeometry.dispose()
        word.dispose()
        back.dispose()
        frame?.matte.dispose()
        frame?.satin.dispose()
      })
    },

    lettering: (text, at, options) => {
      const lettering = createLettering(text, options)
      const group = new Group()
      group.name = 'lettering'
      group.add(lettering.mesh)
      group.position.set(at.x, at.y ?? (options.flat ? 0.003 : 0), at.z)
      group.rotation.y = at.ry ?? 0
      root.add(group)
      owned.set(group, () => lettering.dispose())
      wake()
      return group
    },

    build: (make, at) => {
      const b = new Batches()
      make(b, tone)
      const pair = { matte: b.matte.build(), satin: b.satin.build() }
      const group = pairMeshes(pair, 'built')
      const lineGeometry = b.lines.build()
      if (lineGeometry.getAttribute('position').count > 0) group.add(hairlines(lineGeometry))
      return put(group, at, () => { pair.matte.dispose(); pair.satin.dispose(); lineGeometry.dispose() })
    },

    remove: (part) => {
      part.removeFromParent()
      owned.get(part)?.()
      owned.delete(part)
      swaying.delete(part)
      wake()
    },

    tick: (t) => {
      for (const pose of swaying.values()) pose(t)
      return swaying.size > 0
    },

    dispose: () => {
      for (const [part, free] of owned) {
        part.removeFromParent()
        free()
      }
      owned.clear()
      swaying.clear()
    },
  }
  return parts
}

/** A colour for a builder callback that the tone table does not hold: any token, calibrated for an upright or a top face. */
export function paintFor(hex: string, face: 'side' | 'top' = 'side'): Color {
  return paint(hex, face === 'top' ? E_UP : E_SIDE)
}
