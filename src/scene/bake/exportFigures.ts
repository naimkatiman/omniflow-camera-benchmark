/**
 * Development-only: the figure crowd as plain meshes for the Cycles target
 * renders. The page poses and dresses its figures in a vertex shader
 * (src/scene/figures/figureShader.ts), which a glTF file cannot carry, so the
 * same pose and the same outfit tones are worked out here on the CPU for the
 * frame that is on screen, and each crowd batch leaves as one mesh in world
 * space with its tones as vertex colours.
 *
 * The joint positions, the clock and the tone table are read from the live
 * material (its own shader patch is asked to fill a blank shader), and the
 * gait constants are read out of that shader's text, so this file follows the
 * figure shader's numbers. The order of the turns below mirrors figPose and
 * figTone there: if their structure changes, change this with them.
 */
import {
  BufferAttribute, BufferGeometry, Matrix3, Matrix4, Vector3, type Color, type InstancedMesh, type Material, type Vector4,
} from 'three'
import { EMPHASIS_STRENGTH, EMPHASIS_TRIM_SHARE, TONE } from '../figures/palette'

const TAU = Math.PI * 2

interface FigureUniforms {
  uLegs: { value: Vector4 }
  uArms: { value: Vector4 }
  uHand: { value: Vector4 }
  uGaitK: { value: Vector4 }
  uFigTime: { value: number }
  uFigMotion: { value: number }
  uFigTones: { value: readonly Color[] }
  uFigEmphasis: { value: Color }
  uFigGhost: { value: number }
}

interface Patch { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }

/** The constants of the walk, with the values they had when this was written as the fallback. */
const GAIT_DEFAULTS = {
  THIGH_LIFT: 0.45, FOOT_FOLLOW: 0.7, ARM_LAG: 0.3, ELBOW_REST: 0.15, ELBOW_SWING: 0.35, BAG_ARM: 0.3, BAG_HANG: 0.85,
  TWIST: 0.07, LEAN: 0.05, SWAY: 0.012, IDLE_SWAY: 0.011, IDLE_TWIST: 0.03,
}
type Gait = typeof GAIT_DEFAULTS

export function isFigureMesh(mesh: { geometry: BufferGeometry; isInstancedMesh?: boolean }): boolean {
  return mesh.isInstancedMesh === true && mesh.geometry.getAttribute('_fig') !== undefined
}

/** Asks the figure material's own patch for its uniforms and shader text. */
function readPatch(material: Material): { uniforms: FigureUniforms; gait: Gait } {
  const patch: Patch = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '' }
  const compile = material.onBeforeCompile as unknown as (shader: Patch) => void
  compile.call(material, patch)
  const uniforms = patch.uniforms as unknown as FigureUniforms
  for (const name of ['uLegs', 'uArms', 'uHand', 'uGaitK', 'uFigTime', 'uFigMotion', 'uFigTones', 'uFigEmphasis', 'uFigGhost'] as const) {
    if (!uniforms[name]) throw new Error(`export: the figure material has no ${name}`)
  }
  const gait = { ...GAIT_DEFAULTS }
  for (const name of Object.keys(gait) as (keyof Gait)[]) {
    const found = new RegExp(`const float ${name} = ([0-9.]+);`).exec(patch.vertexShader)
    if (found) gait[name] = Number(found[1])
  }
  return { uniforms, gait }
}

