/**
 * Zone frames on the floor, as the twin draws them: a very light wash and one crisp border in the state colour
 * (scene/live/ZoneFloors.tsx), the grey diagonal hatch of a place the store cannot see, and the hatched footprint
 * of an obstruction in the state colour (scene/live/Walkway.tsx). The shader is theirs joined into one, because
 * both live inside React components; the colours, layers and easing rate are imported.
 */
import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector4, type Object3D } from 'three'
import { C, GLSL_OUTPUT, LAYER, STATE_COLOR } from '../scene/live/shared'
import type { Rect, WorldState } from './base'

/** A healthy zone stays nearly colourless: colour is kept for where a human is needed. */
const WASH_ALPHA: Record<WorldState, number> = { clear: 0.02, building: 0.065, spilling: 0.08, blocked: 0.1, uncertain: 0 }
/** Clear needs nobody, so it gets no colour. */
const BORDER_ALPHA: Record<WorldState, number> = { clear: 0, building: 1, spilling: 1, blocked: 1, uncertain: 0 }
const EASE = 7
const SETTLED = 0.004

const vertexShader = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const fragmentShader = /* glsl */ `
  uniform vec4 uRect;
  uniform vec3 uColor;
  uniform vec3 uGrey;
  uniform float uUncertain;
  uniform float uWash;
  uniform float uBorder;
  uniform float uHatch;
  uniform float uFrame;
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

    // Uncertain: the twin's quiet grey hatch, melting into a flat tone where a stripe would be only a few pixels wide.
    float h = (vPos.x + vPos.y) / HATCH_PERIOD_M;
    float hAa = fwidth(h);
    float soft = max(hAa, 0.07);
    float stripe = 1.0 - smoothstep(HATCH_STRIPE * 0.5 - soft * 0.5, HATCH_STRIPE * 0.5 + soft * 0.5, abs(fract(h) - 0.5));
    float hatch = mix(HATCH_STRIPE, stripe, 1.0 - smoothstep(0.1, 0.28, hAa));

    // Obstruction: the twin's footprint hatch, in model metres so the stripes stay put while the frame grows.
    float f = (vPos.x - vPos.y) / 0.3;
    float fAa = fwidth(f);
    float bars = 1.0 - smoothstep(0.2, 0.2 + fAa, abs(fract(f) - 0.5));
    bars = mix(bars, 0.4, smoothstep(0.35, 0.7, fAa));
    float footprint = max(bars * 0.82, 0.2) * uHatch;

    float seenAlpha = max(max(uWash, edge * max(uBorder, uFrame)), footprint);
    float blindAlpha = max(0.05 + hatch * 0.17, edge * 0.95);
    vec3 col = mix(uColor, uGrey, uUncertain);
    float alpha = mix(seenAlpha, blindAlpha, uUncertain) * inside;

    gl_FragColor = vec4(col, alpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

export interface ZoneOptions {
  rect: Rect
  state?: WorldState
  /** The hatched footprint of an obstruction, in the state colour. Default false. */
  hatch?: boolean
  /** Draw the border even when the state is clear (in the clear green). Default false: a clear zone shows nothing. */
  frame?: boolean
  /** Which floor layer: 'zone' for a zone frame, 'obstruction' for a footprint that lies on top of one. Default by `hatch`. */
  layer?: 'zone' | 'obstruction'
}

export interface Zone {
  readonly object: Object3D
  readonly state: WorldState
  /** Eases to the new look. Pass `now: true` to cut. */
  set(next: { state?: WorldState; hatch?: boolean; frame?: boolean; rect?: Rect; now?: boolean }): void
  remove(): void
}

interface ZoneInternal extends Zone {
  /** Returns true while it is still easing. */
  update(dt: number): boolean
  dispose(): void
}

function colourOf(state: WorldState): Color {
  return state === 'uncertain' ? C.uncertain : STATE_COLOR[state]
}

export class ZoneLayer {
  private readonly zones = new Set<ZoneInternal>()
  private readonly geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

  constructor(private readonly parent: Object3D, private readonly wake: () => void) {}

  create(options: ZoneOptions): Zone {
    let rect = options.rect
    let state: WorldState = options.state ?? 'clear'
    let hatch = options.hatch ?? false
    let frame = options.frame ?? false
    const uniforms = {
      uRect: { value: new Vector4() },
      uColor: { value: new Color().copy(colourOf(state)) },
      uGrey: { value: C.uncertain },
      uUncertain: { value: 0 },
      uWash: { value: 0 },
      uBorder: { value: 0 },
      uHatch: { value: 0 },
      uFrame: { value: 0 },
    }
    const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false })
    const mesh = new Mesh(this.geometry, material)
    const top = (options.layer ?? (hatch ? 'obstruction' : 'zone')) === 'obstruction'
    mesh.renderOrder = top ? 3 : 1
    mesh.name = 'zone'
    const place = (): void => {
      mesh.position.set((rect.x0 + rect.x1) / 2, top ? LAYER.obstruction : LAYER.wash, (rect.z0 + rect.z1) / 2)
      mesh.scale.set(rect.x1 - rect.x0, 1, rect.z1 - rect.z0)
      uniforms.uRect.value.set(rect.x0, rect.z0, rect.x1, rect.z1)
    }
    place()
    let primed = false
    const goals = (): [number, number, number, number, number] => [
      state === 'uncertain' ? 1 : 0, WASH_ALPHA[state], BORDER_ALPHA[state], hatch && state !== 'uncertain' ? 1 : 0, frame ? 1 : 0,
    ]
    const keys = ['uUncertain', 'uWash', 'uBorder', 'uHatch', 'uFrame'] as const
    const zone: ZoneInternal = {
      object: mesh,
      get state() { return state },
      set: (next) => {
        if (next.state !== undefined) state = next.state
        if (next.hatch !== undefined) hatch = next.hatch
        if (next.frame !== undefined) frame = next.frame
        if (next.rect !== undefined) { rect = next.rect; place() }
        if (next.now) primed = false
        this.wake()
      },
      update: (dt) => {
        const k = primed ? 1 - Math.exp(-EASE * dt) : 1
        primed = true
        const goal = goals()
        let moving = false
        // Going grey keeps the colour it had; coming back takes the new one at once under the grey.
        if (state !== 'uncertain') uniforms.uColor.value.lerp(colourOf(state), k)
        keys.forEach((key, i) => {
          const u = uniforms[key]
          u.value += (goal[i] - u.value) * k
          if (Math.abs(goal[i] - u.value) > SETTLED) moving = true
          else u.value = goal[i]
        })
        mesh.visible = uniforms.uWash.value + uniforms.uBorder.value + uniforms.uHatch.value + uniforms.uUncertain.value + uniforms.uFrame.value > 0.001
        return moving
      },
      remove: () => {
        this.zones.delete(zone)
        this.parent.remove(mesh)
        material.dispose()
        this.wake()
      },
      dispose: () => material.dispose(),
    }
    this.zones.add(zone)
    this.parent.add(mesh)
    this.wake()
    return zone
  }

  update(dt: number): boolean {
    let moving = false
    for (const zone of this.zones) if (zone.update(dt)) moving = true
    return moving
  }

  dispose(): void {
    for (const zone of this.zones) {
      this.parent.remove(zone.object)
      zone.dispose()
    }
    this.zones.clear()
    this.geometry.dispose()
  }
}
