/**
 * The whole twin store on the table, assembled as scene/StoreModel.tsx, Festive.tsx, FloorMarkings.tsx and the
 * checkout, sale sign and fitting display layers assemble it, without React: the merged static geometry with its
 * three shared materials, the baked sky light, the floor lettering, the festive ornaments and banner, the queue
 * stanchions, the lane lamps and the three screens.
 *
 * What is not here is what only the running simulation draws: curtains opening and closing, the heat layer, the
 * dispatch route, the forecast marks. People come from world.crowd(), zone states from store.zones.
 */
import {
  BoxGeometry, Color, Group, LinearFilter, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoColorSpace, PlaneGeometry, SphereGeometry,
  TextureLoader, Vector3,
  type InstancedMesh, type Object3D, type PerspectiveCamera, type Texture,
} from 'three'
import { storeGeometry } from '../scene/build'
import { closedLaneGeometry } from '../scene/build/closedLane'
import { BANNER, PRIVACY_BOARD, threadY } from '../scene/build/fixtures'
import { followViewport, hairlineMaterial } from '../scene/build/hairlines'
import { ornamentGeometry } from '../scene/build/ornaments'
import { COUNTER, FESTIVE, SLAB, STAND, WALL, lanePoleTop } from '../scene/dims'
import { floorMaterial } from '../scene/FloorMaterial'
import { paint } from '../scene/lighting'
import { createScreen, drawCheckout, drawFitting, drawSaleQuiet, whenTypeReady } from '../scene/live/screens'
import { C, LIT } from '../scene/live/shared'
import { MAX_BELTS, MAX_POSTS, planStanchions } from '../scene/live/stanchions'
import { createFrameLook, matte, printGold, printWhiteOnTop, satin, satinUnbaked, slabWordPaint, withFestiveSaturation } from '../scene/materials'
import { mulberry32 } from '../scene/rand'
import {
  CHECKOUT_SCREEN, COUNTERS, ENTRANCE, EXIT, FITTING_DISPLAY, QUEUE_PATH_LINE, QUEUE_PATH_SERPENTINE, QUEUE_SPACING_M, SALE_SIGN, STORE, WALKWAY, ZONES,
  ZONE_ORDER,
} from '../sim/layout'
import type { CounterState, QueueLayout, ZoneId } from '../sim/types'
import { color } from '../theme/tokens'
import type { Pt, Rect } from './base'
import { createOrnaments, createStanchionMeshes, type Hang } from './parts'
import { createLettering, type Lettering } from './text'
import type { Zone, ZoneLayer } from './zones'

export type { CounterState, QueueLayout }

export interface StoreOptions {
  /** Lanterns over the walkway and the sale banner on the back wall. Default true. */
  festive: boolean
  /** Address of the baked sky light, or null to light the model by the plain hemisphere. */
  skyLight: string | null
}

export interface Store {
  /** Everything of the store, in the model's own metres (x west to east, z back wall to shopfront). */
  readonly group: Group
  /** A frame for each of the four zones of the plan, clear until set: `store.zones.D.set({ state: 'blocked' })`. */
  readonly zones: Record<ZoneId, Zone>
  readonly checkout: {
    /** Lane lamps and the screen that calls the open counters. Default: 1 and 2 open, 3 closed. */
    setCounters(states: readonly CounterState[]): void
    /** The stanchions: one rail beside a straight line, or the serpentine. The old posts are taken up and the new set out. */
    setQueue(layout: QueueLayout): void
    /** Where the first `count` people of the line stand, head first, 0.75 m apart, for either layout. */
    queueSpots(count: number, layout?: QueueLayout): Pt[]
    /** Footprint of the part of that line that stands in the walkway, for a hatched zone; null when nobody does. */
    spillRect(count: number, layout?: QueueLayout): Rect | null
  }
}

export interface StoreInternal extends Store {
  /** Settles when the baked sky light has arrived or has been given up on. */
  readonly loaded: Promise<void>
  /** True once the baked sky light is on the model. */
  readonly skyLit: boolean
  /** Returns 2 while something of the store is changing, 1 while only the lanterns sway, 0 when all is still. */
  tick(dt: number, t: number, camera: PerspectiveCamera, viewHeight: number): 0 | 1 | 2
  dispose(): void
}

