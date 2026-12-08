/**
 * Live state of the checkout: queue stanchions that glide into the new
 * arrangement when the queue is reorganised, the lane lamp on each counter,
 * the screen that calls the open counters, and the predicted queue five
 * minutes ahead drawn on the floor as dashed outlines continuing the line.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector3, type BufferGeometry,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CHECKOUT_SCREEN, COUNTERS, QUEUE_SPACING_M, STORE } from '../../sim/layout'
import type { CounterState } from '../../sim/types'
import { liveSnapshot, type Arm } from '../../state/store'
import { COUNTER, lanePoleTop } from '../dims'
import { publishDiag } from './diag'
import { FloorMarks, MARK_PREDICTED } from './floorMarks'
import { pointAlong } from './ribbon'
import { createScreen, drawCheckout, whenTypeReady, type Screen } from './screens'
import { C, LAYER, LIT, PROP, ambientTime, damp, isUncertain } from './shared'
import { MAX_BELTS, MAX_POSTS, planStanchions, type StanchionPlan } from './stanchions'

export interface CheckoutProps { arm: Arm }

const POST_HEIGHT_M = 0.96
const BELT_Y = 0.87
const GLIDE_LAMBDA = 2.6
const MAX_FORECAST_MARKS = 18
const FORECAST_RADIUS_M = 0.33
/** Predicted people who no longer fit along the path turn along the south wall instead of standing outside the store. */
const TAIL_LIMIT_Z = STORE.z1 - 1
const SCREEN = { w: 0.86, h: 0.56, tilt: -0.1 }

function createPostGeometry(): BufferGeometry {
  const base = new CylinderGeometry(0.13, 0.15, 0.03, 20)
  base.translate(0, 0.015, 0)
  const pole = new CylinderGeometry(0.02, 0.02, POST_HEIGHT_M - 0.03, 10)
  pole.translate(0, 0.03 + (POST_HEIGHT_M - 0.03) / 2, 0)
  const head = new CylinderGeometry(0.036, 0.036, 0.075, 12)
  head.translate(0, POST_HEIGHT_M - 0.03, 0)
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
  forecast: FloorMarks
  px: Float32Array
  pz: Float32Array
  /** 0 put away to 1 standing, per post. */
  out: Float32Array
  dispose: () => void
}

function createRig(): Rig {
  const postGeometry = createPostGeometry()
  const ink = new MeshStandardMaterial({ color: LIT.ink, roughness: 0.38, metalness: 0 })
  const beltMaterial = new MeshStandardMaterial({ color: LIT.inkSoft, roughness: 0.85, metalness: 0 })
  const posts = new InstancedMesh(postGeometry, ink, MAX_POSTS)
  const beltGeometry = new BoxGeometry(1, 0.05, 0.012)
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

  const forecast = new FloorMarks(MAX_FORECAST_MARKS, 4)
  return {
    posts, belts, lamps, screen, back, forecast,
    px: new Float32Array(MAX_POSTS),
    pz: new Float32Array(MAX_POSTS),
    out: new Float32Array(MAX_POSTS),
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
      forecast.dispose()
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
    layout: '',
    settled: false,
    tension: 1,
    screenKey: -1,
    forecast: 0,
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

    // Stanchions. A new layout gives every post a new place; they glide there and the belts follow.
    if (anim.plan === null || anim.layout !== checkout.layout) {
      const first = anim.plan === null
      anim.layout = checkout.layout
      anim.plan = planStanchions(checkout.layout, checkout.path)
      anim.settled = false
      if (first) {
        for (let i = 0; i < MAX_POSTS; i++) {
          rig.px[i] = anim.plan.posts[i * 2]
          rig.pz[i] = anim.plan.posts[i * 2 + 1]
          rig.out[i] = i < anim.plan.used ? 1 : 0
        }
      } else {
        anim.tension = 0
      }
    }
    const plan = anim.plan
    if (plan && !anim.settled) {
      const k = 1 - Math.exp(-GLIDE_LAMBDA * dt)
      let far = 0
      for (let i = 0; i < MAX_POSTS; i++) {
        const dx = plan.posts[i * 2] - rig.px[i]
        const dz = plan.posts[i * 2 + 1] - rig.pz[i]
        far = Math.max(far, Math.abs(dx), Math.abs(dz))
        rig.px[i] += dx * k
        rig.pz[i] += dz * k
        // Spare posts shrink away as they reach the store point and grow as they leave it.
        const out = i < plan.used ? 1 : 0
        far = Math.max(far, Math.abs(out - rig.out[i]))
        rig.out[i] += (out - rig.out[i]) * (1 - Math.exp(-(out ? 9 : 2.2) * dt))
        matrix.makeScale(rig.out[i], rig.out[i], rig.out[i]).setPosition(rig.px[i], 0, rig.pz[i])
        matrix.toArray(rig.posts.instanceMatrix.array, i * 16)
      }
      // Belts are pulled out as the posts arrive.
      anim.tension = damp(anim.tension, 1, 3, dt)
      for (let j = 0; j < plan.beltCount; j++) {
        const a = plan.belts[j * 2]
        const b = plan.belts[j * 2 + 1]
        const dx = rig.px[b] - rig.px[a]
        const dz = rig.pz[b] - rig.pz[a]
        position.set((rig.px[a] + rig.px[b]) / 2, BELT_Y, (rig.pz[a] + rig.pz[b]) / 2)
        rotation.setFromAxisAngle(up, -Math.atan2(dz, dx))
        scale.set(Math.max(Math.hypot(dx, dz), 0.001), anim.tension, 1)
        matrix.compose(position, rotation, scale)
        matrix.toArray(rig.belts.instanceMatrix.array, j * 16)
      }
      rig.belts.count = plan.beltCount
      rig.posts.instanceMatrix.needsUpdate = true
      rig.belts.instanceMatrix.needsUpdate = true
      anim.settled = far < 0.002 && anim.tension > 0.995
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

    // Predicted queue in five minutes: the people it would add, as dashed outlines beyond the tail.
    const extra = isUncertain(snap.zones.D.quality) ? 0 : Math.min(Math.max(Math.round(checkout.q5) - checkout.queue, 0), MAX_FORECAST_MARKS)
    anim.forecast = anim.primed ? damp(anim.forecast, extra, 5, dt) : extra
    rig.forecast.begin(t)
    const marks = Math.min(Math.ceil(anim.forecast - 0.02), MAX_FORECAST_MARKS)
    for (let j = 0; j < marks; j++) {
      pointAlong(checkout.path, (checkout.queue + j) * QUEUE_SPACING_M, tail)
      if (tail[1] > TAIL_LIMIT_Z) {
        tail[0] -= tail[1] - TAIL_LIMIT_Z
        tail[1] = TAIL_LIMIT_Z
      }
      const alpha = Math.min(Math.max(anim.forecast - j, 0), 1)
      rig.forecast.add(tail[0], LAYER.forecast, tail[1], FORECAST_RADIUS_M, C.system, alpha, MARK_PREDICTED, 0.07)
    }
    rig.forecast.end()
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
      <primitive object={rig.forecast.mesh} />
    </>
  )
}
