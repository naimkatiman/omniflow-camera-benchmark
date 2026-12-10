// Everything OmniFlow draws on the floor in system blue: the shopper's journey with its station markers, the staff
// dispatch route to counter 3 with its counter bay and the ring round the walker, and the chevrons from the sale sign
// to zone B. Ported from the product's Dispatch.tsx, chevrons.ts and floorMarks; the journey is the deck's own.
import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, type BufferGeometry, type Object3D } from 'three'
import { Fade } from './fade'
import { COUNTER_3, GUIDE_PATH, JOURNEY_PATH, JOURNEY_STATION_AT, LAYER, type Pt } from './layout'
import { createRibbon, roundCorners } from './ribbon'
import { C, GLSL_OUTPUT } from './tokens'

const RIBBON_VERTEX = /* glsl */ `
  attribute vec2 aLine;
  varying vec2 vLine;
  void main() {
    vLine = aLine;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const MARK_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

type Uniforms = Record<string, { value: unknown }>
const setU = (m: ShaderMaterial, name: string, v: number): void => {
  ;(m.uniforms as Uniforms)[name]!.value = v
}

function flatMark(fragment: string, size: number, uniforms: Uniforms): Mesh<PlaneGeometry, ShaderMaterial> {
  const geo = new PlaneGeometry(size, size)
  geo.rotateX(-Math.PI / 2)
  const material = new ShaderMaterial({ vertexShader: MARK_VERTEX, fragmentShader: fragment, uniforms, transparent: true, depthWrite: false })
  const mesh = new Mesh(geo, material)
  mesh.renderOrder = 6
  mesh.visible = false
  return mesh
}

// --- journey ---------------------------------------------------------------------------------------------------------

const JOURNEY_HALF_M = 0.36
/** Size of a station marker's square on the floor. Sized to read on a slide where the whole store is in view. */
const STATION_M = 1.6

const JOURNEY_FRAGMENT = /* glsl */ `
  uniform float uDrawn;
  uniform float uPreview;
  uniform float uAlpha;
  uniform vec3 uColor;
  uniform vec3 uCasing;
  varying vec2 vLine;
  const float STRIP_HALF_M = ${JOURNEY_HALF_M.toFixed(3)};
  const float LINE_HALF_M = 0.13;
  const float CASING_M = 0.05;
  const float DASH_PERIOD_M = 0.7;
  const float DASH_HALF_M = 0.2;
  void main() {
    float across = abs(vLine.y) * STRIP_HALF_M;
    float aa = max(fwidth(vLine.x), fwidth(vLine.y) * STRIP_HALF_M);
    float along = vLine.x;
    // Walked so far: one solid line. Still ahead: the same line in dashes, quieter, because it is not yet walked.
    float walked = 1.0 - smoothstep(uDrawn - aa, uDrawn + aa, along);
    float dashCell = abs(fract(along / DASH_PERIOD_M) - 0.5) * DASH_PERIOD_M;
    float solidD = across - LINE_HALF_M;
    float dashD = max(across - LINE_HALF_M * 0.8, dashCell - DASH_HALF_M);
    float d = mix(dashD, solidD, walked);
    float inner = 1.0 - smoothstep(-aa, aa, d);
    float outer = 1.0 - smoothstep(-aa, aa, d - CASING_M);
    float strength = mix(uPreview * 0.55, 1.0, walked);
    gl_FragColor = vec4(mix(uCasing, uColor, inner), max(inner, outer * 0.92) * strength * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

const STATION_FRAGMENT = /* glsl */ `
  uniform float uAlpha;
  uniform float uGrow;
  uniform vec3 uColor;
  uniform vec3 uCard;
  varying vec2 vUv;
  void main() {
    // Unit square of STATION_M: a white disc with a blue ring and a blue core, like a stop on a transit map.
    float r = length(vUv - 0.5) * ${STATION_M.toFixed(3)} / max(uGrow, 0.001);
    float aa = fwidth(r);
    float disc = 1.0 - smoothstep(0.56 - aa, 0.56 + aa, r);
    float ring = disc * smoothstep(0.42 - aa, 0.42 + aa, r);
    float core = 1.0 - smoothstep(0.23 - aa, 0.23 + aa, r);
    vec3 col = mix(uCard, uColor, max(ring, core));
    gl_FragColor = vec4(col, disc * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

/** Seconds the line takes to walk from one station to the next. */
const JOURNEY_LEG_S = 0.9

export class Journey {
  private readonly line: Mesh<BufferGeometry, ShaderMaterial>
  private readonly stations: { mesh: Mesh<PlaneGeometry, ShaderMaterial>; grow: Fade }[]
  /** Distance along the drawn line of each station. */
  private readonly at: number[]
  private readonly alpha = new Fade()
  private drawn = 0
  private drawnGoal = 0
  private readonly length: number

  constructor(parent: Object3D) {
    const rounded = roundCorners(JOURNEY_PATH, 0.55, 6)
    const ribbon = createRibbon(rounded.points, JOURNEY_HALF_M, LAYER.route)
    this.length = ribbon.length
    this.at = JOURNEY_STATION_AT.map((i) => ribbon.distances[rounded.indexOf[i] ?? 0] ?? 0)
    const material = new ShaderMaterial({
      vertexShader: RIBBON_VERTEX,
      fragmentShader: JOURNEY_FRAGMENT,
      uniforms: { uDrawn: { value: 0 }, uPreview: { value: 1 }, uAlpha: { value: 0 }, uColor: { value: C.system }, uCasing: { value: C.card } },
      transparent: true,
      depthWrite: false,
    })
    this.line = new Mesh(ribbon.geometry, material)
    this.line.renderOrder = 5
    this.line.frustumCulled = false
    this.line.visible = false
    parent.add(this.line)
    this.stations = JOURNEY_STATION_AT.map((i) => {
      const p = JOURNEY_PATH[i] as Pt
      const mesh = flatMark(STATION_FRAGMENT, STATION_M, { uAlpha: { value: 0 }, uGrow: { value: 0 }, uColor: { value: C.system }, uCard: { value: C.card } })
      mesh.position.set(p[0], LAYER.mark, p[1])
      parent.add(mesh)
      return { mesh, grow: new Fade(0, 9) }
    })
  }

  /** progress: stations reached, 0 to 5. With none reached the whole route shows as a quiet dashed preview. */
  apply(on: boolean, progress: number, immediate: boolean): void {
    this.alpha.set(on ? 1 : 0, immediate)
    const reached = Math.max(0, Math.min(this.at.length, Math.round(progress)))
    this.drawnGoal = reached === 0 ? 0 : reached >= this.at.length ? this.length : (this.at[reached - 1] ?? 0)
    if (immediate || !on) this.drawn = this.drawnGoal
    this.stations.forEach((s, i) => s.grow.set(on && i < reached ? 1 : 0, immediate))
  }

  update(dt: number): boolean {
    let moving = this.alpha.step(dt)
    if (this.drawn !== this.drawnGoal) {
      moving = true
      const speed = Math.max(Math.abs(this.drawnGoal - this.drawn), 4) / JOURNEY_LEG_S
      const step = speed * dt
      this.drawn = Math.abs(this.drawnGoal - this.drawn) <= step ? this.drawnGoal : this.drawn + Math.sign(this.drawnGoal - this.drawn) * step
    }
    const m = this.line.material
    setU(m, 'uAlpha', this.alpha.value)
    setU(m, 'uDrawn', this.drawn)
    this.line.visible = this.alpha.value > 0.001
    this.stations.forEach((s, i) => {
      // A station's marker lands when the line reaches it, not before.
      const lineThere = this.drawn >= (this.at[i] ?? 0) - 0.05
      if (s.grow.goal > 0 && !lineThere) {
        moving = true
      } else if (s.grow.step(dt)) {
        moving = true
      }
      const k = s.grow.value
      setU(s.mesh.material, 'uGrow', 0.6 + 0.4 * k)
      setU(s.mesh.material, 'uAlpha', k * this.alpha.value)
      s.mesh.visible = k * this.alpha.value > 0.001
    })
    return moving
  }

  dispose(): void {
    this.line.removeFromParent()
    this.line.geometry.dispose()
    this.line.material.dispose()
    for (const s of this.stations) {
      s.mesh.removeFromParent()
      s.mesh.geometry.dispose()
      s.mesh.material.dispose()
    }
  }
}

// --- dispatch --------------------------------------------------------------------------------------------------------

const STRIP_HALF_M = 0.44
const END_GAP_M = 0.42
const WALKER_RING_M = 0.52

const DISPATCH_FRAGMENT = /* glsl */ `
  uniform float uAlpha;
  uniform float uLength;
  uniform float uFrom;
  uniform vec3 uColor;
  uniform vec3 uCasing;
  varying vec2 vLine;
  const float STRIP_HALF_M = ${STRIP_HALF_M.toFixed(3)};
  const float LINE_HALF_M = 0.075;
  const float CASING_M = 0.04;
  const float HEAD_LENGTH_M = 0.95;
  const float HEAD_HALF_M = 0.4;
  const float END_GAP_M = ${END_GAP_M.toFixed(2)};
  void main() {
    float across = abs(vLine.y) * STRIP_HALF_M;
    float aa = max(fwidth(vLine.x), fwidth(vLine.y) * STRIP_HALF_M);
    float along = vLine.x - uLength;
    float back = (-END_GAP_M - along) / HEAD_LENGTH_M;
    float slope = HEAD_LENGTH_M / length(vec2(HEAD_LENGTH_M, HEAD_HALF_M));
    float headD = max((across - HEAD_HALF_M * back) * slope, (back - 1.0) * HEAD_LENGTH_M);
    float lineD = max(across - LINE_HALF_M, along + END_GAP_M + HEAD_LENGTH_M * 0.5);
    float d = min(lineD, headD);
    float inner = 1.0 - smoothstep(-aa, aa, d);
    float outer = 1.0 - smoothstep(-aa, aa, d - CASING_M);
    // Ahead of the walker the line is full strength, clear of the ring round them. Behind them the way already
    // walked stays as a quiet trail, so a still of the end state still shows where the task sent them.
    float ahead = smoothstep(uFrom + ${(WALKER_RING_M + 0.06).toFixed(2)}, uFrom + ${(WALKER_RING_M + 0.26).toFixed(2)}, vLine.x);
    float behind = 1.0 - smoothstep(uFrom - ${(WALKER_RING_M + 0.26).toFixed(2)}, uFrom - ${(WALKER_RING_M + 0.06).toFixed(2)}, vLine.x);
    float ends = max(ahead, behind * 0.55);
    gl_FragColor = vec4(mix(uCasing, uColor, inner), max(inner, outer * 0.92) * ends * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

const BAY_FRAGMENT = /* glsl */ `
  uniform vec2 uSize;
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;
  const float CORNER_M = 0.22;
  const float STROKE_M = 0.13;
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    vec2 q = abs(p) - uSize * 0.5 + CORNER_M;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - CORNER_M;
    float aa = fwidth(d);
    float inside = 1.0 - smoothstep(-aa, 0.0, d);
    float stroke = smoothstep(-STROKE_M - aa, -STROKE_M, d) * inside;
    gl_FragColor = vec4(uColor, max(stroke, inside * 0.22) * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

const RING_FRAGMENT = /* glsl */ `
  uniform float uAlpha;
  uniform vec3 uColor;
  uniform vec3 uCasing;
  varying vec2 vUv;
  void main() {
    // Unit square of 1.4 m: a ring of radius ${WALKER_RING_M} m round the walker's feet.
    float r = length(vUv - 0.5) * 1.4;
    float aa = fwidth(r);
    float d = abs(r - ${WALKER_RING_M.toFixed(2)}) - 0.045;
    float inner = 1.0 - smoothstep(-aa, aa, d);
    float outer = 1.0 - smoothstep(-aa, aa, d - 0.035);
    gl_FragColor = vec4(mix(uCasing, uColor, inner), max(inner, outer * 0.9) * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

/** Outline round counter 3 and the place its cashier stands, east of it (the product's BAY). */
const BAY = { west: COUNTER_3.width / 2 + 0.16, east: COUNTER_3.width / 2 + 0.86, halfDepth: COUNTER_3.depth / 2 + 0.16 }

export class Dispatch {
  private readonly line: Mesh<BufferGeometry, ShaderMaterial>
  private readonly bay: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly ring: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly alpha = new Fade()
  private readonly points: Pt[]
  private readonly distances: number[]

  constructor(parent: Object3D, route: readonly Pt[]) {
    const rounded = roundCorners(route, 0.7, 4)
    this.points = rounded.points
    const ribbon = createRibbon(rounded.points, STRIP_HALF_M, LAYER.route)
    this.distances = ribbon.distances
    const material = new ShaderMaterial({
      vertexShader: RIBBON_VERTEX,
      fragmentShader: DISPATCH_FRAGMENT,
      uniforms: { uAlpha: { value: 0 }, uLength: { value: ribbon.length }, uFrom: { value: 0 }, uColor: { value: C.system }, uCasing: { value: C.card } },
      transparent: true,
      depthWrite: false,
    })
    this.line = new Mesh(ribbon.geometry, material)
    this.line.renderOrder = 5
    this.line.frustumCulled = false
    this.line.visible = false
    parent.add(this.line)

    const w = BAY.west + BAY.east
    const d = BAY.halfDepth * 2
    this.bay = flatMark(BAY_FRAGMENT, 1, { uSize: { value: new Vector2(w, d) }, uColor: { value: C.system }, uAlpha: { value: 0 } })
    this.bay.position.set(COUNTER_3.x + (BAY.east - BAY.west) / 2, LAYER.route, COUNTER_3.z)
    this.bay.scale.set(w, 1, d)
    parent.add(this.bay)

    this.ring = flatMark(RING_FRAGMENT, 1.4, { uAlpha: { value: 0 }, uColor: { value: C.system }, uCasing: { value: C.card } })
    this.ring.position.y = LAYER.mark
    parent.add(this.ring)
  }

  apply(on: boolean, immediate: boolean): void {
    this.alpha.set(on ? 1 : 0, immediate)
  }

  /** walker: where the dispatched staff member stands now (null when the model has no staff figure). */
  update(dt: number, walker: Pt | null): boolean {
    const moving = this.alpha.step(dt)
    const a = this.alpha.value
    // The line runs from the walker on: find how far along the route the walker has come.
    let from = 0
    if (walker) {
      let best = Infinity
      for (let i = 0; i < this.points.length - 1; i++) {
        const p = this.points[i] as Pt
        const q = this.points[i + 1] as Pt
        const dx = q[0] - p[0]
        const dz = q[1] - p[1]
        const len2 = dx * dx + dz * dz || 1
        const t = Math.max(0, Math.min(1, ((walker[0] - p[0]) * dx + (walker[1] - p[1]) * dz) / len2))
        const ex = p[0] + dx * t - walker[0]
        const ez = p[1] + dz * t - walker[1]
        const dist = ex * ex + ez * ez
        if (dist < best) {
          best = dist
          from = (this.distances[i] ?? 0) + Math.sqrt(len2) * t
        }
      }
      // A walker who is not on the route (still at rest elsewhere) does not shorten the line.
      if (best > 1.2 * 1.2) from = 0
      this.ring.position.x = walker[0]
      this.ring.position.z = walker[1]
    }
    setU(this.line.material, 'uAlpha', a)
    setU(this.line.material, 'uFrom', from)
    setU(this.bay.material, 'uAlpha', a)
    setU(this.ring.material, 'uAlpha', walker ? a : 0)
    this.line.visible = a > 0.001
    this.bay.visible = a > 0.001
    this.ring.visible = a > 0.001 && walker !== null
    return moving
  }

  dispose(): void {
    for (const m of [this.line, this.bay, this.ring]) {
      m.removeFromParent()
      m.geometry.dispose()
      m.material.dispose()
    }
  }
}

// --- chevrons from the sale sign to zone B --------------------------------------------------------------------------

const CHEVRON_HALF_M = 0.46
const CHEVRON_PERIOD_M = 1.2
const CHEVRON_SPEED = 0.9
const CHEVRON_RAMP_M = 0.55
const PATH_DRAW_S = 0.9

const CHEVRON_FRAGMENT = /* glsl */ `
  uniform float uShift;
  uniform float uReveal;
  uniform float uLength;
  uniform vec3 uColor;
  uniform vec3 uCasing;
  varying vec2 vLine;
  const float PERIOD_M = ${CHEVRON_PERIOD_M.toFixed(3)};
  const float HALF_WIDTH_M = ${CHEVRON_HALF_M.toFixed(3)};
  const float RAMP_M = ${CHEVRON_RAMP_M.toFixed(3)};
  const float ARM_M = 0.36;
  const float STROKE_M = 0.085;
  const float CASING_M = 0.035;
  void main() {
    float cell = (fract((vLine.x - uShift) / PERIOD_M) - 0.5) * PERIOD_M;
    float centre = vLine.x - cell;
    float end = min(uLength, uReveal * (uLength + RAMP_M));
    float size = smoothstep(0.0, RAMP_M, centre) * (1.0 - smoothstep(end - RAMP_M, end, centre));
    if (size < 0.25) discard;
    float across = abs(vLine.y) * HALF_WIDTH_M;
    float d = max(abs(cell + across - 0.18 * size) * 0.7071, across - (ARM_M - STROKE_M) * size);
    float stroke = STROKE_M * size;
    float aa = max(fwidth(vLine.x), fwidth(vLine.y) * HALF_WIDTH_M);
    float chevron = 1.0 - smoothstep(stroke - aa, stroke + aa, d);
    float casing = 1.0 - smoothstep(stroke + CASING_M - aa, stroke + CASING_M + aa, d);
    gl_FragColor = vec4(mix(uCasing, uColor, chevron), max(chevron, casing * 0.9));
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

export class Chevrons {
  private readonly mesh: Mesh<BufferGeometry, ShaderMaterial>
  private reveal = 0
  private goal = 0

  constructor(parent: Object3D) {
    const rounded = roundCorners(GUIDE_PATH, 0.9, 8)
    const ribbon = createRibbon(rounded.points, CHEVRON_HALF_M, LAYER.chevron)
    const material = new ShaderMaterial({
      vertexShader: RIBBON_VERTEX,
      fragmentShader: CHEVRON_FRAGMENT,
      uniforms: { uShift: { value: 0 }, uReveal: { value: 0 }, uLength: { value: ribbon.length }, uColor: { value: C.system }, uCasing: { value: C.card } },
      transparent: true,
      depthWrite: false,
    })
    this.mesh = new Mesh(ribbon.geometry, material)
    this.mesh.renderOrder = 3
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    parent.add(this.mesh)
  }

  apply(on: boolean, immediate: boolean): void {
    this.goal = on ? 1 : 0
    if (immediate) this.reveal = this.goal
  }

  /** time: the ambient clock, or null in still mode (the chevrons stand still at a fixed phase). */
  update(dt: number, time: number | null): boolean {
    const moving = this.reveal !== this.goal
    if (moving) {
      const step = dt / PATH_DRAW_S
      this.reveal = Math.abs(this.goal - this.reveal) <= step ? this.goal : this.reveal + Math.sign(this.goal - this.reveal) * step
    }
    setU(this.mesh.material, 'uReveal', this.reveal)
    setU(this.mesh.material, 'uShift', time === null ? CHEVRON_PERIOD_M * 0.35 : (time * CHEVRON_SPEED) % CHEVRON_PERIOD_M)
    this.mesh.visible = this.reveal > 0.01
    return moving
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
