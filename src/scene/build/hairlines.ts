/**
 * Lines that are thinner than a pixel from most cameras: the ink line inlaid in every cut wall top, and the cords the
 * ornaments hang from. Built as solid boxes and rods they broke into dashes, because a three centimetre line covers
 * half a pixel from the overview and the multisampling either catches it or does not.
 *
 * Here a line is a ribbon that is never drawn narrower than a pixel and a bit. When its true width falls below
 * that, it keeps the drawn width and gives up opacity instead, so it holds the same amount of ink at any distance:
 * a continuous line that goes fainter as the camera pulls away, which is what a path tracer's pixel filter does to it.
 * Both edges are feathered in the shader, in pixels.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial, Vector2, Vector4, type Color, type Mesh, type WebGLRenderer } from 'three'
import { festiveLook } from '../materials'

/** Half of the narrowest a line is ever drawn, in pixels. */
const MIN_HALF_PX = 0.62

const vertexShader = /* glsl */ `
  attribute vec3 aAxis;
  attribute vec3 aFace;
  attribute vec3 aHalf;
  attribute vec4 aTint;
  uniform vec2 uViewport;
  uniform float uFestive;
  varying vec4 vTint;
  varying vec3 vEdge;

  vec2 toPixels(vec4 clip) {
    return clip.xy / clip.w * uViewport * 0.5;
  }

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 axis = normalize(mat3(modelMatrix) * aAxis);
    // A flat line lies in the plane of the face it is inlaid in; a thread turns its width to the eye.
    vec3 face = dot(aFace, aFace) > 0.0 ? normalize(mat3(modelMatrix) * aFace) : normalize(cameraPosition - world.xyz);
    vec3 across = normalize(cross(axis, face));
    mat4 viewProjection = projectionMatrix * viewMatrix;
    vec4 centre = viewProjection * world;
    vec2 c = toPixels(centre);
    vec2 along = toPixels(viewProjection * vec4(world.xyz + axis * 0.25, 1.0)) - c;
    vec2 side = toPixels(viewProjection * vec4(world.xyz + across * aHalf.x, 1.0)) - c;
    float len = length(along);
    vec2 perp = len > 1e-4 ? vec2(-along.y, along.x) / len : vec2(0.0, 1.0);
    // Width as the eye sees it: across the drawn line, so a ribbon seen at a slant counts as thinner.
    float truePx = abs(dot(side, perp));
    float drawnPx = max(truePx, ${MIN_HALF_PX.toFixed(2)});
    float outerPx = drawnPx + 1.0;
    float turn = dot(side, perp) < 0.0 ? -1.0 : 1.0;
    gl_Position = centre;
    gl_Position.xy += perp * (outerPx * aHalf.y * turn) * 2.0 / uViewport * centre.w;
    vEdge = vec3(outerPx * aHalf.y, drawnPx, min(truePx / drawnPx, 1.0));
    vTint = aTint;
    vTint.rgb = mix(vec3(dot(aTint.rgb, vec3(0.2126, 0.7152, 0.0722))), aTint.rgb, mix(1.0, uFestive, aHalf.z));
  }
`

const fragmentShader = /* glsl */ `
  varying vec4 vTint;
  varying vec3 vEdge;
  void main() {
    float cover = clamp(vEdge.y + 0.5 - abs(vEdge.x), 0.0, 1.0) * vEdge.z;
    gl_FragColor = vec4(vTint.rgb, vTint.a * cover);
    if (gl_FragColor.a < 0.003) discard;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const viewport = new Vector4()
const drawnInto = new Vector2(1920, 1080)

/** One material for every hairline in both stores. Colours arrive per vertex, already as unlit display values. */
export const hairlineMaterial = new ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uViewport: { value: drawnInto },
    uFestive: festiveLook.uniform,
  },
  transparent: true,
  depthWrite: false,
  // The ribbon is laid out in screen space, so which way its triangles wind depends on the camera.
  side: DoubleSide,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -4,
})

/** Call once on a mesh that draws hairlines: the shader needs the size of whatever is being drawn into, in pixels. */
export function followViewport(mesh: Mesh): void {
  mesh.onBeforeRender = (renderer: WebGLRenderer) => {
    renderer.getCurrentViewport(viewport)
    if (drawnInto.x === viewport.z && drawnInto.y === viewport.w) return
    drawnInto.set(viewport.z, viewport.w)
    hairlineMaterial.uniformsNeedUpdate = true
  }
}

export class LineBatch {
  private position: number[] = []
  private axis: number[] = []
  private face: number[] = []
  private half: number[] = []
  private tint: number[] = []
  private index: number[] = []

  private vertex(x: number, y: number, z: number, ax: number, ay: number, az: number, face: readonly [number, number, number], half: number, side: number, c: Color, alpha: number, festive: number): void {
    this.position.push(x, y, z)
    this.axis.push(ax, ay, az)
    this.face.push(face[0], face[1], face[2])
    this.half.push(half, side, festive)
    this.tint.push(c.r, c.g, c.b, alpha)
  }

  /**
   * A straight line of `width` metres lying flat in a face with normal `face` (straight up for a level wall top).
   * Lines that meet at a corner should touch and not overlap: where two overlap the ink shows twice.
   */
  flat(ax: number, ay: number, az: number, bx: number, by: number, bz: number, width: number, c: Color, alpha = 1, face: readonly [number, number, number] = [0, 1, 0]): void {
    const dx = bx - ax
    const dy = by - ay
    const dz = bz - az
    const len = Math.hypot(dx, dy, dz)
    if (len < 1e-6) return
    const base = this.position.length / 3
    for (const [x, y, z] of [[ax, ay, az], [bx, by, bz]] as const) {
      for (const side of [-1, 1]) this.vertex(x, y, z, dx / len, dy / len, dz / len, face, width / 2, side, c, alpha, 0)
    }
    this.index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
  }

  /**
   * A cord through the given points, as one unbroken ribbon that faces the eye. `festive` cords lose their colour
   * with the other festive props while the link is down.
   */
  thread(points: readonly (readonly [number, number, number])[], width: number, c: Color, alpha = 1, festive = false): void {
    if (points.length < 2) return
    const base = this.position.length / 3
    for (let i = 0; i < points.length; i++) {
      const before = points[Math.max(i - 1, 0)]
      const after = points[Math.min(i + 1, points.length - 1)]
      const dx = after[0] - before[0]
      const dy = after[1] - before[1]
      const dz = after[2] - before[2]
      const len = Math.hypot(dx, dy, dz) || 1
      for (const side of [-1, 1]) this.vertex(points[i][0], points[i][1], points[i][2], dx / len, dy / len, dz / len, [0, 0, 0], width / 2, side, c, alpha, festive ? 1 : 0)
      if (i > 0) {
        const a = base + (i - 1) * 2
        this.index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
      }
    }
  }

  build(): BufferGeometry {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3))
    geo.setAttribute('aAxis', new BufferAttribute(new Float32Array(this.axis), 3))
    geo.setAttribute('aFace', new BufferAttribute(new Float32Array(this.face), 3))
    geo.setAttribute('aHalf', new BufferAttribute(new Float32Array(this.half), 3))
    geo.setAttribute('aTint', new BufferAttribute(new Float32Array(this.tint), 4))
    geo.setIndex(this.index)
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    return geo
  }
}