/** Fore and aft position of one foot through the cycle (-1 to 1) and its lift (0 to 1): figGait in the shader. */
function footPath(cycle: number): [number, number] {
  const u = cycle - Math.floor(cycle)
  if (u < 0.5) return [1 - 4 * u, 0]
  const t = 2 * u - 1
  return [((-8 * t + 12) * t - 2) * t - 1, Math.sin(Math.PI * t)]
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

function smoothstep(a: number, b: number, v: number): number {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Turn about a sideways axis through (height, fore and aft): figTurn in the shader. p and n are [x, y, z]. */
function turn(p: number[], n: number[], pivotY: number, pivotZ: number, angle: number): void {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const dy = p[1] - pivotY
  const dz = p[2] - pivotZ
  p[1] = pivotY + dy * c + dz * s
  p[2] = pivotZ - dy * s + dz * c
  const ny = n[1]
  n[1] = ny * c + n[2] * s
  n[2] = -ny * s + n[2] * c
}

/**
 * One crowd batch as a single mesh geometry in world space: every instance
 * posed as the page draws it this frame, with its outfit as vertex colours.
 */
export function poseFigures(mesh: InstancedMesh): BufferGeometry {
  const source = mesh.geometry
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
  const { uniforms, gait: k } = readPatch(material)
  const position = source.getAttribute('position')
  const normal = source.getAttribute('normal')
  const fig = source.getAttribute('_fig')
  const aGait = source.getAttribute('aGait')
  const aLook = source.getAttribute('aLook')
  const aState = source.getAttribute('aState')
  if (!position || !normal || !fig || !aGait || !aLook || !aState) throw new Error('export: a figure mesh lacks an attribute')

  const legs = uniforms.uLegs.value
  const arms = uniforms.uArms.value
  const hand = uniforms.uHand.value
  const gaitK = uniforms.uGaitK.value
  const time = uniforms.uFigTime.value
  const motion = uniforms.uFigMotion.value
  const tones = uniforms.uFigTones.value
  const emphasis = uniforms.uFigEmphasis.value
  const ghost = uniforms.uFigGhost.value
  const ghostTone = tones[TONE.ghost]
  const hipY = legs.x
  const leg = legs.w

  const perFigure = position.count
  const count = mesh.count
  const outPosition = new Float32Array(count * perFigure * 3)
  const outNormal = new Float32Array(count * perFigure * 3)
  const outColor = new Float32Array(count * perFigure * 3)
  const world = new Matrix4()
  const normalMatrix = new Matrix3()
  const point = new Vector3()
  const direction = new Vector3()
  const p = [0, 0, 0]
  const n = [0, 0, 0]

  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, world)
    world.premultiply(mesh.matrixWorld)
    normalMatrix.getNormalMatrix(world)
    const u = aGait.getX(i)
    const walk = aGait.getY(i) * motion
    const still = (1 - aGait.getY(i)) * motion
    const lean = aGait.getZ(i)
    const seed = aGait.getW(i)
    const bag = aState.getX(i)
    const pushed = clamp(aState.getY(i), 0, 1)
    const halfStep = gaitK.x * walk

    for (let v = 0; v < perFigure; v++) {
      const limb = fig.getX(v)
      const upper = fig.getY(v)
      const lower = fig.getZ(v)
      const region = fig.getW(v)
      const isBag = region > 4.5 && region < 5.5
      p[0] = position.getX(v); p[1] = position.getY(v); p[2] = position.getZ(v)
      n[0] = normal.getX(v); n[1] = normal.getY(v); n[2] = normal.getZ(v)
      if (isBag) {
        // The bag folds away into the hand until the figure has paid.
        p[0] = hand.w + (p[0] - hand.w) * bag
        p[1] = hand.x + (p[1] - hand.x) * bag
        p[2] = hand.y + (p[2] - hand.y) * bag
      }
      const restY = p[1]

      if (limb > 0.5 && limb < 2.5) {
        const [reach, lift] = footPath(u + (limb > 1.5 ? 0.5 : 0))
        const gamma = gaitK.y * walk * lift
        const beta = Math.asin(clamp((halfStep * reach) / leg, -0.95, 0.95)) + k.THIGH_LIFT * gamma
        if (region > 3.5 && region < 4.5) turn(p, n, legs.z, 0, -(beta - gamma) * (1 - k.FOOT_FOLLOW * lift))
        turn(p, n, legs.y, 0, -gamma * lower)
        turn(p, n, hipY, 0, beta * upper)
      } else {
        let twistShare = smoothstep(hipY, arms.x, restY)
        if (limb > 2.5) {
          const side = limb > 3.5 ? 1 : -1
          const swing = Math.cos(TAU * u - k.ARM_LAG)
          const carries = bag * (-side * hand.z >= 0 ? 1 : 0)
          const ease = 1 - carries * (1 - k.BAG_ARM)
          const arm = side * gaitK.z * walk * swing * ease
          const flex = walk * (k.ELBOW_REST + k.ELBOW_SWING * Math.max(0, side * swing)) * ease
          if (isBag) turn(p, n, hand.x, hand.y, -(arm + flex) * k.BAG_HANG)
          turn(p, n, arms.z, arms.w, flex * lower)
          turn(p, n, arms.x, arms.y, arm * upper)
          twistShare = 1
        }
        const a = (k.TWIST * walk * Math.cos(TAU * u) + k.IDLE_TWIST * still * Math.sin(time * 0.43 + seed * 1.7)) * twistShare
        const c = Math.cos(a)
        const s = Math.sin(a)
        const px = p[0]
        p[0] = px * c + p[2] * s
        p[2] = -px * s + p[2] * c
        const nx = n[0]
        n[0] = nx * c + n[2] * s
        n[2] = -nx * s + n[2] * c
        turn(p, n, hipY, 0, k.LEAN * lean * walk)
      }
      const sway = (k.SWAY * walk * Math.sin(TAU * u) + k.IDLE_SWAY * still * Math.sin(time * 0.6 + seed)) * gaitK.w
      p[0] += sway * clamp(restY / hipY, 0, 1)
      const planted = halfStep * (1 - 2 * ((2 * u) % 1))
      p[1] -= leg - Math.sqrt(leg * leg - planted * planted)

      const o = (i * perFigure + v) * 3
      point.set(p[0], p[1], p[2]).applyMatrix4(world)
      outPosition[o] = point.x; outPosition[o + 1] = point.y; outPosition[o + 2] = point.z
      direction.set(n[0], n[1], n[2]).applyMatrix3(normalMatrix).normalize()
      outNormal[o] = direction.x; outNormal[o + 1] = direction.y; outNormal[o + 2] = direction.z

      let index: number = TONE.accent
      if (region < 0.5) index = Math.round(aLook.getW(i))
      else if (region < 1.5) index = Math.round(aLook.getZ(i))
      else if (region < 2.5) index = Math.round(aLook.getX(i))
      else if (region < 3.5) index = Math.round(aLook.getY(i))
      else if (region < 4.5) index = TONE.shoes
      else if (region < 5.5) index = TONE.bag
      const tone = tones[index] ?? tones[TONE.accent]
      const cloth = region > 1.5 && region < 3.5 ? 1 : region > 0.5 && region < 4.5 ? EMPHASIS_TRIM_SHARE : 0
      const shift = pushed * cloth * EMPHASIS_STRENGTH
      let r = tone.r + (emphasis.r - tone.r) * shift
      let g = tone.g + (emphasis.g - tone.g) * shift
      let b = tone.b + (emphasis.b - tone.b) * shift
      r += (ghostTone.r - r) * ghost
      g += (ghostTone.g - g) * ghost
      b += (ghostTone.b - b) * ghost
      outColor[o] = r; outColor[o + 1] = g; outColor[o + 2] = b
    }
  }

  const out = new BufferGeometry()
  out.setAttribute('position', new BufferAttribute(outPosition, 3))
  out.setAttribute('normal', new BufferAttribute(outNormal, 3))
  out.setAttribute('color', new BufferAttribute(outColor, 3))
  if (source.index) {
    const each = source.index.count
    const index = new Uint32Array(count * each)
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < each; j++) index[i * each + j] = source.index.getX(j) + i * perFigure
    }
    out.setIndex(new BufferAttribute(index, 1))
  }
  return out
}