/** Room a standing person takes either side of their centre line (scene/live/Walkway.tsx). */
const BODY_PAD_M = 0.62
const TAKE_UP_S = 0.16
const SET_OUT_GAP_S = 0.055
const RISE_S = 0.24
/** As scene/StoreModel.tsx, scene/Festive.tsx and scene/FloorMarkings.tsx have them. */
const HAIRLINE_ORDER = 40
const LANE_RATE = 7
const FRAME_GHOST = { from: 62, to: 80, solid: 0.2 }
const FRAME_RATE = 6
const FRAME_ENDS = [FESTIVE.x0, FESTIVE.x1] as const
const DOOR_WORD_PIXELS_PER_METRE = 34
const spot = new Vector3()

/** Does the bake described by the manifest at `address` belong to this geometry? False when there is no manifest. */
async function bakeFits(address: string, triangles: number, density: number): Promise<boolean> {
  try {
    const response = await fetch(address, { cache: 'no-cache' })
    if (!response.ok) return false
    const manifest = JSON.parse(await response.text()) as { triangles?: unknown; texelsPerMetre?: unknown }
    return manifest.triangles === triangles && typeof manifest.texelsPerMetre === 'number' && Math.abs(manifest.texelsPerMetre - density) < 0.02
  } catch {
    return false
  }
}
const SIGN_PANEL = { w: 1.16, h: 1.54, depth: 0.05, bottomY: 1.06, turn: -0.2 }
const CHECKOUT_PANEL = { w: 0.86, h: 0.56, tilt: -0.1 }
const FITTING_PANEL = { w: 0.56, h: 0.7, turn: Math.PI / 4 }

function pointAlong(path: readonly Pt[], distance: number): Pt {
  let left = distance
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1]
    const [bx, bz] = path[i]
    const length = Math.hypot(bx - ax, bz - az)
    if (left <= length || i === path.length - 1) {
      const t = length > 0 ? left / length : 0
      return [ax + (bx - ax) * t, az + (bz - az) * t]
    }
    left -= length
  }
  return path[0]
}

const pathOf = (layout: QueueLayout): readonly [number, number][] =>(layout === 'serpentine' ? QUEUE_PATH_SERPENTINE : QUEUE_PATH_LINE)

/** The baked sky light, handed to the three shared materials exactly as scene/bake/skyLight.ts does. */
function applySkyLight(texture: Texture): void {
  texture.flipY = false
  texture.colorSpace = NoColorSpace
  texture.generateMipmaps = false
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.channel = 1
  texture.needsUpdate = true
  for (const material of [matte, satin, floorMaterial]) {
    material.aoMap = texture
    material.aoMapIntensity = 1
    material.needsUpdate = true
  }
}

/** Where ornaments hang: evenly along both threads, the second row offset by half a step (scene/Festive.tsx). */
function hangPoints(): Hang[] {
  const rand = mulberry32(88)
  const step = 1.9
  const out: Hang[] = []
  FESTIVE.rows.forEach((z, row) => {
    const span = FESTIVE.x1 - FESTIVE.x0 - 1.6
    const count = Math.floor(span / step) + (row === 0 ? 1 : 0)
    const start = -((count - 1) * step) / 2
    for (let i = 0; i < count; i++) {
      const x = start + i * step
      out.push({ x, y: threadY(x), z, scale: FESTIVE.scales[(i + row) % 2], yaw: (rand() - 0.5) * 0.5, phase: rand() * Math.PI * 2, phase2: rand() * Math.PI * 2 })
    }
  })
  return out
}

