/**
 * The contact shadow: a soft dark patch under each figure that ties it to the
 * floor. The key light's shadow map covers the whole store, so at figure size
 * it is only a few texels wide and falls a step away from the feet; without
 * this patch the figures look as if they hover.
 *
 * One quad per figure in a single instanced draw. It is depth tested, so
 * shoes and fixtures cover it, and it writes no depth, so it never hides the
 * floor marks drawn around it. It is not a disc: a broad faint pool under the
 * body plus a tight dark print under each shoe, and the prints follow the
 * stride and fade while a foot is in the air.
 */
import {
  DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, type Color,
} from 'three'
import { color } from '../../theme/tokens'
import { blend, unlit } from '../lighting'

/** Side of the quad in metres for a 1.7 m figure. The pool fades to nothing well inside it. */
const QUAD_M = 1.5
/** Height above the floor the figures stand on: enough to win the depth test, too little to see. */
const LIFT_M = 0.004

/** Ink with a little of the system hue, the same tint the ambient occlusion pass uses, so the two blend. */
const SHADOW_TINT: Color = unlit(blend(color.ink, color.system, 0.12))

const vertex = /* glsl */ `
  attribute vec4 aBase;
  attribute vec4 aStep;
  varying vec2 vLocal;
  varying vec4 vStep;
  void main() {
    float s = sin(aBase.z);
    float c = cos(aBase.z);
    vec2 local = position.xz * ${QUAD_M.toFixed(2)};
    vec2 scaled = local * aBase.w;
    // Same turn as rotation.y = heading on the figure above.
    vec2 world = vec2(scaled.x * c + scaled.y * s, -scaled.x * s + scaled.y * c) + aBase.xy;
    vLocal = local;
    vStep = aStep;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world.x, ${LIFT_M.toFixed(4)}, world.y, 1.0);
  }
`

const fragment = /* glsl */ `
  uniform vec3 uTint;
  varying vec2 vLocal;
  varying vec4 vStep;

  // The same foot path as the figure shader (figGait in figureShader.ts).
  vec2 gait(float u) {
    u = fract(u);
    if (u < 0.5) return vec2(1.0 - 4.0 * u, 0.0);
    float t = 2.0 * u - 1.0;
    return vec2(((-8.0 * t + 12.0) * t - 2.0) * t - 1.0, sin(3.14159265359 * t));
  }
  float pool(vec2 p, vec2 centre, vec2 radius) {
    vec2 d = (p - centre) / radius;
    return exp(-dot(d, d) * 1.5);
  }
  void main() {
    float halfStep = vStep.z * vStep.y;
    vec2 left = gait(vStep.x);
    vec2 right = gait(vStep.x + 0.5);
    float body = pool(vLocal, vec2(0.0, 0.02), vec2(0.34, 0.27));
    float printL = pool(vLocal, vec2(0.082, 0.032 + halfStep * left.x), vec2(0.070, 0.150)) * (1.0 - 0.9 * left.y);
    float printR = pool(vLocal, vec2(-0.082, 0.032 + halfStep * right.x), vec2(0.070, 0.150)) * (1.0 - 0.9 * right.y);
    float alpha = (0.30 * body + 0.46 * max(printL, printR) + 0.12 * min(printL, printR)) * vStep.w;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uTint, min(alpha, 0.72));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export class ContactShadows {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>
  private readonly base: InstancedBufferAttribute
  private readonly step: InstancedBufferAttribute
  private readonly capacity: number
  private count = 0

  constructor(capacity: number, renderOrder: number) {
    this.capacity = capacity
    const quad = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const geometry = new InstancedBufferGeometry()
    geometry.setIndex(quad.getIndex())
    geometry.setAttribute('position', quad.getAttribute('position'))
    this.base = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
    this.step = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
    this.base.setUsage(DynamicDrawUsage)
    this.step.setUsage(DynamicDrawUsage)
    geometry.setAttribute('aBase', this.base)
    geometry.setAttribute('aStep', this.step)
    geometry.instanceCount = 0
    const material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uTint: { value: SHADOW_TINT } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    this.mesh = new Mesh(geometry, material)
    // Instances move every frame; bounds computed once would cull them wrongly.
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = renderOrder
  }

  begin(): void {
    this.count = 0
  }

  /**
   * size: figure height over 1.7 m. cycle and walk as given to the figure.
   * halfStepM: the variant's half step. strength: 0 to 1, for fading in and out.
   */
  add(x: number, z: number, heading: number, size: number, cycle: number, walk: number, halfStepM: number, strength: number): void {
    if (this.count >= this.capacity) return
    const o = this.count++ * 4
    const base = this.base.array
    const step = this.step.array
    base[o] = x
    base[o + 1] = z
    base[o + 2] = heading
    base[o + 3] = size
    step[o] = cycle
    step[o + 1] = walk
    step[o + 2] = halfStepM
    step[o + 3] = strength
  }

  end(): void {
    const used = this.count * 4
    for (const attribute of [this.base, this.step]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, used)
      attribute.needsUpdate = true
    }
    this.mesh.geometry.instanceCount = this.count
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
