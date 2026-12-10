// State painted on the floor: zone washes and borders (the product's ZoneFloors.tsx), heat contours on zone A (its
// HeatLayer.tsx) and the red hatch on the walkway stretch the checkout line blocks (its Walkway.tsx footprint).
import {
  ClampToEdgeWrapping, Color, DataTexture, LinearFilter, Mesh, PlaneGeometry, RedFormat, ShaderMaterial, UnsignedByteType,
  Vector2, Vector3, Vector4, type Object3D,
} from 'three'
import type { ZoneId, ZoneState } from '../contracts'
import { Fade } from './fade'
import { HATCH_RECT, LAYER, STORE, ZONES, ZONE_ORDER, type Rect } from './layout'
import { C, GLSL_OUTPUT, STATE_COLOR } from './tokens'

const FLAT_VERTEX = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

function floorPlane(rect: Rect, y: number, outset = 0): PlaneGeometry {
  const geo = new PlaneGeometry(rect.x1 - rect.x0 + outset * 2, rect.z1 - rect.z0 + outset * 2)
  geo.rotateX(-Math.PI / 2)
  geo.translate((rect.x0 + rect.x1) / 2, y, (rect.z0 + rect.z1) / 2)
  return geo
}

// --- zone washes and borders ---------------------------------------------------------------------------------------

/**
 * The product keeps a healthy zone nearly colourless. On a slide the state has to read at a glance from the back of
 * the room, so the wash is a touch stronger than the product's and a clear zone gets its thin green border too. It
 * stays a tint on a white floor: never a fill.
 */
const WASH_ALPHA: Record<ZoneState, number> = { none: 0, clear: 0.035, building: 0.09, spilling: 0.1, blocked: 0.12, uncertain: 0 }
const BORDER_ALPHA: Record<ZoneState, number> = { none: 0, clear: 0.9, building: 1, spilling: 1, blocked: 1, uncertain: 0.95 }
const OUTSET_M = 0.03

