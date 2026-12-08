/**
 * Chevrons that flow along a path on the floor: the one mark for "people go
 * this way" (the sign's path from zone A to zone B, in at the entrance, out
 * at the exit). A chevron is always drawn solid. At the ends of a path it
 * grows from a point and shrinks back to one, and a path arrives by drawing
 * itself from its start, so no frame ever shows one half faded.
 */
import { Mesh, ShaderMaterial, type BufferGeometry } from 'three'
import type { Pt } from '../../sim/layout'
import { createRibbonGeometry, roundCorners, writeRibbon } from './ribbon'
import { C, GLSL_OUTPUT, LAYER } from './shared'

export const CHEVRON_HALF_WIDTH_M = 0.46
/** Distance from one chevron to the next. */
const PERIOD_M = 1.2
/** Fast enough to read as flow at real-time speed: a new chevron passes any point every 1.3 s. */
const SPEED_MPS = 0.9
/** Stretch at each end of a path over which a chevron grows or shrinks. */
const RAMP_M = 0.55

const vertex = /* glsl */ `
  attribute vec2 aLine;
  varying vec2 vLine;
  void main() {
    vLine = aLine;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragment = /* glsl */ `
  uniform float uShift;
  uniform float uReveal;
  uniform float uLength;
  uniform vec3 uColor;
  uniform vec3 uCasing;
  varying vec2 vLine;
  const float PERIOD_M = ${PERIOD_M.toFixed(3)};
  const float HALF_WIDTH_M = ${CHEVRON_HALF_WIDTH_M.toFixed(3)};
  const float RAMP_M = ${RAMP_M.toFixed(3)};
  const float ARM_M = 0.36;
  const float STROKE_M = 0.085;
  const float CASING_M = 0.035;
  void main() {
    float cell = (fract((vLine.x - uShift) / PERIOD_M) - 0.5) * PERIOD_M;
    // Where this chevron is along the path decides its size: full in the middle, a point at either end and
    // beyond the head of a path that is still drawing itself.
    float centre = vLine.x - cell;
    float end = min(uLength, uReveal * (uLength + RAMP_M));
    float size = smoothstep(0.0, RAMP_M, centre) * (1.0 - smoothstep(end - RAMP_M, end, centre));
    // A chevron too small to read as one is not drawn: it appears at a quarter of its size and grows from there.
    if (size < 0.25) discard;
    float across = abs(vLine.y) * HALF_WIDTH_M;
    // Two bold arms meeting at a point that leads the way, with a white edge so they hold on any floor colour.
    float d = max(abs(cell + across - 0.18 * size) * 0.7071, across - (ARM_M - STROKE_M) * size);
    float stroke = STROKE_M * size;
    float aa = max(fwidth(vLine.x), fwidth(vLine.y) * HALF_WIDTH_M);
    float chevron = 1.0 - smoothstep(stroke - aa, stroke + aa, d);
    float casing = 1.0 - smoothstep(stroke + CASING_M - aa, stroke + CASING_M + aa, d);
    gl_FragColor = vec4(mix(uCasing, uColor, chevron), max(chevron, casing * 0.9));
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

export interface ChevronPath {
  mesh: Mesh<BufferGeometry, ShaderMaterial>
  /** reveal runs from 0 (nothing) to 1 (the whole path); timeS is the ambient clock. */
  update: (reveal: number, timeS: number) => void
  dispose: () => void
}

/** A chevron path through the given floor points, flowing from the first to the last. */
export function createChevronPath(points: readonly Pt[], cornerRadiusM = 0.9): ChevronPath {
  const path = points.length > 2 ? roundCorners(points as Pt[], cornerRadiusM, 8) : points
  const pts = new Float32Array(path.length * 2)
  path.forEach(([x, z], i) => { pts[i * 2] = x; pts[i * 2 + 1] = z })
  const geometry = createRibbonGeometry(path.length)
  const length = writeRibbon(geometry, pts, path.length, CHEVRON_HALF_WIDTH_M, LAYER.chevron)
  const material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { uShift: { value: 0 }, uReveal: { value: 0 }, uLength: { value: length }, uColor: { value: C.system }, uCasing: { value: C.card } },
    transparent: true,
    depthWrite: false,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  mesh.visible = false
  return {
    mesh,
    update: (reveal, timeS) => {
      mesh.visible = reveal > 0.01
      if (!mesh.visible) return
      material.uniforms.uReveal.value = reveal
      material.uniforms.uShift.value = (timeS * SPEED_MPS) % PERIOD_M
    },
    dispose: () => {
      geometry.dispose()
      material.dispose()
    },
  }
}
