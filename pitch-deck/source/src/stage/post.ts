// The product's post chain (src/scene/live/post.ts and postShaders.ts): the scene draws into one multisampled
// half-float target, and one full-screen pass applies the miniature blur (tilt-shift), the Khronos PBR neutral tone
// curve and the display transfer. The deck adds the paper veil to the same pass, so a veiled slide costs nothing extra.
import {
  BufferAttribute, BufferGeometry, Color, GLSL3, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, RawShaderMaterial,
  RGBAFormat, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer,
} from 'three'
import { TOKEN } from './tokens'

const QUAD_VERTEX = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const FINAL_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform vec2 uFullSize;
uniform float uTilt;
uniform float uFocus;
uniform float uBand;
uniform float uVeil;
uniform vec3 uPaper;
in vec2 vUv;
out vec4 outColor;

const int BLUR_TAPS = 14;

vec3 neutralToneMap(vec3 colour) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(colour.r, min(colour.g, colour.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  colour -= offset;
  float peak = max(colour.r, max(colour.g, colour.b));
  if (peak < startCompression) return colour;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  colour *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(colour, vec3(newPeak), g);
}

vec3 displayTransfer(vec3 c) {
  return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
}

void main() {
  float away = abs(vUv.y - uFocus);
  float radius = smoothstep(uBand, uBand + 0.3, away) * uTilt * uFullSize.y * 0.0044;
  vec3 colour = textureLod(tColor, vUv, 0.0).rgb;
  if (radius >= 0.4) {
    for (int i = 0; i < BLUR_TAPS; i++) {
      float fi = float(i);
      float angle = fi * 2.39996323;
      vec2 uv = vUv + vec2(cos(angle), sin(angle)) * sqrt((fi + 0.5) / float(BLUR_TAPS)) * radius / uFullSize;
      colour += textureLod(tColor, uv, 0.0).rgb;
    }
    colour /= float(BLUR_TAPS + 1);
  }
  colour = displayTransfer(clamp(neutralToneMap(max(colour, 0.0)), 0.0, 1.0));
  // The veil is paper laid over the finished picture, in display values, so at 1 it is exactly the page colour.
  colour = mix(colour, uPaper, uVeil);
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  outColor = vec4(colour + (noise - 0.5) / 255.0, 1.0);
}
`

/** Where the sharp band of the miniature blur sits, as fractions of the frame height (the product's Effects.tsx). */
const FOCUS = 0.52
const BAND = 0.27

const drawSize = new Vector2()

export class PostChain {
  private readonly target: WebGLRenderTarget
  private readonly material: RawShaderMaterial
  private readonly quad: Mesh<BufferGeometry, RawShaderMaterial>
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly fullSize = new Vector2(1, 1)
  private width = 0
  private height = 0

  constructor(samples: number) {
    this.target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, samples, stencilBuffer: false })
    this.target.texture.minFilter = LinearFilter
    this.target.texture.magFilter = LinearFilter
    this.target.texture.generateMipmaps = false
    // Paper in display values (sRGB 0 to 1): the shader mixes after the display transfer.
    const paper = new Color(TOKEN.paper)
    const paperDisplay = paper.clone().convertLinearToSRGB()
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: QUAD_VERTEX,
      fragmentShader: FINAL_FRAGMENT,
      uniforms: {
        tColor: { value: this.target.texture },
        uFullSize: { value: this.fullSize },
        uTilt: { value: 0 },
        uFocus: { value: FOCUS },
        uBand: { value: BAND },
        uVeil: { value: 0 },
        uPaper: { value: paperDisplay },
      },
      depthTest: false,
      depthWrite: false,
    })
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.quad = new Mesh(geometry, this.material)
    this.quad.frustumCulled = false
  }

  render(gl: WebGLRenderer, scene: Scene, camera: Camera, tilt: number, veil: number): void {
    gl.getDrawingBufferSize(drawSize)
    if (drawSize.x !== this.width || drawSize.y !== this.height) {
      this.width = drawSize.x
      this.height = drawSize.y
      this.target.setSize(this.width, this.height)
      this.fullSize.set(this.width, this.height)
    }
    gl.setRenderTarget(this.target)
    gl.render(scene, camera)
    const u = this.material.uniforms as Record<string, { value: unknown }>
    u.uTilt!.value = tilt
    u.uVeil!.value = veil
    gl.setRenderTarget(null)
    gl.render(this.quad, this.quadCamera)
  }

  dispose(): void {
    this.target.dispose()
    this.material.dispose()
    this.quad.geometry.dispose()
  }
}