const ZONE_FRAGMENT = /* glsl */ `
  uniform vec4 uRect;
  uniform vec3 uColor;
  uniform vec3 uGrey;
  uniform float uUncertain;
  uniform float uWash;
  uniform float uBorder;
  varying vec2 vPos;
  const float BORDER_M = 0.14;
  const float CORNER_M = 0.02;
  const float HATCH_PERIOD_M = 0.62;
  const float HATCH_STRIPE = 0.34;
  void main() {
    vec2 centre = (uRect.xy + uRect.zw) * 0.5;
    vec2 halfSize = (uRect.zw - uRect.xy) * 0.5;
    vec2 q = abs(vPos - centre) - halfSize + CORNER_M;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - CORNER_M;
    float aa = fwidth(d);
    float inside = 1.0 - smoothstep(-aa, 0.0, d);
    float edge = smoothstep(-BORDER_M - aa, -BORDER_M, d) * inside;
    float h = (vPos.x + vPos.y) / HATCH_PERIOD_M;
    float hAa = fwidth(h);
    float soft = max(hAa, 0.07);
    float stripe = 1.0 - smoothstep(HATCH_STRIPE * 0.5 - soft * 0.5, HATCH_STRIPE * 0.5 + soft * 0.5, abs(fract(h) - 0.5));
    float hatch = mix(HATCH_STRIPE, stripe, 1.0 - smoothstep(0.1, 0.28, hAa));
    float seenAlpha = max(uWash, edge * uBorder);
    float blindAlpha = max(0.05 + hatch * 0.17, edge * 0.95) * uBorder;
    vec3 col = mix(uColor, uGrey, uUncertain);
    float alpha = mix(seenAlpha, blindAlpha, uUncertain) * inside;
    gl_FragColor = vec4(col, alpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

interface ZoneFloor {
  mesh: Mesh<PlaneGeometry, ShaderMaterial>
  color: Color
  fromColor: Color
  goalColor: Color
  wash: Fade
  border: Fade
  uncertain: Fade
  tint: Fade
}

export class ZoneFloors {
  private readonly floors: ZoneFloor[]

  constructor(parent: Object3D) {
    this.floors = ZONE_ORDER.map((id) => {
      const { rect } = ZONES[id]
      const material = new ShaderMaterial({
        vertexShader: FLAT_VERTEX,
        fragmentShader: ZONE_FRAGMENT,
        uniforms: {
          uRect: { value: new Vector4(rect.x0 - OUTSET_M, rect.z0 - OUTSET_M, rect.x1 + OUTSET_M, rect.z1 + OUTSET_M) },
          uColor: { value: new Color().copy(C.clear) },
          uGrey: { value: C.uncertain },
          uUncertain: { value: 0 },
          uWash: { value: 0 },
          uBorder: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      })
      const mesh = new Mesh(floorPlane(rect, LAYER.wash, OUTSET_M), material)
      mesh.renderOrder = 1
      mesh.visible = false
      parent.add(mesh)
      return {
        mesh,
        color: material.uniforms.uColor!.value as Color,
        fromColor: new Color().copy(C.clear),
        goalColor: new Color().copy(C.clear),
        wash: new Fade(),
        border: new Fade(),
        uncertain: new Fade(),
        tint: new Fade(1),
      }
    })
  }

  apply(zones: Partial<Record<ZoneId, ZoneState>> | undefined, immediate: boolean): void {
    ZONE_ORDER.forEach((id, i) => {
      const f = this.floors[i] as ZoneFloor
      const state = zones?.[id] ?? 'none'
      // 'none' fades the colour out in place, so the hue does not change on the way.
      if (state !== 'none' && state !== 'uncertain') {
        const goal = STATE_COLOR[state]
        if (!goal.equals(f.goalColor)) {
          // A zone that showed nothing takes its new colour at once; a coloured one blends across.
          f.fromColor.copy(f.border.value > 0.01 ? f.color : goal)
          f.goalColor.copy(goal)
          f.tint.set(0, true)
          f.tint.set(1, immediate)
        }
      }
      f.wash.set(WASH_ALPHA[state], immediate)
      f.border.set(BORDER_ALPHA[state], immediate)
      f.uncertain.set(state === 'uncertain' ? 1 : 0, immediate)
      if (immediate) f.color.copy(f.goalColor)    })
  }

  update(dt: number): boolean {
    let moving = false
    for (const f of this.floors) {
      if (f.tint.step(dt)) moving = true
      f.color.copy(f.fromColor).lerp(f.goalColor, f.tint.value)
      if (f.wash.step(dt)) moving = true
      if (f.border.step(dt)) moving = true
      if (f.uncertain.step(dt)) moving = true
      const u = f.mesh.material.uniforms
      ;(u.uWash as { value: number }).value = f.wash.value
      ;(u.uBorder as { value: number }).value = f.border.value
      ;(u.uUncertain as { value: number }).value = f.uncertain.value
      f.mesh.visible = f.wash.value > 0.001 || f.border.value > 0.001
    }
    return moving
  }

  /** Colour zone A's heat should take: the zone's own state colour, or quiet amber when the zone shows no state. */
  heatTintOfA(): { color: Color; gain: number } {
    const a = this.floors[0] as ZoneFloor
    const coloured = a.border.goal > 0 && a.uncertain.goal === 0 && !a.goalColor.equals(C.clear)
    return coloured ? { color: a.goalColor, gain: 1 } : { color: C.building, gain: 0.6 }
  }

  dispose(): void {
    for (const f of this.floors) {
      f.mesh.removeFromParent()
      f.mesh.geometry.dispose()
      f.mesh.material.dispose()
    }
  }
}

// --- heat on zone A -------------------------------------------------------------------------------------------------

/** Heat grid: 0.25 m cells over the whole store. */
const CELL_M = 0.25
const COLS = Math.round((STORE.x1 - STORE.x0) / CELL_M)
const ROWS = Math.round((STORE.z1 - STORE.z0) / CELL_M)
/** How far a standing person's presence spreads on the floor, as a Gaussian sigma in metres. */
const SPREAD_M = 0.85

const HEAT_FRAGMENT = /* glsl */ `
  uniform sampler2D uHeat;
  uniform vec4 uStore;
  uniform vec4 uZone;
  uniform vec3 uTint;
  uniform float uGain;
  uniform float uAmount;
  varying vec2 vPos;
  const float T1 = 0.2;
  const float T2 = 0.36;
  const float T3 = 0.56;
  const float OUTER_FEATHER = 0.06;
  const float STEP_FEATHER = 0.018;
  const float ZONE_FEATHER_M = 0.35;
  void main() {
    vec2 uv = (vPos - uStore.xy) / (uStore.zw - uStore.xy);
    float h = texture2D(uHeat, uv).r * uAmount;
    float aa = fwidth(h);
    float b1 = smoothstep(T1 - max(aa, OUTER_FEATHER), T1 + max(aa, OUTER_FEATHER), h);
    float b2 = smoothstep(T2 - max(aa, STEP_FEATHER), T2 + max(aa, STEP_FEATHER), h);
    float b3 = smoothstep(T3 - max(aa, STEP_FEATHER), T3 + max(aa, STEP_FEATHER), h);
    // Inside a zone the bands are steps of the zone's one colour, never a second state hue under its border.
    vec3 col = uTint * (1.0 - 0.1 * b2 - 0.1 * b3);
    float alpha = (b1 * 0.23 + b2 * 0.13 + b3 * 0.14) * uGain;
    vec2 dz = min(vPos - uZone.xy, uZone.zw - vPos);
    alpha *= smoothstep(-0.05, ZONE_FEATHER_M, min(dz.x, dz.y));
    gl_FragColor = vec4(col, alpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

const vertex = new Vector3()

/**
 * Builds the crowd density of zone A from the people actually standing in the model: every figure vertex near the
 * floor drops into a 0.25 m cell, the grid is blurred by a Gaussian about a body wide, and the busiest cell is 1.
 */
export function densityFromFigures(root: Object3D, isFigure: (o: Object3D) => boolean, rect: Rect): Uint8Array {
  const counts = new Float32Array(COLS * ROWS)
  root.updateMatrixWorld(true)
  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh || !isFigure(o)) return
    const pos = mesh.geometry.getAttribute('position')
    if (!pos) return
    for (let i = 0; i < pos.count; i++) {
      vertex.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
      // Legs and feet only: where a person stands, not where an arm reaches.
      if (vertex.y > 0.6) continue
      if (vertex.x < rect.x0 - 1 || vertex.x > rect.x1 + 1 || vertex.z < rect.z0 - 1 || vertex.z > rect.z1 + 1) continue
      const c = Math.floor((vertex.x - STORE.x0) / CELL_M)
      const r = Math.floor((vertex.z - STORE.z0) / CELL_M)
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS) counts[r * COLS + c] = (counts[r * COLS + c] ?? 0) + 1
    }
  })
  // Separable Gaussian blur.
  const radius = Math.ceil((SPREAD_M * 2.5) / CELL_M)
  const kernel: number[] = []
  let sum = 0
  for (let k = -radius; k <= radius; k++) {
    const w = Math.exp(-((k * CELL_M) ** 2) / (2 * SPREAD_M * SPREAD_M))
    kernel.push(w)
    sum += w
  }
  const norm = kernel.map((w) => w / sum)
  const tmp = new Float32Array(COLS * ROWS)
  const out = new Float32Array(COLS * ROWS)
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      let v = 0
      for (let k = -radius; k <= radius; k++) {
        const cc = Math.min(COLS - 1, Math.max(0, c + k))
        v += (counts[r * COLS + cc] ?? 0) * (norm[k + radius] ?? 0)
      }
      tmp[r * COLS + c] = v
    }
  }
  let peak = 0
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      let v = 0
      for (let k = -radius; k <= radius; k++) {
        const rr = Math.min(ROWS - 1, Math.max(0, r + k))
        v += (tmp[rr * COLS + c] ?? 0) * (norm[k + radius] ?? 0)
      }
      out[r * COLS + c] = v
      if (v > peak) peak = v
    }
  }
  const bytes = new Uint8Array(COLS * ROWS)
  if (peak > 0) for (let i = 0; i < bytes.length; i++) bytes[i] = Math.round(Math.min(1, (out[i] ?? 0) / peak) * 255)
  return bytes
}

