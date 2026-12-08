/**
 * The rig-free walk and the outfit colours, as patches to three's standard
 * and depth materials.
 *
 * There are no skeletons: up to 300 figures are drawn as a handful of
 * instanced meshes, so each vertex carries which limb it belongs to (the _fig
 * attribute baked by blender/figures/make_figures.py) and the vertex shader
 * turns it about that limb's joint. The same pose function is compiled into
 * the depth material, so the shadow on the floor walks with the figure.
 *
 * The gait maths mirrors blender/figures/figure_pose.py line for line. Change
 * both together: the Cycles review renders are posed by the Python copy.
 */
import { Color, MeshDepthMaterial, MeshStandardMaterial, Vector4, type IUniform } from 'three'
import type { FigureVariant } from './manifest'
import { EMPHASIS_STRENGTH, EMPHASIS_TONE, EMPHASIS_TRIM_SHARE, FIGURE_TONES, TONE, TONE_COUNT } from './palette'

/** Seconds, for the slow weight shift of standing figures. Shared by every crowd; set through setFigureClock. */
const clock: IUniform<number> = { value: 0 }
/** 1 normally, 0 under reduced motion: limbs rest and nothing sways. */
const motion: IUniform<number> = { value: 1 }
const tones: IUniform<readonly Color[]> = { value: FIGURE_TONES }
const emphasisTone: IUniform<Color> = { value: EMPHASIS_TONE }

export function setFigureClock(seconds: number): void {
  clock.value = seconds
}

export function setFigureMotion(enabled: boolean): void {
  motion.value = enabled ? 1 : 0
}

/** Hip height of the 1.7 m figure the sway distances were tuned on. */
const REFERENCE_HIP_M = 0.901

