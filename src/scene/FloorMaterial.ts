/**
 * The store floor as one material: polished concrete tiles with fine joints,
 * the flush zone inlays, the lighter walkway band and its direction chevrons.
 * Everything is drawn analytically from plan coordinates, so it stays crisp
 * from the overview down to a close shot and nothing can z-fight.
 */
import { MeshStandardMaterial, type Color } from 'three'
import { WALKWAY, ZONES, ZONE_ORDER, type Rect } from '../sim/layout'
import { color } from '../theme/tokens'
import { E_UP, addContactShade, paint } from './lighting'

const f = (v: number): string => (Number.isInteger(v) ? `${v}.0` : `${v}`)
/** Centre and half size, the form the distance function wants. */
const rectVec = (r: Rect): string => `vec4(${f((r.x0 + r.x1) / 2)}, ${f((r.z0 + r.z1) / 2)}, ${f((r.x1 - r.x0) / 2)}, ${f((r.z1 - r.z0) / 2)})`

const zoneRects = ZONE_ORDER.map((id) => rectVec(ZONES[id].rect))
const walkwayMidZ = (WALKWAY.z0 + WALKWAY.z1) / 2

const HEAD = /* glsl */ `
varying vec2 vPlan;
uniform vec3 uLetter;
uniform vec3 uLine;
const float TILE = 1.2;
const float JOINT = 0.02;

float planHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float planNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(planHash(i), planHash(i + vec2(1.0, 0.0)), u.x), mix(planHash(i + vec2(0.0, 1.0)), planHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float planRect(vec2 p, vec4 r) {
  vec2 d = abs(p - r.xy) - r.zw;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
// A joint keeps its energy when it gets thinner than a pixel, so the far floor does not shimmer or go grey.
float planJoint(float c) {
  float d = fwidth(c);
  float dist = abs(fract(c / TILE - 0.5) - 0.5) * TILE;
  float w = max(JOINT, d);
  return (1.0 - smoothstep(w * 0.5 - d * 0.5, w * 0.5 + d * 0.5, dist)) * min(1.0, JOINT / w);
}
`

const BODY = /* glsl */ `
{
  vec2 pp = vPlan;
  float px = max(fwidth(pp.x), fwidth(pp.y));
  float tileTone = planHash(floor(pp / TILE)) - 0.5;
  float mottle = planNoise(pp * 0.42) * 0.6 + planNoise(pp * 2.6) * 0.4 - 0.5;
  vec3 base = diffuseColor.rgb * (1.0 + tileTone * 0.02 + mottle * 0.034);

  float zone = 0.0;
  float hair = 0.0;
  float sd;
  ${zoneRects.map((r) => `sd = planRect(pp, ${r}); zone = max(zone, 1.0 - smoothstep(-px, px, sd)); hair = max(hair, 1.0 - smoothstep(0.02 - px, 0.02 + px, abs(sd + 0.02)));`).join('\n  ')}
  base *= mix(1.0, 0.9, zone);

  float walk = 1.0 - smoothstep(-px, px, planRect(pp, ${rectVec(WALKWAY)}));
  base *= mix(1.0, 1.045, walk);

  float joint = max(planJoint(pp.x), planJoint(pp.y));
  base *= 1.0 - joint * 0.2;

  // Faint print of each zone border: what stays on the floor when the ink hairline lifts.
  base = mix(base, uLine, hair * 0.85);

  // Direction chevrons along the middle of the walkway, entrance to exit.
  float cx = mod(pp.x + 13.2, 2.4) - 1.2;
  float cz = pp.y - ${f(walkwayMidZ)};
  float arm = abs(cx - (0.15 - abs(cz) * 0.85)) * 0.762;
  float chevron = (1.0 - smoothstep(0.03 - px, 0.03 + px, arm)) * (1.0 - smoothstep(0.2 - px, 0.2 + px, abs(cz)));
  chevron *= step(abs(pp.x), 13.3);
  base = mix(base, uLetter, chevron * 0.9);

  diffuseColor.rgb = base;
}
`

export function createFloorMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: paint(color.floor, E_UP), roughness: 0.58, metalness: 0 })
  const letter: Color = paint(color.floorLetter, E_UP)
  const line: Color = paint(color.line, E_UP)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLetter = { value: letter }
    shader.uniforms.uLine = { value: line }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPlan;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${BODY}`)
    addContactShade(shader)
  }
  // One program for every floor instance.
  material.customProgramCacheKey = () => 'omniflow-floor'
  return material
}

export const floorMaterial = createFloorMaterial()
