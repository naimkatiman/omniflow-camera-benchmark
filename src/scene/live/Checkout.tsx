/**
 * Live state of the checkout: queue stanchions that are taken up and set out
 * again, post by post from the head of the line, when the queue is
 * reorganised, the lane lamp on each counter, and the screen that calls the
 * open counters.
 *
 * Also the answer to "where would they stand": while the manager has
 * "Reorganise queue" under the pointer, in focus or chosen, the places the
 * reorganised line would give the people now waiting are drawn on the floor
 * as dashed outlines. A place goes as soon as somebody stands on it, so once
 * the line has moved nothing is left. At any other time the floor carries no
 * such circles.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector3, type BufferGeometry,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CHECKOUT_SCREEN, COUNTERS, QUEUE_PATH_SERPENTINE, QUEUE_SPACING_M } from '../../sim/layout'
import type { CounterState, IncidentStatus, Snapshot } from '../../sim/types'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { ACTIONS } from '../../ui/lib/copy'
import { COUNTER, lanePoleTop } from '../dims'
import { publishDiag } from './diag'
import { FloorMarks, MARK_PREDICTED } from './floorMarks'
import { pointAlong } from './ribbon'
import { createScreen, drawCheckout, whenTypeReady, type Screen } from './screens'
import { CUT_STORE_S } from './held'
import { C, LAYER, LIT, PROP, ambientTime, isUncertain } from './shared'
import { MAX_BELTS, MAX_POSTS, planStanchions, type StanchionPlan } from './stanchions'

export interface CheckoutProps { arm: Arm }

const POST_HEIGHT_M = 0.96
const BELT_Y = 0.87
/** Sized to read as posts and a rope from the overview camera, not as hairlines. */
const POST = { poleR: 0.03, baseTopR: 0.17, baseBottomR: 0.19, baseH: 0.035, ballR: 0.045 }
const BELT = { height: 0.05, width: 0.04 }
/**
 * A new layout: the old posts sink together, then the new ones are set out one after another from the head of the
 * line. The whole set-out takes about SET_OUT_S whatever the number of posts, long enough to be seen happening at
 * ten times speed, and each post rises out of its foot instead of swelling up from a dot.
 */
const TAKE_UP_S = 0.45
const SET_OUT_S = 2.4
const SET_OUT_GAP_MAX_S = 0.16
const RISE_S = 0.6
/** The foot is down by this much of a post's rise; the pole grows for the rest of it. */
const FOOT_BY = 0.3
/** A belt is hooked on once both its posts stand: it is drawn from this much of a post's full size, and is taut at full size. */
const BELT_FROM = 0.9
const MAX_TARGETS = 30
const TARGET_RADIUS_M = 0.33
/** Somebody this near a place has taken it. */
const TAKEN_WITHIN_M = 0.42
/** The page is asked which option the manager is on this often, in frames. */
const ASK_EVERY = 6
/** Once the reorganised line is in effect the places still open are shown this long, in store seconds: time to walk there. */
const AFTER_ACTION_S = 45
const REORGANISE_NAME = ACTIONS.reorganise_queue.name
const PENDING: Partial<Record<IncidentStatus, boolean>> = { dispatched: true, accepted: true, actioned: true }

/** Is "Reorganise queue" the option under the pointer, in keyboard focus or selected on the alert card? */
function reorganisePicked(): boolean {
  const picked = document.querySelectorAll('.of-opt:hover, .of-opt:focus-visible, .of-opt.is-selected')
  for (let i = 0; i < picked.length; i++) {
    if (picked[i].getAttribute('aria-label')?.startsWith(REORGANISE_NAME)) return true
  }
  return false
}

/** Has the manager sent "Reorganise queue", with people still on their way to their places? */
function reorganiseUnderWay(snap: Snapshot): boolean {
  for (const incident of snap.incidents) {
    if (incident.chosen !== 'reorganise_queue' || PENDING[incident.status] !== true) continue
    if (incident.actionedAtS === null || snap.timeS - incident.actionedAtS < AFTER_ACTION_S) return true
  }
  return false
}
const SCREEN = { w: 0.86, h: 0.56, tilt: -0.1 }