const POSE = /* glsl */ `
attribute vec4 _fig;
attribute vec4 aGait;
attribute vec4 aState;
uniform vec4 uLegs;
uniform vec4 uArms;
uniform vec4 uHand;
uniform vec4 uGaitK;
uniform float uFigTime;
uniform float uFigMotion;

const float FIG_TAU = 6.28318530718;
const float THIGH_LIFT = 0.45;
const float FOOT_FOLLOW = 0.7;
const float ARM_LAG = 0.3;
const float ELBOW_REST = 0.15;
const float ELBOW_SWING = 0.35;
const float BAG_ARM = 0.3;
const float BAG_HANG = 0.85;
const float TWIST = 0.07;
const float LEAN = 0.05;
const float SWAY = 0.012;
const float IDLE_SWAY = 0.011;
const float IDLE_TWIST = 0.03;

// Fore and aft position of one foot through the cycle (-1 to 1) and its lift (0 to 1).
// Planted for the first half, travelling back at a constant rate so it does not slide;
// then a cubic swing that leaves and lands at the planted speed.
vec2 figGait(float u) {
  u = fract(u);
  if (u < 0.5) return vec2(1.0 - 4.0 * u, 0.0);
  float t = 2.0 * u - 1.0;
  return vec2(((-8.0 * t + 12.0) * t - 2.0) * t - 1.0, sin(3.14159265359 * t));
}

// Turn about a sideways axis through pivot (height, fore and aft). Positive swings a hanging limb forward.
void figTurn(inout vec3 p, inout vec3 n, vec2 pivot, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  vec2 d = p.yz - pivot;
  p.yz = pivot + vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
  n.yz = vec2(n.y * c + n.z * s, -n.y * s + n.z * c);
}

void figPose(inout vec3 p, inout vec3 n) {
  float limb = _fig.x;
  float region = _fig.w;
  float walk = aGait.y * uFigMotion;
  float still = (1.0 - aGait.y) * uFigMotion;
  float u = aGait.x;
  float hipY = uLegs.x;
  float leg = uLegs.w;
  float halfStep = uGaitK.x * walk;
  bool isBag = region > 4.5 && region < 5.5;

  // The bag folds away into the hand until the figure has paid: to a single point, so nothing of it is left to draw.
  if (isBag) p = mix(vec3(uHand.w, uHand.xy), p, aState.x);
  float restY = p.y;

  if (limb > 0.5 && limb < 2.5) {
    vec2 foot = figGait(u + (limb > 1.5 ? 0.5 : 0.0));
    float gamma = uGaitK.y * walk * foot.y;
    float beta = asin(clamp(halfStep * foot.x / leg, -0.95, 0.95)) + THIGH_LIFT * gamma;
    // A planted shoe stays level on the floor; a lifted one hangs a little from the shin.
    if (region > 3.5 && region < 4.5) figTurn(p, n, vec2(uLegs.z, 0.0), -(beta - gamma) * (1.0 - FOOT_FOLLOW * foot.y));
    figTurn(p, n, vec2(uLegs.y, 0.0), -gamma * _fig.z);
    figTurn(p, n, vec2(hipY, 0.0), beta * _fig.y);
  } else {
    float turn = smoothstep(hipY, uArms.x, restY);
    if (limb > 2.5) {
      float side = limb > 3.5 ? 1.0 : -1.0;
      float swing = cos(FIG_TAU * u - ARM_LAG);
      // The hand that carries the bag hardly swings.
      float carries = aState.x * step(0.0, -side * uHand.z);
      float ease = 1.0 - carries * (1.0 - BAG_ARM);
      float arm = side * uGaitK.z * walk * swing * ease;
      float flex = walk * (ELBOW_REST + ELBOW_SWING * max(0.0, side * swing)) * ease;
      if (isBag) figTurn(p, n, uHand.xy, -(arm + flex) * BAG_HANG);
      figTurn(p, n, uArms.zw, flex * _fig.z);
      figTurn(p, n, uArms.xy, arm * _fig.y);
      turn = 1.0;
    }
    // Shoulders turn against the hips; standing figures turn very slowly instead.
    float a = (TWIST * walk * cos(FIG_TAU * u) + IDLE_TWIST * still * sin(uFigTime * 0.43 + aGait.w * 1.7)) * turn;
    float c = cos(a);
    float s = sin(a);
    p.xz = vec2(p.x * c + p.z * s, -p.x * s + p.z * c);
    n.xz = vec2(n.x * c + n.z * s, -n.x * s + n.z * c);
    figTurn(p, n, vec2(hipY, 0.0), LEAN * aGait.z * walk);
  }
  // Weight moves over the standing leg. Scaled by height, so the feet stay where they are.
  float sway = (SWAY * walk * sin(FIG_TAU * u) + IDLE_SWAY * still * sin(uFigTime * 0.6 + aGait.w)) * uGaitK.w;
  p.x += sway * clamp(restY / hipY, 0.0, 1.0);
  // The hips drop as the legs spread, exactly enough to keep the planted foot on the floor.
  float planted = halfStep * (1.0 - 2.0 * fract(2.0 * u));
  p.y -= leg - sqrt(leg * leg - planted * planted);
}
`

const TONE_VERTEX = /* glsl */ `
attribute vec4 aLook;
uniform vec3 uFigTones[${TONE_COUNT}];
uniform vec3 uFigEmphasis;
uniform float uFigGhost;
varying vec3 vFigTone;

void figTone() {
  float region = _fig.w;
  int index = ${TONE.accent};
  if (region < 0.5) index = int(aLook.w + 0.5);
  else if (region < 1.5) index = int(aLook.z + 0.5);
  else if (region < 2.5) index = int(aLook.x + 0.5);
  else if (region < 3.5) index = int(aLook.y + 0.5);
  else if (region < 4.5) index = ${TONE.shoes};
  else if (region < 5.5) index = ${TONE.bag};
  vec3 tone = uFigTones[index];
  // Emphasis moves the clothes towards the blocked tone and leaves head and bag mostly alone, so it still reads as a person.
  float cloth = (region > 1.5 && region < 3.5) ? 1.0 : (region > 0.5 && region < 4.5) ? ${EMPHASIS_TRIM_SHARE.toFixed(2)} : 0.0;
  tone = mix(tone, uFigEmphasis, clamp(aState.y, 0.0, 1.0) * cloth * ${EMPHASIS_STRENGTH.toFixed(2)});
  vFigTone = mix(tone, uFigTones[${TONE.ghost}], uFigGhost);
}
`

