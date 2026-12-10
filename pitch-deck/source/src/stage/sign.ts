// The customer sign in zone A lit with OmniFlow's message (the product's SaleSign.tsx and drawSaleActive in
// screens.ts). The model already carries the sign's body and its quiet "Sale" card; this adds the active face on both
// sides and fades it in over the quiet one.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Object3D } from 'three'
import { Fade } from './fade'
import { SALE_SIGN } from './layout'
import { TOKEN } from './tokens'

export const FONT_FAMILY = '"Plus Jakarta Sans", system-ui, sans-serif'
const W = 512
const H = 680

function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, head: number, width: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0)
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.moveTo(x1 - head * Math.cos(a - 0.72), y1 - head * Math.sin(a - 0.72))
  ctx.lineTo(x1, y1)
  ctx.lineTo(x1 - head * Math.cos(a + 0.72), y1 - head * Math.sin(a + 0.72))
  ctx.stroke()
}

function draw(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = TOKEN.card
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = TOKEN.ink
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `700 68px ${FONT_FAMILY}`
  ctx.fillText('More styles.', 44, 118)
  ctx.fillText('Same sale.', 44, 200)
  ctx.strokeStyle = TOKEN.system
  arrow(ctx, W * 0.22, H * 0.67, W * 0.74, H * 0.37, 120, 44)
  ctx.fillStyle = TOKEN.system
  ctx.beginPath()
  ctx.roundRect(36, H - 176, W - 72, 132, 66)
  ctx.fill()
  ctx.fillStyle = TOKEN.card
  ctx.textAlign = 'center'
  ctx.font = `700 84px ${FONT_FAMILY}`
  ctx.fillText('Zone B', W / 2, H - 82)
}

export class SignFace {
  private readonly faces: Mesh<PlaneGeometry, MeshBasicMaterial>[] = []
  private readonly material: MeshBasicMaterial
  private readonly texture: CanvasTexture
  private readonly geometry: PlaneGeometry
  private readonly on = new Fade(0, 5)

  constructor(parent: Object3D) {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2d canvas is not available')
    draw(ctx)
    this.texture = new CanvasTexture(canvas)
    this.texture.colorSpace = SRGBColorSpace
    this.texture.minFilter = LinearMipmapLinearFilter
    this.texture.magFilter = LinearFilter
    this.texture.anisotropy = 8
    this.material = new MeshBasicMaterial({ map: this.texture, transparent: true, opacity: 0, depthWrite: false })
    this.geometry = new PlaneGeometry(SALE_SIGN.width, SALE_SIGN.height)
    const cy = SALE_SIGN.bottomY + SALE_SIGN.height / 2
    for (const side of [1, -1]) {
      const face = new Mesh(this.geometry, this.material)
      // Just proud of the model's own quiet card on each face of the panel.
      const lift = SALE_SIGN.depth / 2 + 0.006
      face.position.set(SALE_SIGN.at[0] + Math.sin(SALE_SIGN.turn) * side * lift, cy, SALE_SIGN.at[1] + Math.cos(SALE_SIGN.turn) * side * lift)
      face.rotation.y = SALE_SIGN.turn + (side < 0 ? Math.PI : 0)
      face.renderOrder = 4
      face.visible = false
      parent.add(face)
      this.faces.push(face)
    }
  }

  apply(lit: boolean, immediate: boolean): void {
    this.on.set(lit ? 1 : 0, immediate)
  }

  update(dt: number): boolean {
    const moving = this.on.step(dt)
    this.material.opacity = this.on.value
    for (const f of this.faces) f.visible = this.on.value > 0.001
    return moving
  }

  dispose(): void {
    for (const f of this.faces) f.removeFromParent()
    this.geometry.dispose()
    this.material.dispose()
    this.texture.dispose()
  }
}