function createPostGeometry(): BufferGeometry {
  const base = new CylinderGeometry(POST.baseTopR, POST.baseBottomR, POST.baseH, 24)
  base.translate(0, POST.baseH / 2, 0)
  const pole = new CylinderGeometry(POST.poleR, POST.poleR, POST_HEIGHT_M - POST.baseH, 12)
  pole.translate(0, POST.baseH + (POST_HEIGHT_M - POST.baseH) / 2, 0)
  const head = new SphereGeometry(POST.ballR, 14, 10)
  head.translate(0, POST_HEIGHT_M, 0)
  const merged = mergeGeometries([base, pole, head])
  base.dispose()
  pole.dispose()
  head.dispose()
  if (!merged) throw new Error('stanchion geometry could not be merged')
  return merged
}

interface Lamp { mesh: Mesh<SphereGeometry, MeshStandardMaterial>; glow: Color; level: number }

interface Rig {
  posts: InstancedMesh<BufferGeometry, MeshStandardMaterial>
  belts: InstancedMesh<BoxGeometry, MeshStandardMaterial>
  lamps: Lamp[]
  screen: Screen
  back: Mesh<BoxGeometry, MeshStandardMaterial>
  targets: FloorMarks
  /** 0 to 1 per place in the reorganised line: how strongly its outline is drawn. */
  targetAlpha: Float32Array
  px: Float32Array
  pz: Float32Array
  /** 0 put away to 1 standing, per post. */
  out: Float32Array
  /** Seconds after the set-out starts at which each post begins to rise. */
  due: Float32Array
  dispose: () => void
}

function createRig(): Rig {
  const postGeometry = createPostGeometry()
  const ink = new MeshStandardMaterial({ color: LIT.ink, roughness: 0.38, metalness: 0 })
  const beltMaterial = new MeshStandardMaterial({ color: LIT.maroon, roughness: 0.85, metalness: 0 })
  const posts = new InstancedMesh(postGeometry, ink, MAX_POSTS)
  const beltGeometry = new BoxGeometry(1, BELT.height, BELT.width)
  const belts = new InstancedMesh(beltGeometry, beltMaterial, MAX_BELTS)
  for (const mesh of [posts, belts]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = true
  }
  belts.count = 0

  const lampGeometry = new SphereGeometry(COUNTER.lampRadius, 20, 14)
  const lamps: Lamp[] = COUNTERS.map((_, i) => {
    const material = new MeshStandardMaterial({ color: LIT.inkSoft, roughness: 0.35, metalness: 0, emissive: new Color(0, 0, 0) })
    const mesh = new Mesh(lampGeometry, material)
    const [x, y, z] = lanePoleTop(i)
    // Rests in the pole's cup: the sphere centre sits a little above the rim.
    mesh.position.set(x, y + 0.055, z)
    return { mesh, glow: new Color(0, 0, 0), level: 0 }
  })

  const screen = createScreen(516, 336)
  const panelGeometry = new PlaneGeometry(SCREEN.w, SCREEN.h)
  const panelMaterial = new MeshBasicMaterial({ map: screen.texture })
  const panel = new Mesh(panelGeometry, panelMaterial)
  const backGeometry = new BoxGeometry(SCREEN.w + 0.05, SCREEN.h + 0.05, 0.04)
  const back = new Mesh(backGeometry, ink)
  const y = PROP.standTopY + SCREEN.h / 2 + 0.03
  // Faces the queue, which stands to the south, and leans back a touch toward the eye.
  back.position.set(CHECKOUT_SCREEN[0], y, CHECKOUT_SCREEN[1])
  back.rotation.x = SCREEN.tilt
  back.castShadow = true
  panel.position.set(0, 0, 0.0215)
  back.add(panel)

  const targets = new FloorMarks(MAX_TARGETS, 4)
  return {
    posts, belts, lamps, screen, back, targets,
    targetAlpha: new Float32Array(MAX_TARGETS),
    px: new Float32Array(MAX_POSTS),
    pz: new Float32Array(MAX_POSTS),
    out: new Float32Array(MAX_POSTS),
    due: new Float32Array(MAX_POSTS),
    dispose: () => {
      postGeometry.dispose()
      beltGeometry.dispose()
      lampGeometry.dispose()
      panelGeometry.dispose()
      backGeometry.dispose()
      ink.dispose()
      beltMaterial.dispose()
      panelMaterial.dispose()
      screen.texture.dispose()
      targets.dispose()
      for (const lamp of lamps) lamp.mesh.material.dispose()
    },
  }
}

