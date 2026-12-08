/**
 * Development-only: the figure crowd as plain meshes for the Cycles target
 * renders. The page poses and dresses its figures in a vertex shader
 * (src/scene/figures/figureShader.ts), which a glTF file cannot carry.
 *
 * So the page's own shader is run here once more and its result read back:
 * the figure material's patch is asked for its pose and tone code and its
 * uniforms, that code is compiled unchanged into a small program on a second
 * WebGL context, every instance is drawn through it with nothing rasterised,
 * and the posed positions, normals and outfit tones come back through
 * transform feedback. There is no second copy of the pose to keep in step:
 * whatever the figure shader does on screen is what leaves in the file. Each
 * crowd batch leaves as one mesh in world space with its tones as vertex
 * colours.
 *
 * What this relies on in the figure shader: the patch puts its code after
 * `#include <common>`, and that code defines `figPose(inout vec3, inout vec3)`,
 * `figTone()` and the varying `vFigTone`. If one of those names changes the
 * program below does not compile and the export stops with the compiler's
 * message.
 */
import {
  BufferAttribute, BufferGeometry, Matrix3, Matrix4, Vector3, type InstancedMesh, type InterleavedBufferAttribute, type Material,
} from 'three'

export function isFigureMesh(mesh: { geometry: BufferGeometry; isInstancedMesh?: boolean }): boolean {
  return mesh.isInstancedMesh === true && mesh.geometry.getAttribute('_fig') !== undefined
}

interface Patch { uniforms: Record<string, { value: unknown } | undefined>; vertexShader: string; fragmentShader: string }

const HOOK = '#include <common>'

/** Asks the figure material's own patch for its uniforms and the code it adds to the vertex shader. */
function readPatch(material: Material): { uniforms: Patch['uniforms']; code: string } {
  const patch: Patch = { uniforms: {}, vertexShader: HOOK, fragmentShader: '' }
  const compile = material.onBeforeCompile as unknown as (shader: Patch) => void
  compile.call(material, patch)
  if (!patch.vertexShader.includes('figPose') || !patch.vertexShader.includes('figTone')) {
    throw new Error('export: the figure material adds no figPose and figTone to its vertex shader')
  }
  return { uniforms: patch.uniforms, code: patch.vertexShader.replace(HOOK, '') }
}

/** Posed position, posed normal and outfit tone: three floats each, in this order, per vertex. */
const RESULTS = ['figOutPosition', 'figOutNormal', 'vFigTone'] as const
const FLOATS_PER_VERTEX = 9

/** three writes its shaders with the old keywords and renames them like this. */
const VERTEX_HEAD = `#version 300 es
precision highp float;
precision highp int;
#define attribute in
#define varying out
in vec3 position;
in vec3 normal;
`

const VERTEX_MAIN = `
out vec3 figOutPosition;
out vec3 figOutNormal;
void main() {
  vec3 p = position;
  vec3 n = normal;
  figPose(p, n);
  figTone();
  figOutPosition = p;
  figOutNormal = n;
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
}
`

const FRAGMENT = `#version 300 es
precision mediump float;
out vec4 nothing;
void main() { nothing = vec4(0.0); }
`

let context: WebGL2RenderingContext | null = null
const programs = new Map<string, WebGLProgram>()

function gpu(): WebGL2RenderingContext {
  if (context && !context.isContextLost()) return context
  programs.clear()
  context = document.createElement('canvas').getContext('webgl2')
  if (!context) throw new Error('export: no second WebGL context to pose the figures on')
  return context
}

function shader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const made = gl.createShader(type)
  if (!made) throw new Error('export: could not create a shader')
  gl.shaderSource(made, source)
  gl.compileShader(made)
  if (!gl.getShaderParameter(made, gl.COMPILE_STATUS)) {
    throw new Error(`export: the figure pose does not compile on its own: ${gl.getShaderInfoLog(made) ?? 'no message'}`)
  }
  return made
}

function programFor(gl: WebGL2RenderingContext, code: string): WebGLProgram {
  const known = programs.get(code)
  if (known) return known
  const program = gl.createProgram()
  if (!program) throw new Error('export: could not create a program')
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, `${VERTEX_HEAD}${code}${VERTEX_MAIN}`))
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, FRAGMENT))
  gl.transformFeedbackVaryings(program, [...RESULTS], gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`export: the figure pose does not link: ${gl.getProgramInfoLog(program) ?? 'no message'}`)
  }
  programs.set(code, program)
  return program
}

interface Listable { toArray(): number[] }

/** A uniform value as plain numbers: a number, a vector, a colour, or an array of those. */
function numbers(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (typeof value === 'boolean') return [value ? 1 : 0]
  if (Array.isArray(value)) return value.flatMap(numbers)
  if (value && typeof (value as Listable).toArray === 'function') return (value as Listable).toArray()
  throw new Error('export: a figure uniform has a value this exporter cannot pass on')
}

