/**
 * Round marks painted flat on the floor, drawn as instanced quads with the
 * shape resolved in the fragment shader so edges stay crisp at any zoom.
 * One material serves every kind of mark; the kind is a per-instance attribute.
 */
import {
  DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial,
  type BufferGeometry, type Color,
} from 'three'
import { GLSL_OUTPUT } from './shared'

/** Soft fill with a crisp rim: a person standing still. */
export const MARK_STANDING = 0
/** Dashed outline only: something predicted, not observed. */
export const MARK_PREDICTED = 1
/** Ring with a centre dot: where a dispatched staff member is heading. */
export const MARK_TARGET = 2
/** Still dashed ring: where someone was last seen before the store lost sight of them. */
export const MARK_LAST_SEEN = 3

const vertexShader = /* glsl */ `
  attribute vec4 aTint;
  attribute vec2 aStyle;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec2 vStyle;
  void main() {
    vUv = uv * 2.0 - 1.0;
    vTint = aTint;
    vStyle = aStyle;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec4 vTint;
  varying vec2 vStyle;
  const float TAU = 6.28318530718;

  float band(float r, float inner, float outer, float aa) {
    return smoothstep(inner - aa, inner, r) * (1.0 - smoothstep(outer - aa, outer, r));
  }

  void main() {
    float r = length(vUv);
    float aa = fwidth(r) * 1.25;
    float disc = 1.0 - smoothstep(0.98 - aa, 0.98, r);
    float mode = vStyle.x;
    float alpha;
    if (mode < 0.5) {
      float rim = smoothstep(0.8 - aa, 0.8, r);
      alpha = disc * mix(vStyle.y, 1.0, rim);
    } else if (mode < 1.5) {
      float turn = atan(vUv.y, vUv.x) / TAU + uTime * 0.02;
      float cell = abs(fract(turn * 9.0) - 0.5);
      float cellAa = fwidth(turn * 9.0);
      float dash = 1.0 - smoothstep(0.28 - cellAa, 0.28, cell);
      alpha = band(r, 0.8, 0.98, aa) * dash + disc * vStyle.y;
    } else if (mode < 2.5) {
      float centre = 1.0 - smoothstep(0.3 - aa, 0.3, r);
      alpha = max(band(r, 0.74, 0.98, aa), centre);
    } else {
      // Fewer, longer dashes than the predicted mark, and they do not travel: nothing here is moving.
      float turn = atan(vUv.y, vUv.x) / TAU;
      float cell = abs(fract(turn * 6.0) - 0.5);
      float cellAa = fwidth(turn * 6.0);
      float dash = 1.0 - smoothstep(0.3 - cellAa, 0.3, cell);
      // Seen from far away a dash is under a few pixels and the ring would sparkle: there it becomes one thin, lighter ring.
      dash = mix(dash, 0.55, smoothstep(0.12, 0.3, cellAa));
      alpha = band(r, 0.84, 0.98, aa) * dash + disc * vStyle.y;
    }
    gl_FragColor = vec4(vTint.rgb, vTint.a * alpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

export function createMarkMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
  })
}

function createMarkGeometry(capacity: number): BufferGeometry {
  const geo = new PlaneGeometry(2, 2)
  geo.rotateX(-Math.PI / 2)
  const tint = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
  const style = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2)
  tint.setUsage(DynamicDrawUsage)
  style.setUsage(DynamicDrawUsage)
  geo.setAttribute('aTint', tint)
  geo.setAttribute('aStyle', style)
  return geo
}

/** A fixed-capacity batch of floor marks. Call begin(), add() for each mark, then end(). */
export class FloorMarks {
  readonly mesh: InstancedMesh<BufferGeometry, ShaderMaterial>
  private readonly tint: InstancedBufferAttribute
  private readonly style: InstancedBufferAttribute
  private readonly capacity: number
  private readonly matrix = new Matrix4()
  private n = 0

  constructor(capacity: number, renderOrder: number) {
    this.capacity = capacity
    const geo = createMarkGeometry(capacity)
    this.mesh = new InstancedMesh(geo, createMarkMaterial(), capacity)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.count = 0
    // Instances move every frame, so the bounds computed at creation would cull them wrongly.
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = renderOrder
    this.tint = geo.getAttribute('aTint') as InstancedBufferAttribute
    this.style = geo.getAttribute('aStyle') as InstancedBufferAttribute
  }

  begin(time: number): void {
    this.n = 0
    this.mesh.material.uniforms.uTime.value = time
  }

  add(x: number, y: number, z: number, radius: number, tint: Color, alpha: number, mode: number, fill: number): void {
    if (this.n >= this.capacity) return
    const i = this.n++
    this.matrix.makeScale(radius, 1, radius).setPosition(x, y, z)
    this.matrix.toArray(this.mesh.instanceMatrix.array, i * 16)
    const t = this.tint.array as Float32Array
    t[i * 4] = tint.r; t[i * 4 + 1] = tint.g; t[i * 4 + 2] = tint.b; t[i * 4 + 3] = alpha
    const s = this.style.array as Float32Array
    s[i * 2] = mode; s[i * 2 + 1] = fill
  }

  /** Same as add() but with separate colour channels, for marks whose colour is being eased. */
  addRgb(x: number, y: number, z: number, radius: number, r: number, g: number, b: number, alpha: number, mode: number, fill: number): void {
    if (this.n >= this.capacity) return
    const i = this.n++
    this.matrix.makeScale(radius, 1, radius).setPosition(x, y, z)
    this.matrix.toArray(this.mesh.instanceMatrix.array, i * 16)
    const t = this.tint.array as Float32Array
    t[i * 4] = r; t[i * 4 + 1] = g; t[i * 4 + 2] = b; t[i * 4 + 3] = alpha
    const s = this.style.array as Float32Array
    s[i * 2] = mode; s[i * 2 + 1] = fill
  }

  end(): void {
    this.mesh.count = this.n
    // An empty batch draws nothing, so there is nothing to send to the GPU.
    if (this.n === 0) return
    this.mesh.instanceMatrix.needsUpdate = true
    this.tint.needsUpdate = true
    this.style.needsUpdate = true
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
