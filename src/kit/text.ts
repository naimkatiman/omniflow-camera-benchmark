/**
 * Lettering inside the model (zone letters, counter numbers, the sale banner). The twin sets these with a text
 * mesh library that builds glyphs in a worker made from a blob, which a strict content security policy forbids.
 * Here each word is drawn once on a 2D canvas in the interface typeface and laid on a plane: same face, same
 * weights, same paint materials, and nothing the policy objects to.
 */
import { CanvasTexture, Color, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { whenTypeReady } from '../scene/live/screens'
import { font } from '../theme/tokens'

export interface LetteringOptions {
  /** Height of a capital letter's em box in metres (the twin's `fontSize`). */
  size: number
  /** Calibrated paint (see scene/lighting.ts paint()), not a raw token. */
  paint: Color
  weight?: 500 | 600 | 700 | 800
  /** Extra space between letters, in ems. */
  spacing?: number
  /** True lays the word flat on the floor reading from the shopfront; false stands it upright facing +z. */
  flat?: boolean
  /** Drawn on both faces (boards seen from behind). Default false. */
  doubleSide?: boolean
  renderOrder?: number
  receiveShadow?: boolean
}

export interface Lettering {
  mesh: Mesh<PlaneGeometry, MeshStandardMaterial>
  dispose(): void
}

/** Canvas pixels per em. Enough for a word two metres tall seen from the closest view. */
const EM_PX = 160
const PAD_PX = 12

export function createLettering(text: string, options: LetteringOptions): Lettering {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d canvas is not available')
  const weight = options.weight ?? 700
  const spacingPx = (options.spacing ?? 0) * EM_PX
  const setType = (): void => {
    ctx.font = `${weight} ${EM_PX}px ${font.family}`
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacingPx}px`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 8
  const material = new MeshStandardMaterial({
    map: texture, color: options.paint, roughness: 0.72, metalness: 0, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
  if (options.doubleSide) material.side = DoubleSide
  const mesh = new Mesh(new PlaneGeometry(1, 1), material)
  if (options.flat) mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = options.renderOrder ?? -10
  mesh.receiveShadow = options.receiveShadow ?? false

  const draw = (): void => {
    setType()
    const width = Math.ceil(ctx.measureText(text).width + PAD_PX * 2)
    const height = Math.ceil(EM_PX * 1.3)
    canvas.width = width
    canvas.height = height
    // Sizing the canvas resets its state.
    setType()
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(text, width / 2 + spacingPx / 2, height / 2 + EM_PX * 0.04)
    const metresPerPx = options.size / EM_PX
    mesh.scale.set(width * metresPerPx, height * metresPerPx, 1)
    texture.needsUpdate = true
  }
  draw()
  // Drawn again once the typeface has loaded, so the first paint is not left in a fallback face.
  const cancel = whenTypeReady(draw)

  return {
    mesh,
    dispose: () => {
      cancel()
      mesh.geometry.dispose()
      material.dispose()
      texture.dispose()
    },
  }
}