function setUniforms(gl: WebGL2RenderingContext, program: WebGLProgram, uniforms: Patch['uniforms']): void {
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i)
    if (!info) continue
    const name = info.name.replace(/\[0\]$/, '')
    const held = uniforms[name]
    if (!held) throw new Error(`export: the figure material has no ${name}`)
    const location = gl.getUniformLocation(program, info.name)
    const values = numbers(held.value)
    if (info.type === gl.FLOAT) gl.uniform1fv(location, values)
    else if (info.type === gl.FLOAT_VEC2) gl.uniform2fv(location, values)
    else if (info.type === gl.FLOAT_VEC3) gl.uniform3fv(location, values)
    else if (info.type === gl.FLOAT_VEC4) gl.uniform4fv(location, values)
    else if (info.type === gl.INT || info.type === gl.BOOL) gl.uniform1iv(location, values)
    else throw new Error(`export: the figure uniform ${name} has a type this exporter cannot pass on`)
  }
}

type Attribute = BufferAttribute | InterleavedBufferAttribute

function floats(attribute: Attribute, count: number): Float32Array {
  const size = attribute.itemSize
  const out = new Float32Array(count * size)
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < size; c++) out[i * size + c] = attribute.getComponent(i, c)
  }
  return out
}

/** Every instance of one crowd batch through the page's pose and tone code: nine floats per vertex, instance after instance. */
function runPose(mesh: InstancedMesh, material: Material): Float32Array {
  const source = mesh.geometry
  const perFigure = source.getAttribute('position').count
  const { uniforms, code } = readPatch(material)
  const gl = gpu()
  const program = programFor(gl, code)
  gl.useProgram(program)
  setUniforms(gl, program, uniforms)

  const vertexArray = gl.createVertexArray()
  gl.bindVertexArray(vertexArray)
  const buffers: WebGLBuffer[] = []
  const attributes = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES) as number
  for (let i = 0; i < attributes; i++) {
    const info = gl.getActiveAttrib(program, i)
    if (!info) continue
    const attribute = source.getAttribute(info.name) as Attribute | undefined
    if (!attribute) throw new Error(`export: a figure mesh lacks the attribute ${info.name}`)
    const perInstance = (attribute as { isInstancedBufferAttribute?: boolean }).isInstancedBufferAttribute === true
    const location = gl.getAttribLocation(program, info.name)
    const buffer = gl.createBuffer()
    if (!buffer) throw new Error('export: could not create a buffer')
    buffers.push(buffer)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, floats(attribute, perInstance ? mesh.count : perFigure), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, attribute.itemSize, gl.FLOAT, false, 0, 0)
    gl.vertexAttribDivisor(location, perInstance ? 1 : 0)
  }

  const out = new Float32Array(mesh.count * perFigure * FLOATS_PER_VERTEX)
  const result = gl.createBuffer()
  const feedback = gl.createTransformFeedback()
  gl.bindBuffer(gl.ARRAY_BUFFER, result)
  gl.bufferData(gl.ARRAY_BUFFER, out.byteLength, gl.STREAM_READ)
  gl.bindBuffer(gl.ARRAY_BUFFER, null)
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback)
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, result)
  gl.enable(gl.RASTERIZER_DISCARD)
  gl.beginTransformFeedback(gl.POINTS)
  gl.drawArraysInstanced(gl.POINTS, 0, perFigure, mesh.count)
  gl.endTransformFeedback()
  gl.disable(gl.RASTERIZER_DISCARD)
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
  gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
  gl.bindBuffer(gl.ARRAY_BUFFER, result)
  gl.getBufferSubData(gl.ARRAY_BUFFER, 0, out)
  gl.bindBuffer(gl.ARRAY_BUFFER, null)
  const failed = gl.getError()

  gl.bindVertexArray(null)
  gl.deleteVertexArray(vertexArray)
  gl.deleteTransformFeedback(feedback)
  gl.deleteBuffer(result)
  for (const buffer of buffers) gl.deleteBuffer(buffer)
  if (failed !== gl.NO_ERROR) throw new Error(`export: posing the figures failed on the graphics card (error ${failed})`)
  return out
}

/**
 * One crowd batch as a single mesh geometry in world space: every instance
 * posed as the page draws it this frame, with its outfit as vertex colours.
 */
export function poseFigures(mesh: InstancedMesh): BufferGeometry {
  const source = mesh.geometry
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
  const perFigure = source.getAttribute('position').count
  const count = mesh.count
  const posed = runPose(mesh, material)

  const outPosition = new Float32Array(count * perFigure * 3)
  const outNormal = new Float32Array(count * perFigure * 3)
  const outColor = new Float32Array(count * perFigure * 3)
  const world = new Matrix4()
  const normalMatrix = new Matrix3()
  const point = new Vector3()
  const direction = new Vector3()

  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, world)
    world.premultiply(mesh.matrixWorld)
    normalMatrix.getNormalMatrix(world)
    for (let v = 0; v < perFigure; v++) {
      const o = (i * perFigure + v) * 3
      const from = (i * perFigure + v) * FLOATS_PER_VERTEX
      point.set(posed[from], posed[from + 1], posed[from + 2]).applyMatrix4(world)
      outPosition[o] = point.x; outPosition[o + 1] = point.y; outPosition[o + 2] = point.z
      direction.set(posed[from + 3], posed[from + 4], posed[from + 5]).applyMatrix3(normalMatrix).normalize()
      outNormal[o] = direction.x; outNormal[o + 1] = direction.y; outNormal[o + 2] = direction.z
      outColor[o] = posed[from + 6]; outColor[o + 1] = posed[from + 7]; outColor[o + 2] = posed[from + 8]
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