const LAMP_CODE: Record<CounterState, number> = { closed: 0, opening: 1, open: 2 }
const matrix = new Matrix4()
const position = new Vector3()
const rotation = new Quaternion()
const scale = new Vector3()
const up = new Vector3(0, 1, 0)
const tail: [number, number] = [0, 0]

export function Checkout({ arm }: CheckoutProps): ReactNode {
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({
    plan: null as StanchionPlan | null,
    /** The layout being set out next, while the posts of the last one are taken up. */
    next: null as StanchionPlan | null,
    layout: '',
    settled: false,
    clock: 0,
    timeS: 0,
    screenKey: -1,
    asked: 0,
    picked: false,
    targetsOn: false,
    primed: false,
  }), [])
  useEffect(() => {
    // Draws the screen again once the typeface has loaded, so the first paint is not left in a fallback face.
    const cancel = whenTypeReady(() => { anim.screenKey = -1 })
    if (arm === 'main') publishDiag('__posts', rig)
    return () => {
      cancel()
      rig.dispose()
    }
  }, [arm, rig, anim])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const checkout = snap.checkout
    const t = ambientTime()

    // Stanchions. The first frame, and the frame after a jump in the store clock, show the layout as it stands.
    const cut = Math.abs(snap.timeS - anim.timeS) > CUT_STORE_S
    anim.timeS = snap.timeS
    if (anim.plan === null || cut || anim.layout !== checkout.layout) {
      const plan = planStanchions(checkout.layout, checkout.path)
      if (anim.plan === null || cut) {
        anim.plan = plan
        anim.next = null
        for (let i = 0; i < MAX_POSTS; i++) {
          rig.px[i] = plan.posts[i * 2]
          rig.pz[i] = plan.posts[i * 2 + 1]
          rig.out[i] = i < plan.used ? 1 : 0
          rig.due[i] = -RISE_S
        }
        anim.clock = 0
      } else {
        anim.next = plan
      }
      anim.layout = checkout.layout
      anim.settled = false
    }
    if (anim.plan && !anim.settled) {
      if (anim.next) {
        // Taking up: every post of the old layout goes down together.
        let standing = 0
        for (let i = 0; i < MAX_POSTS; i++) {
          rig.out[i] = Math.max(rig.out[i] - dt / TAKE_UP_S, 0)
          standing = Math.max(standing, rig.out[i])
        }
        if (standing === 0) {
          const plan = anim.next
          anim.plan = plan
          anim.next = null
          anim.clock = 0
          // Setting out: nearest the head of the line first.
          const [hx, hz] = checkout.path[0] ?? [0, 0]
          for (let i = 0; i < MAX_POSTS; i++) {
            rig.px[i] = plan.posts[i * 2]
            rig.pz[i] = plan.posts[i * 2 + 1]
            let before = 0
            const d = Math.hypot(rig.px[i] - hx, rig.pz[i] - hz)
            for (let j = 0; j < plan.used; j++) {
              const dj = Math.hypot(plan.posts[j * 2] - hx, plan.posts[j * 2 + 1] - hz)
              if (dj < d || (dj === d && j < i)) before++
            }
            rig.due[i] = before * Math.min(SET_OUT_S / Math.max(plan.used, 1), SET_OUT_GAP_MAX_S)
          }
        }
      } else {
        anim.clock += dt
      }
      const plan = anim.plan
      let done = anim.next === null
      for (let i = 0; i < MAX_POSTS; i++) {
        if (anim.next === null) {
          const u = i < plan.used ? Math.min(Math.max((anim.clock - rig.due[i]) / RISE_S, 0), 1) : 0
          rig.out[i] = u * u * (3 - 2 * u)
          if (i < plan.used && u < 1) done = false
        }
        // The foot comes down first, at its full width; the pole then rises out of it.
        const foot = Math.min(rig.out[i] / FOOT_BY, 1)
        const wide = foot * foot * (3 - 2 * foot)
        matrix.makeScale(wide, rig.out[i], wide).setPosition(rig.px[i], 0, rig.pz[i])
        matrix.toArray(rig.posts.instanceMatrix.array, i * 16)
      }
      let drawn = 0
      for (let j = 0; j < plan.beltCount; j++) {
        const a = plan.belts[j * 2]
        const b = plan.belts[j * 2 + 1]
        const taut = (Math.min(rig.out[a], rig.out[b]) - BELT_FROM) / (1 - BELT_FROM)
        if (taut <= 0) continue
        const dx = rig.px[b] - rig.px[a]
        const dz = rig.pz[b] - rig.pz[a]
        position.set((rig.px[a] + rig.px[b]) / 2, BELT_Y, (rig.pz[a] + rig.pz[b]) / 2)
        rotation.setFromAxisAngle(up, -Math.atan2(dz, dx))
        scale.set(Math.max(Math.hypot(dx, dz), 0.001), Math.min(taut, 1), 1)
        matrix.compose(position, rotation, scale)
        matrix.toArray(rig.belts.instanceMatrix.array, drawn * 16)
        drawn++
      }
      rig.belts.count = drawn
      rig.posts.instanceMatrix.needsUpdate = true
      rig.belts.instanceMatrix.needsUpdate = true
      anim.settled = done
    }

    // Lane lamps: dark when closed, pulsing system blue while opening, white when open.
    let screenKey = 0
    for (let i = 0; i < rig.lamps.length; i++) {
      const lamp = rig.lamps[i]
      const state: CounterState = checkout.counters[i]?.state ?? 'closed'
      screenKey = screenKey * 3 + LAMP_CODE[state]
      const pulse = 0.72 + 0.28 * Math.sin(t * 4.2)
      const target = state === 'open' ? C.card : state === 'opening' ? C.system : C.ink
      const level = state === 'open' ? 1 : state === 'opening' ? pulse : 0
      const k = anim.primed ? 1 - Math.exp(-7 * dt) : 1
      lamp.glow.lerp(target, k)
      lamp.level += (level - lamp.level) * k
      lamp.mesh.material.emissive.copy(lamp.glow).multiplyScalar(lamp.level)
    }
    if (screenKey !== anim.screenKey) {
      anim.screenKey = screenKey
      drawCheckout(rig.screen, checkout.counters)
    }

    // Where the people now waiting would stand in the reorganised line: only while the manager is on that option
    // or has sent it, only on the store they manage, and only the places nobody has taken yet.
    if (arm === 'main' && ++anim.asked % ASK_EVERY === 0) anim.picked = !useApp.getState().compare && reorganisePicked()
    const wanted = arm === 'main' && !isUncertain(snap.zones.D.quality)
      && ((anim.picked && checkout.layout === 'line') || reorganiseUnderWay(snap))
    const places = wanted ? Math.min(checkout.queue, MAX_TARGETS) : 0
    rig.targets.begin(t)
    if (places > 0 || anim.targetsOn) {
      const sh = snap.shoppers
      const k = anim.primed ? 1 - Math.exp(-6 * dt) : 1
      let any = false
      for (let j = 0; j < MAX_TARGETS; j++) {
        let open = j < places
        if (open) {
          pointAlong(QUEUE_PATH_SERPENTINE, j * QUEUE_SPACING_M, tail)
          for (let p = 0; p < sh.count && open; p++) {
            if (Math.abs(sh.x[p] - tail[0]) < TAKEN_WITHIN_M && Math.abs(sh.z[p] - tail[1]) < TAKEN_WITHIN_M
              && Math.hypot(sh.x[p] - tail[0], sh.z[p] - tail[1]) < TAKEN_WITHIN_M) open = false
          }
        }
        rig.targetAlpha[j] += ((open ? 1 : 0) - rig.targetAlpha[j]) * k
        if (rig.targetAlpha[j] < 0.02) continue
        any = true
        if (!open) pointAlong(QUEUE_PATH_SERPENTINE, j * QUEUE_SPACING_M, tail)
        rig.targets.add(tail[0], LAYER.forecast, tail[1], TARGET_RADIUS_M, C.system, rig.targetAlpha[j], MARK_PREDICTED, 0.07)
      }
      anim.targetsOn = any
    }
    rig.targets.end()
    anim.primed = true
  })

  return (
    <>
      <primitive object={rig.posts} />
      <primitive object={rig.belts} />
      {rig.lamps.map((lamp, i) => (
        <primitive key={i} object={lamp.mesh} />
      ))}
      <primitive object={rig.back} />
      <primitive object={rig.targets.mesh} />
    </>
  )
}
