/**
 * The post chain, written out by hand for an integrated GPU.
 *
 *   scene     one multisampled half-float target
 *   final     miniature blur, tone curve and display transfer, straight to the canvas
 *
 * One full-screen pass. The library chain this replaces spent most of the
 * frame resolving multisampled half-float buffers it had only copied into
 * (see cook/briefs/progress-perf.md).
 *
 * There is no screen-space occlusion: the static model carries baked sky
 * occlusion and every figure draws its own contact shadow, and with both in
 * place a third darkening only added halos at wall bases.
 */
import {
  BufferAttribute, BufferGeometry, GLSL3, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, RawShaderMaterial,
  RGBAFormat, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer,
} from 'three'
import { FINAL_FRAGMENT, QUAD_VERTEX } from './postShaders'

export interface PostSettings {
  /** Multisample count of the scene target. */
  samples: number
  /** The sharp band of the miniature blur: its centre and half height, as fractions of the frame height. */
  focus: number
  band: number
}

const drawSize = new Vector2()

export class PostChain {
  private readonly scene: WebGLRenderTarget
  private readonly material: RawShaderMaterial
  private readonly quad: Mesh<BufferGeometry, RawShaderMaterial>
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly fullSize = new Vector2(1, 1)
  private width = 0
  private height = 0

  constructor(settings: PostSettings) {
    this.scene = new WebGLRenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, samples: settings.samples, stencilBuffer: false })
    this.scene.texture.minFilter = LinearFilter
    this.scene.texture.magFilter = LinearFilter
    this.scene.texture.generateMipmaps = false

    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: QUAD_VERTEX,
      fragmentShader: FINAL_FRAGMENT,
      uniforms: {
        tColor: { value: this.scene.texture },
        uFullSize: { value: this.fullSize },
        uTilt: { value: 0 },
        uFocus: { value: settings.focus },
        uBand: { value: settings.band },
      },
      depthTest: false,
      depthWrite: false,
    })

    // One triangle that covers the screen: no diagonal seam, no overdraw along it.
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.quad = new Mesh(geometry, this.material)
    this.quad.frustumCulled = false
  }

  /** Draws one frame to the canvas. tilt is the miniature blur strength, 0 to 1. */
  render(gl: WebGLRenderer, scene: Scene, camera: Camera, tilt: number): void {
    gl.getDrawingBufferSize(drawSize)
    if (drawSize.x !== this.width || drawSize.y !== this.height) {
      this.width = drawSize.x
      this.height = drawSize.y
      this.scene.setSize(this.width, this.height)
      this.fullSize.set(this.width, this.height)
    }

    gl.setRenderTarget(this.scene)
    gl.render(scene, camera)

    this.material.uniforms.uTilt.value = tilt
    gl.setRenderTarget(null)
    gl.render(this.quad, this.quadCamera)
  }

  /**
   * Builds the shader programs of everything in the scene, hidden layers
   * included, in the variant this chain draws them with. Without it the first
   * incident stalls the frame while its floor marks and routes compile.
   */
  precompile(gl: WebGLRenderer, scene: Scene, camera: Camera): void {
    gl.setRenderTarget(this.scene)
    // Linking carries on in the background; nothing waits on the promise.
    void gl.compileAsync(scene, camera)
    gl.setRenderTarget(null)
  }

  dispose(): void {
    this.scene.dispose()
    this.material.dispose()
    this.quad.geometry.dispose()
  }
}