export function mountStore(parent: Object3D, zones: ZoneLayer, options: StoreOptions, wake: () => void): StoreInternal {
  const group = new Group()
  group.name = 'store'
  const disposers: (() => void)[] = []
  const letterings: Lettering[] = []
  const add = (mesh: Mesh, cast: boolean): void => {
    mesh.castShadow = cast
    mesh.receiveShadow = true
    group.add(mesh)
  }

  const geo = storeGeometry()
  add(new Mesh(geo.matte, matte), true)
  add(new Mesh(geo.satin, satin), true)
  add(new Mesh(geo.floor, floorMaterial), false)
  // Wall-top ink lines and ornament cords: ribbons that are never drawn thinner than a pixel (build/hairlines.ts).
  const lines = new Mesh(geo.lines, hairlineMaterial)
  lines.renderOrder = HAIRLINE_ORDER
  followViewport(lines)
  group.add(lines)

  // The baked sky light is only right for the geometry it was baked from. Its manifest sits beside it (sky.json)
  // and says how many triangles and what lightmap density that was; anything else and the plain hemisphere lights
  // the model, as in the twin without a bake.
  let live = true
  let skyLit = false
  const loaded = (async (): Promise<void> => {
    const address = options.skyLight
    if (!address) return
    if (!(await bakeFits(address.replace(/\.png$/, '.json'), geo.triangles, geo.lightmapDensity)) || !live) return
    await new Promise<void>((resolve) => {
      new TextureLoader().load(address, (texture) => {
        if (!live) { texture.dispose(); resolve(); return }
        applySkyLight(texture)
        skyLit = true
        disposers.push(() => {
          for (const material of [matte, satin, floorMaterial]) {
            if (material.aoMap === texture) { material.aoMap = null; material.needsUpdate = true }
          }
          texture.dispose()
        })
        wake()
        resolve()
      }, undefined, () => resolve())
    })
  })()

  // Lettering: the door words on the slab lip and the counter numbers (scene/FloorMarkings.tsx).
  const letter = (text: string, x: number, y: number, z: number, size: number, tint: Color, weight: 600 | 700, spacing: number, renderOrder: number): Lettering => {
    const l = createLettering(text, { size, paint: tint, weight, spacing, flat: true, renderOrder, receiveShadow: true })
    l.mesh.position.set(x, y, z)
    group.add(l.mesh)
    letterings.push(l)
    return l
  }
  const doorWordZ = STORE.z1 + WALL.thickness + (SLAB.lip - 0.045) / 2
  const doorWords = [
    letter('Entrance', ENTRANCE.centre[0], SLAB.top + 0.002, doorWordZ, 0.3, slabWordPaint.color, 600, 0.06, -10),
    letter('Exit', EXIT.centre[0], SLAB.top + 0.002, doorWordZ, 0.3, slabWordPaint.color, 600, 0.06, -10),
  ]
  for (const c of COUNTERS) letter(String(c.id), c.x + 0.36, COUNTER.topY + 0.002, c.z + 0.52, 0.4, printWhiteOnTop.color, 700, 0, -10)

  // The privacy notice at the entrance, as the twin draws it from further away than its words can be read: a
  // title, three pairs of lines and a block where the code is (scene/PrivacyNotice.tsx).
  {
    const p = PRIVACY_BOARD
    const notice = new Group()
    notice.position.set(p.x, p.centreY, p.z)
    notice.rotation.y = p.ry
    const barGeometry = new PlaneGeometry(1, 1)
    const barMaterial = new MeshStandardMaterial({
      color: paint(color.inkSoft), roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
    const left = -p.width / 2 + 0.11
    const top = p.height / 2
    const bar = (y: number, width: number, height: number): void => {
      const mesh = new Mesh(barGeometry, barMaterial)
      mesh.position.set(left + width / 2, y, p.thickness / 2 + 0.002)
      mesh.scale.set(width, height, 1)
      mesh.renderOrder = -10
      notice.add(mesh)
    }
    bar(top - 0.2, 0.74, 0.07)
    bar(top - 0.36, 0.6, 0.05)
    for (let i = 0; i < 3; i++) bar(top - 0.68 - i * 0.235, 0.92 - i * 0.12, 0.06)
    bar(-top + 0.3, 0.38, 0.38)
    group.add(notice)
    disposers.push(() => { barGeometry.dispose(); barMaterial.dispose() })
  }

  // Festive layer: the two goal frames, lanterns on both threads, and the sale banner with its trim (scene/Festive.tsx).
  let sway: ((t: number) => void) | null = null
  let frames: { mesh: Mesh; look: ReturnType<typeof createFrameLook>; primed: boolean } | null = null
  if (options.festive) {
    const look = createFrameLook()
    const frameMesh = new Mesh(geo.fine, look.material)
    frameMesh.receiveShadow = true
    frameMesh.renderOrder = 30
    group.add(frameMesh)
    frames = { mesh: frameMesh, look, primed: false }
    const ornaments = createOrnaments('lantern', hangPoints())
    group.add(ornaments.mesh)
    sway = ornaments.pose
    const clothGeometry = new BoxGeometry(BANNER.width, BANNER.height, 0.016)
    const clothMaterial = withFestiveSaturation(new MeshStandardMaterial({ color: paint(color.maroon), roughness: 0.85 }))
    const cloth = new Mesh(clothGeometry, clothMaterial)
    cloth.position.set(BANNER.x, BANNER.centreY, BANNER.z)
    add(cloth, true)
    const trimMaterial = withFestiveSaturation(new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 }))
    const trim = new Mesh(ornamentGeometry().bannerTrim, trimMaterial)
    trim.castShadow = true
    group.add(trim)
    const word = createLettering('SALE', { size: 0.66, paint: printGold.color, weight: 700, spacing: 0.16 })
    word.mesh.position.set(BANNER.x, BANNER.centreY - 0.01, BANNER.z + 0.011)
    group.add(word.mesh)
    letterings.push(word)
    disposers.push(() => { ornaments.mesh.dispose(); clothGeometry.dispose(); clothMaterial.dispose(); trimMaterial.dispose(); look.material.dispose() })
  }

  // What a shut counter has that an open one has not: a belt barrier and a cover over the till (build/closedLane.ts).
  const lanes = COUNTERS.map((c) => {
    const mesh = new Mesh(closedLaneGeometry(), satinUnbaked)
    mesh.position.set(c.x, 0, c.z)
    add(mesh, true)
    return { mesh, out: -1 }
  })

  // Checkout: stanchions, lane lamps, and the screen that calls the open counters.
  const stanchions = createStanchionMeshes(MAX_POSTS, MAX_BELTS)
  group.add(stanchions.group)
  const rise = new Float32Array(MAX_POSTS)
  const due = new Float32Array(MAX_POSTS)
  let layout: QueueLayout = 'line'
  let plan = planStanchions(layout, pathOf(layout))
  let next: typeof plan | null = null
  let clock = 0
  let settled = false
  for (let i = 0; i < MAX_POSTS; i++) { rise[i] = i < plan.used ? 1 : 0; due[i] = -RISE_S }

  const ink = new MeshStandardMaterial({ color: LIT.ink, roughness: 0.38, metalness: 0 })
  const lampGeometry = new SphereGeometry(COUNTER.lampRadius, 20, 14)
  let counterStates: CounterState[] = ['open', 'open', 'closed']
  const lamps = COUNTERS.map((_, i) => {
    const material = new MeshStandardMaterial({ color: LIT.inkSoft, roughness: 0.35, metalness: 0, emissive: new Color(0, 0, 0) })
    const mesh = new Mesh(lampGeometry, material)
    const [x, y, z] = lanePoleTop(i)
    mesh.position.set(x, y + 0.055, z)
    group.add(mesh)
    return { material, glow: new Color(0, 0, 0), level: 0 }
  })
  let lampsPrimed = false

  const checkoutScreen = createScreen(516, 336)
  const screenBack = (w: number, h: number, texture: Texture): Mesh => {
    const back = new Mesh(new BoxGeometry(w + 0.05, h + 0.05, 0.04), ink)
    back.castShadow = true
    const material = new MeshBasicMaterial({ map: texture })
    const panel = new Mesh(new PlaneGeometry(w, h), material)
    panel.position.z = 0.0215
    back.add(panel)
    group.add(back)
    disposers.push(() => { back.geometry.dispose(); panel.geometry.dispose(); material.dispose(); texture.dispose() })
    return back
  }
  const checkoutBack = screenBack(CHECKOUT_PANEL.w, CHECKOUT_PANEL.h, checkoutScreen.texture)
  checkoutBack.position.set(CHECKOUT_SCREEN[0], STAND.postTop + CHECKOUT_PANEL.h / 2 + 0.03, CHECKOUT_SCREEN[1])
  checkoutBack.rotation.x = CHECKOUT_PANEL.tilt

  const fittingScreen = createScreen(256, 320)
  const fittingBack = screenBack(FITTING_PANEL.w, FITTING_PANEL.h, fittingScreen.texture)
  fittingBack.position.set(FITTING_DISPLAY[0], STAND.postTop + FITTING_PANEL.h / 2 + 0.03, FITTING_DISPLAY[1])
  fittingBack.rotation.y = FITTING_PANEL.turn

  // The customer sign in zone A, at rest: the quiet sale card on both faces.
  const saleScreen = createScreen(512, 680)
  const signGeometry = new BoxGeometry(SIGN_PANEL.w + 0.05, SIGN_PANEL.h + 0.05, SIGN_PANEL.depth)
  const sign = new Mesh(signGeometry, ink)
  sign.position.set(SALE_SIGN[0], SIGN_PANEL.bottomY + SIGN_PANEL.h / 2, SALE_SIGN[1])
  sign.rotation.y = SIGN_PANEL.turn
  sign.castShadow = true
  const faceGeometry = new PlaneGeometry(SIGN_PANEL.w, SIGN_PANEL.h)
  const faceMaterial = new MeshBasicMaterial({ map: saleScreen.texture })
  for (const side of [1, -1]) {
    const face = new Mesh(faceGeometry, faceMaterial)
    face.position.z = side * (SIGN_PANEL.depth / 2 + 0.001)
    if (side < 0) face.rotation.y = Math.PI
    sign.add(face)
  }
  group.add(sign)
  disposers.push(() => { signGeometry.dispose(); faceGeometry.dispose(); faceMaterial.dispose(); saleScreen.texture.dispose() })

  const drawScreens = (): void => {
    drawCheckout(checkoutScreen, COUNTERS.map((c, i) => ({ id: c.id, state: counterStates[i] ?? 'closed' })))
    drawFitting(fittingScreen, 3, true)
    drawSaleQuiet(saleScreen, 'cny')
    wake()
  }
  drawScreens()
  const cancelType = whenTypeReady(drawScreens)

  const zoneFrames = Object.fromEntries(ZONE_ORDER.map((id) => [id, zones.create({ rect: ZONES[id].rect })])) as Record<ZoneId, Zone>

  const queueSpots = (count: number, which: QueueLayout = layout): Pt[] => {
    const path = pathOf(which)
    return Array.from({ length: Math.max(0, Math.floor(count)) }, (_, i) => pointAlong(path, i * QUEUE_SPACING_M))
  }

  parent.add(group)

  const store: StoreInternal = {
    group,
    loaded,
    get skyLit() { return skyLit },
    zones: zoneFrames,
    checkout: {
      setCounters: (states) => {
        counterStates = COUNTERS.map((_, i) => states[i] ?? 'closed')
        drawScreens()
        wake()
      },
      setQueue: (which) => {
        if (which === layout) return
        layout = which
        next = planStanchions(which, pathOf(which))
        settled = false
        wake()
      },
      queueSpots,
      spillRect: (count, which = layout) => {
        const inRoute = queueSpots(count, which).filter(([x, z]) => z > WALKWAY.z0 && z < WALKWAY.z1 + 1 && x > WALKWAY.x0 && x < WALKWAY.x1)
        if (inRoute.length === 0) return null
        const xs = inRoute.map((p) => p[0])
        const zs = inRoute.map((p) => p[1])
        return {
          x0: Math.min(...xs) - BODY_PAD_M, x1: Math.max(...xs) + BODY_PAD_M,
          z0: WALKWAY.z0, z1: Math.min(Math.max(...zs) + BODY_PAD_M * 0.6, WALKWAY.z1),
        }
      },
    },
    tick: (dt, t, camera, viewHeight) => {
      let moving = false
      if (sway) sway(t)
      const perMetreAtOne = viewHeight / (2 * Math.tan((camera.fov * Math.PI) / 360))

      // A goal frame steps back to a ghost of itself while the camera is close enough for it to be in the way.
      if (frames) {
        const { look, mesh } = frames
        const ease = frames.primed ? 1 - Math.exp(-FRAME_RATE * Math.min(dt, 0.1)) : 1
        frames.primed = true
        FRAME_ENDS.forEach((x, end) => {
          spot.set(x, FESTIVE.postHeight / 2, (FESTIVE.zNorth + FESTIVE.zSouth) / 2).applyMatrix4(mesh.matrixWorld)
          const scale = perMetreAtOne / Math.max(camera.position.distanceTo(spot), 0.01)
          const goal = 1 - (1 - FRAME_GHOST.solid) * MathUtils.smoothstep(scale, FRAME_GHOST.from, FRAME_GHOST.to)
          const now = look.solid.getComponent(end)
          if (Math.abs(goal - now) > 0.004) moving = true
          look.solid.setComponent(end, now + (goal - now) * ease)
        })
        look.material.depthWrite = Math.min(look.solid.x, look.solid.y) > 0.98
      }

      // The door words are lettered only while a metre of them covers enough pixels to read; below that they are smudges.
      for (const word of doorWords) {
        spot.copy(word.mesh.position).applyMatrix4(group.matrixWorld)
        word.mesh.visible = perMetreAtOne / Math.max(camera.position.distanceTo(spot), 0.01) > DOOR_WORD_PIXELS_PER_METRE
      }

      // The barrier of a shut counter sinks away as the counter starts to open, and is set out again when it shuts.
      const laneEase = 1 - Math.exp(-LANE_RATE * Math.min(dt, 0.1))
      lanes.forEach((lane, i) => {
        const target = counterStates[i] === 'closed' ? 1 : 0
        if (lane.out < 0) lane.out = target
        else if (Math.abs(target - lane.out) > 0.004) {
          lane.out += (target - lane.out) * laneEase
          moving = true
        } else lane.out = target
        lane.mesh.visible = lane.out > 0.02
        lane.mesh.scale.set(1, Math.max(lane.out, 0.02), 1)
      })

      if (!settled) {
        if (next) {
          // Taking up: every post of the old layout goes down together.
          let standing = 0
          for (let i = 0; i < MAX_POSTS; i++) {
            rise[i] = Math.max(rise[i] - dt / TAKE_UP_S, 0)
            standing = Math.max(standing, rise[i])
          }
          if (standing === 0) {
            plan = next
            next = null
            clock = 0
            // Setting out: nearest the head of the line first.
            const [hx, hz] = pathOf(layout)[0]
            for (let i = 0; i < MAX_POSTS; i++) {
              const d = Math.hypot(plan.posts[i * 2] - hx, plan.posts[i * 2 + 1] - hz)
              let before = 0
              for (let j = 0; j < plan.used; j++) {
                const dj = Math.hypot(plan.posts[j * 2] - hx, plan.posts[j * 2 + 1] - hz)
                if (dj < d || (dj === d && j < i)) before++
              }
              due[i] = before * SET_OUT_GAP_S
            }
          }
        } else {
          clock += dt
          let done = true
          for (let i = 0; i < MAX_POSTS; i++) {
            const u = i < plan.used ? Math.min(Math.max((clock - due[i]) / RISE_S, 0), 1) : 0
            rise[i] = 1 - (1 - u) * (1 - u) * (1 - u)
            if (i < plan.used && u < 1) done = false
          }
          settled = done
        }
        stanchions.set(plan.posts, MAX_POSTS, plan.belts, plan.beltCount, rise)
        moving = true
      }

      // Lane lamps: dark when closed, pulsing system blue while opening, white when open.
      const k = lampsPrimed ? 1 - Math.exp(-7 * dt) : 1
      lampsPrimed = true
      lamps.forEach((lamp, i) => {
        const state = counterStates[i]
        const target = state === 'open' ? C.card : state === 'opening' ? C.system : C.ink
        const level = state === 'open' ? 1 : state === 'opening' ? 0.72 + 0.28 * Math.sin(t * 4.2) : 0
        lamp.glow.lerp(target, k)
        if (Math.abs(level - lamp.level) > 0.004 || state === 'opening') moving = true
        lamp.level += (level - lamp.level) * k
        lamp.material.emissive.copy(lamp.glow).multiplyScalar(lamp.level)
      })
      return moving ? 2 : sway ? 1 : 0
    },
    dispose: () => {
      live = false
      cancelType()
      parent.remove(group)
      for (const l of letterings) l.dispose()
      for (const free of disposers) free()
      for (const zone of Object.values(zoneFrames)) zone.remove()
      stanchions.group.children.forEach((c) => (c as InstancedMesh).dispose())
      lampGeometry.dispose()
      ink.dispose()
      for (const lamp of lamps) lamp.material.dispose()
    },
  }
  return store
}
