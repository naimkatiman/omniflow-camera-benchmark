/**
 * The post chain, written out by hand for an integrated GPU.
 *
 *   scene          one multisampled half-float target with a depth texture
 *   occlusion      half resolution, from depth alone, then a two-pass blur
 *   final          occlusion, miniature blur, tone curve and display transfer, straight to the canvas
 *
 * Three full-screen passes at half resolution and one at full resolution. The
 * library chain this replaces spent most of the frame resolving multisampled
 * half-float buffers it had only copied into (see cook/briefs/progress-perf.md).
 */
import {
  BufferAttribute, BufferGeometry, Color, DepthTexture, GLSL3, HalfFloatType, LinearFilter, Mesh, NearestFilter,
  OrthographicCamera, RawShaderMaterial, RGBAFormat, UnsignedByteType, UnsignedIntType, Vector2, WebGLRenderTarget,
  type Camera, type PerspectiveCamera, type Scene, type WebGLRenderer,
} from 'three'
import { AO_FRAGMENT, BLUR_FRAGMENT, FINAL_FRAGMENT, QUAD_VERTEX } from './postShaders'

export interface PostSettings {
  /** Multisample count of the scene target. */
  samples: number
  /** Occlusion reach in metres. */
  aoRadius: number
  aoIntensity: number
  /** What fully occluded light is multiplied by. */
  aoTint: Color
  /** The sharp band of the miniature blur: its centre and half height, as fractions of the frame height. */
  focus: number
  band: number
}

function quadMaterial(fragmentShader: string, uniforms: RawShaderMaterial['uniforms']): RawShaderMaterial {
  return new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: QUAD_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false,
  })
}

function occlusionTarget(): WebGLRenderTarget {
  const target = new WebGLRenderTarget(1, 1, { type: UnsignedByteType, format: RGBAFormat, depthBuffer: false, stencilBuffer: false })
  // Linear so the out-of-focus regions can read it smoothly. The exact reads use texelFetch, which ignores filtering.
  target.texture.minFilter = LinearFilter
  target.texture.magFilter = LinearFilter
  target.texture.generateMipmaps = false
  return target
}

const drawSize = new Vector2()

export class PostChain {
  private readonly scene: WebGLRenderTarget
  private readonly ao = occlusionTarget()
  private readonly aoBlur = occlusionTarget()
  private readonly aoMaterial: RawShaderMaterial
  private readonly blurMaterial: RawShaderMaterial
  private readonly finalMaterial: RawShaderMaterial
  private readonly quad: Mesh<BufferGeometry, RawShaderMaterial>
  private readonly quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly fullSize = new Vector2(1, 1)
  private readonly nearFar = new Vector2(0.5, 400)
  private readonly invProj = new Vector2(1, 1)
  private readonly radius: number
  private width = 0
  private height = 0

  constructor(settings: PostSettings) {
    const depth = new DepthTexture(1, 1, UnsignedIntType)
    depth.minFilter = NearestFilter
    depth.magFilter = NearestFilter
    this.scene = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType, format: RGBAFormat, samples: settings.samples, depthTexture: depth, stencilBuffer: false,
    })
    this.scene.texture.minFilter = LinearFilter
    this.scene.texture.magFilter = LinearFilter
    this.scene.texture.generateMipmaps = false
    this.radius = settings.aoRadius

    const shared = { tDepth: { value: depth }, uNearFar: { value: this.nearFar }, uInvProj: { value: this.invProj }, uFullSize: { value: this.fullSize } }
    this.aoMaterial = quadMaterial(AO_FRAGMENT, {
      ...shared, uRadius: { value: settings.aoRadius }, uProjScale: { value: 1 }, uIntensity: { value: settings.aoIntensity },
    })
    this.blurMaterial = quadMaterial(BLUR_FRAGMENT, { tAo: { value: null }, uNearFar: { value: this.nearFar }, uAxis: { value: new Vector2(1, 0) } })
    this.finalMaterial = quadMaterial(FINAL_FRAGMENT, {
      ...shared,
      tColor: { value: this.scene.texture },
      tAo: { value: this.ao.texture },
      uTint: { value: settings.aoTint },
      uAoOn: { value: 1 },
      uTilt: { value: 0 },
      uFocus: { value: settings.focus },
      uBand: { value: settings.band },
    })

    // One triangle that covers the screen: no diagonal seam, no overdraw along it.
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.quad = new Mesh(geometry, this.finalMaterial)
    this.quad.frustumCulled = false
  }

  private resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return
    this.width = width
    this.height = height
    this.scene.setSize(width, height)
    const halfW = Math.max(1, Math.ceil(width / 2))
    const halfH = Math.max(1, Math.ceil(height / 2))
    this.ao.setSize(halfW, halfH)
    this.aoBlur.setSize(halfW, halfH)
    this.fullSize.set(width, height)
  }

  private pass(gl: WebGLRenderer, material: RawShaderMaterial, target: WebGLRenderTarget | null): void {
    this.quad.material = material
    gl.setRenderTarget(target)
    gl.render(this.quad, this.quadCamera)
  }

  /** Draws one frame to the canvas. tilt is the miniature blur strength, 0 to 1. */
  render(gl: WebGLRenderer, scene: Scene, camera: Camera, tilt: number, occlusion: boolean): void {
    gl.getDrawingBufferSize(drawSize)
    this.resize(drawSize.x, drawSize.y)

    gl.setRenderTarget(this.scene)
    gl.render(scene, camera)

    const lens = camera as PerspectiveCamera
    const p = lens.projectionMatrix.elements
    this.nearFar.set(lens.near, lens.far)
    this.invProj.set(1 / p[0], 1 / p[5])

    if (occlusion) {
      this.aoMaterial.uniforms.uProjScale.value = p[5] * this.height * 0.5
      this.aoMaterial.uniforms.uRadius.value = this.radius
      this.pass(gl, this.aoMaterial, this.ao)
      const axis = this.blurMaterial.uniforms.uAxis.value as Vector2
      this.blurMaterial.uniforms.tAo.value = this.ao.texture
      axis.set(1, 0)
      this.pass(gl, this.blurMaterial, this.aoBlur)
      this.blurMaterial.uniforms.tAo.value = this.aoBlur.texture
      axis.set(0, 1)
      this.pass(gl, this.blurMaterial, this.ao)
    }
    this.finalMaterial.uniforms.uAoOn.value = occlusion ? 1 : 0
    this.finalMaterial.uniforms.uTilt.value = tilt
    this.pass(gl, this.finalMaterial, null)
  }

  dispose(): void {
    this.scene.depthTexture?.dispose()
    this.scene.dispose()
    this.ao.dispose()
    this.aoBlur.dispose()
    this.aoMaterial.dispose()
    this.blurMaterial.dispose()
    this.finalMaterial.dispose()
    this.quad.geometry.dispose()
  }
}