/**
 * A figure is a few shadow-map texels wide, so the shadow of its own arm on
 * its own shirt comes out as a ragged dark smear. The figure therefore asks
 * about a point a little way towards the key light instead of its own
 * surface: it still falls into the shade of a wall or a rack, and no longer
 * into its own. The direction is read from the key light's shadow matrix,
 * whose depth row runs along the light. worldPosition is not used for
 * anything else after this point in three's standard vertex shader.
 */
const SHADOW_SKIP_M = 0.4
const SHADOW_SKIP = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  vec3 figToLight = normalize(vec3(directionalShadowMatrix[0][0].z, directionalShadowMatrix[0][1].z, directionalShadowMatrix[0][2].z));
  // The key light is always above the table, whichever way the depth row happens to point.
  if (figToLight.y < 0.0) figToLight = -figToLight;
  worldPosition.xyz += figToLight * ${SHADOW_SKIP_M.toFixed(2)};
#endif
`

interface PoseUniforms {
  uLegs: IUniform<Vector4>
  uArms: IUniform<Vector4>
  uHand: IUniform<Vector4>
  uGaitK: IUniform<Vector4>
}

function poseUniforms(v: FigureVariant): PoseUniforms {
  const p = v.pivots
  return {
    uLegs: { value: new Vector4(p.hip[0], p.knee[0], p.ankle[0], v.gait.legLength) },
    uArms: { value: new Vector4(p.shoulder[0], p.shoulder[1], p.elbow[0], p.elbow[1]) },
    uHand: { value: new Vector4(p.hand[0], p.hand[1], v.gait.bagSide, v.gait.bagX) },
    uGaitK: { value: new Vector4(v.gait.halfStep, v.gait.kneeFlex, v.gait.armSwing, p.hip[0] / REFERENCE_HIP_M) },
  }
}

export interface FigureMaterialOptions {
  /** Pale, see-through and shadowless: a figure in an area the store cannot see right now. */
  ghost: boolean
}

/** The lit material for one variant. Every variant compiles to the same program and differs only in its joint uniforms. */
export function createFigureMaterial(variant: FigureVariant, options: FigureMaterialOptions): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    roughness: options.ghost ? 1 : 0.66,
    metalness: 0,
    transparent: options.ghost,
    opacity: options.ghost ? 0.5 : 1,
  })
  const own = poseUniforms(variant)
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, {
      uFigTime: clock,
      uFigMotion: motion,
      uFigTones: tones,
      uFigEmphasis: emphasisTone,
      uFigGhost: { value: options.ghost ? 1 : 0 },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${POSE}\n${TONE_VERTEX}`)
      .replace(
        '#include <beginnormal_vertex>',
        'vec3 figP = position;\nvec3 figN = normal;\nfigPose(figP, figN);\nfigTone();\nvec3 objectNormal = figN;',
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = figP;')
      .replace('#include <shadowmap_vertex>', `${SHADOW_SKIP}\n#include <shadowmap_vertex>`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFigTone;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vFigTone;')
  }
  material.customProgramCacheKey = () => 'omniflow-figure'
  return material
}

/** The shadow-pass twin: same pose, no colour. Without it the shadow would stand still while the figure walks. */
export function createFigureDepthMaterial(variant: FigureVariant): MeshDepthMaterial {
  const material = new MeshDepthMaterial()
  const own = poseUniforms(variant)
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, { uFigTime: clock, uFigMotion: motion })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${POSE}`)
      .replace(
        '#include <begin_vertex>',
        'vec3 figP = position;\nvec3 figN = vec3(0.0, 1.0, 0.0);\nfigPose(figP, figN);\nvec3 transformed = figP;',
      )
  }
  material.customProgramCacheKey = () => 'omniflow-figure-depth'
  return material
}