export class Heat {
  private readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly texture: DataTexture
  private readonly amount = new Fade()

  constructor(parent: Object3D, density: Uint8Array) {
    this.texture = new DataTexture(density, COLS, ROWS, RedFormat, UnsignedByteType)
    this.texture.minFilter = LinearFilter
    this.texture.magFilter = LinearFilter
    this.texture.wrapS = ClampToEdgeWrapping
    this.texture.wrapT = ClampToEdgeWrapping
    this.texture.unpackAlignment = 1
    this.texture.needsUpdate = true
    const a = ZONES.A.rect
    const material = new ShaderMaterial({
      vertexShader: FLAT_VERTEX,
      fragmentShader: HEAT_FRAGMENT,
      uniforms: {
        uHeat: { value: this.texture },
        uStore: { value: new Vector4(STORE.x0, STORE.z0, STORE.x1, STORE.z1) },
        uZone: { value: new Vector4(a.x0, a.z0, a.x1, a.z1) },
        uTint: { value: new Color().copy(C.blocked) },
        uGain: { value: 1 },
        uAmount: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    })
    this.mesh = new Mesh(floorPlane(STORE, LAYER.heat), material)
    this.mesh.renderOrder = 2
    this.mesh.visible = false
    parent.add(this.mesh)
  }

  apply(heat: number | undefined, tint: { color: Color; gain: number }, immediate: boolean): void {
    this.amount.set(Math.min(1, Math.max(0, heat ?? 0)), immediate)
    const u = this.mesh.material.uniforms
    ;(u.uTint?.value as Color).copy(tint.color)
    ;(u.uGain as { value: number }).value = tint.gain
  }

  update(dt: number): boolean {
    const moving = this.amount.step(dt)
    ;(this.mesh.material.uniforms.uAmount as { value: number }).value = this.amount.value
    this.mesh.visible = this.amount.value > 0.001
    return moving
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.texture.dispose()
  }
}

// --- walkway hatch ----------------------------------------------------------------------------------------------------

const HATCH_FRAGMENT = /* glsl */ `
  uniform vec2 uSize;
  uniform vec2 uCentre;
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vPos;
  void main() {
    vec2 p = vPos - uCentre;
    vec2 q = abs(p) - uSize * 0.5;
    float d = max(q.x, q.y);
    float aa = fwidth(d);
    float edge = smoothstep(-0.07 - aa, -0.07, d);
    // Hatch in model metres, as on a floor plan.
    float h = (vPos.x - vPos.y) / 0.3;
    float hatch = 1.0 - smoothstep(0.2, 0.2 + fwidth(h), abs(fract(h) - 0.5));
    float alpha = max(max(edge, hatch * 0.82), 0.2);
    gl_FragColor = vec4(uColor, alpha * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

export class WalkwayHatch {
  private readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly alpha = new Fade()

  constructor(parent: Object3D) {
    const r = HATCH_RECT
    const material = new ShaderMaterial({
      vertexShader: FLAT_VERTEX,
      fragmentShader: HATCH_FRAGMENT,
      uniforms: {
        uSize: { value: new Vector2(r.x1 - r.x0, r.z1 - r.z0) },
        uCentre: { value: new Vector2((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2) },
        uColor: { value: C.blocked },
        uAlpha: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    })
    this.mesh = new Mesh(floorPlane(r, LAYER.obstruction), material)
    this.mesh.renderOrder = 3
    this.mesh.visible = false
    parent.add(this.mesh)
  }

  private pending: { goal: number; wait: number } | null = null

  /**
   * delay: seconds to hold the hatch as it is before it changes. The hatch marks where the line actually stands, so
   * while the line is still walking out into the walkway (or back out of it) the hatch waits for it.
   */
  apply(on: boolean | undefined, immediate: boolean, delay = 0): void {
    const goal = on ? 1 : 0
    if (immediate || delay <= 0) {
      this.pending = null
      this.alpha.set(goal, immediate)
    } else if (goal !== this.alpha.goal || this.pending) {
      this.pending = { goal, wait: delay }
    }
  }

  update(dt: number): boolean {
    let moving = false
    if (this.pending) {
      moving = true
      this.pending.wait -= dt
      if (this.pending.wait <= 0) {
        this.alpha.set(this.pending.goal, false)
        this.pending = null
      }
    }
    if (this.alpha.step(dt)) moving = true
    ;(this.mesh.material.uniforms.uAlpha as { value: number }).value = this.alpha.value
    this.mesh.visible = this.alpha.value > 0.001
    return moving
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
