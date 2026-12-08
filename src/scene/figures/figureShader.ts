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
 * The walk mirrors blender/figures/figure_pose.py (the Cycles review renders
 * are posed by the Python copy) and src/scene/bake/exportFigures.ts (the
 * offline target renders): change them together. What a standing figure does
 * (weight shift, head, phone, reaching at a rack) exists only here.
 *
 * Per instance: aGait = cycle, walking 0 to 1, lean, seed; aLook = tone
 * indices of top, bottom, hair and skin; aState = bag, emphasis, stride
 * length as a share of the full step, activity (above 0 browsing at a rack,
 * below 0 waiting in a queue).
 */
import { Color, MeshDepthMaterial, MeshStandardMaterial, Vector2, Vector4, type IUniform } from 'three'
import type { FigureVariant } from './manifest'
import { EMPHASIS_STRENGTH, EMPHASIS_TONE, EMPHASIS_TRIM_SHARE, FIGURE_TONES, GHOST_FLATTEN, TONE, TONE_COUNT } from './palette'

/** Seconds, for the slow weight shift of standing figures. Shared by every crowd; set through setFigureClock. */
const clock: IUniform<number> = { value: 0 }
/** 1 normally, 0 under reduced motion: limbs rest and nothing sways. */
const motion: IUniform<number> = { value: 1 }
/** Strength of the walk pose, 0 to 1. One value for everyone: it only depends on how fast the simulation is played. */
const gait: IUniform<number> = { value: 1 }
const tones: IUniform<readonly Color[]> = { value: FIGURE_TONES }
const emphasisTone: IUniform<Color> = { value: EMPHASIS_TONE }

export function setFigureClock(seconds: number): void {
  clock.value = seconds
}

export function setFigureMotion(enabled: boolean): void {
  motion.value = enabled ? 1 : 0
}

export function setFigureGait(strength: number): void {
  gait.value = Math.min(1, Math.max(0, strength))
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
uniform vec2 uNeck;
uniform float uFigTime;
uniform float uFigMotion;
uniform float uFigGait;
uniform float uFigLive;

const float FIG_TAU = 6.28318530718;
const float THIGH_LIFT = 0.45;
const float FOOT_FOLLOW = 0.7;
const float ARM_LAG = 0.3;
const float ELBOW_REST = 0.12;
const float ELBOW_SWING = 0.22;
const float BAG_ARM = 0.3;
const float BAG_HANG = 0.85;
const float TWIST = 0.07;
const float LEAN = 0.05;
const float SWAY = 0.012;
// Standing. Metres are for the 1.7 m figure, angles are radians.
const float IDLE_SWAY = 0.042;
const float IDLE_TWIST = 0.07;
const float IDLE_KNEE = 0.3;
const float HEAD_TURN = 0.6;
const float HEAD_NOD = 0.1;
const float BODY_FOLLOWS_HEAD = 0.22;
const float PHONE_SHARE = 0.4;
const float PHONE_ARM = 0.12;
const float PHONE_ELBOW = 1.7;
const float PHONE_ACROSS = 0.75;
const float PHONE_NOD = 0.38;
const float BROWSE_NOD = 0.15;
const float REACH_ARM = 1.0;
const float REACH_ELBOW = 0.35;
const float REACH_LEAN = 0.07;

// Fore and aft position of one foot through the cycle (-1 to 1) and its lift (0 to 1).
// Planted for the first half, travelling back at a constant rate so it does not slide;
// then a cubic swing that leaves and lands at the planted speed.
vec2 figGait(float u) {
  u = fract(u);
  if (u < 0.5) return vec2(1.0 - 4.0 * u, 0.0);
  float t = 2.0 * u - 1.0;
  return vec2(((-8.0 * t + 12.0) * t - 2.0) * t - 1.0, sin(3.14159265359 * t));
}

// A slow wave that rests at either end and crosses over in a third of the time: people shift, then stay.
float figHold(float x) {
  return smoothstep(-0.5, 0.5, sin(x)) * 2.0 - 1.0;
}

// Turn about a sideways axis through pivot (height, fore and aft). Positive swings a hanging limb forward.
void figTurn(inout vec3 p, inout vec3 n, vec2 pivot, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  vec2 d = p.yz - pivot;
  p.yz = pivot + vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
  n.yz = vec2(n.y * c + n.z * s, -n.y * s + n.z * c);
}

// Turn about the vertical through a point fore or aft of the centre line. Positive turns the front to the figure's left.
void figYaw(inout vec3 p, inout vec3 n, float pivotZ, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  float dz = p.z - pivotZ;
  p.xz = vec2(p.x * c + dz * s, pivotZ - p.x * s + dz * c);
  n.xz = vec2(n.x * c + n.z * s, -n.x * s + n.z * c);
}

void figPose(inout vec3 p, inout vec3 n) {
  float limb = _fig.x;
  float region = _fig.w;
  float walk = aGait.y * uFigMotion * uFigGait;
  float still = (1.0 - aGait.y) * uFigMotion;
  float stride = aState.z;
  float u = aGait.x;
  float hipY = uLegs.x;
  float leg = uLegs.w;
  float halfStep = uGaitK.x * walk * stride;
  bool isBag = region > 4.5 && region < 5.5;

  // What this person does while standing. Everything runs off their own seed, so no two neighbours keep time.
  float seed = aGait.w;
  float t = uFigTime * uFigLive;
  vec4 r = fract(sin(seed * vec4(12.9898, 78.233, 37.719, 94.673)) * 43758.5453);
  float browse = clamp(aState.w, 0.0, 1.0);
  float queue = clamp(-aState.w, 0.0, 1.0);
  // Weight on one leg, then the other. Positive is onto the left leg.
  float shift = figHold(t * (0.4 + 0.3 * r.x) + seed) * (0.55 + 0.45 * r.z);
  float look = 0.62 * figHold(t * (0.29 + 0.26 * r.y) + seed * 2.3) + 0.38 * sin(t * (0.71 + 0.3 * r.w) + seed * 5.1);
  // Some of the people waiting in a queue take out a phone for a while. Nobody does anywhere else: at a rack they reach for a garment.
  float phone = step(r.y, PHONE_SHARE) * smoothstep(-0.25, 0.15, sin(t * 0.12 + seed * 3.7)) * queue;
  float reach = browse * smoothstep(0.76, 0.94, sin(t * (0.52 + 0.3 * r.z) + seed * 4.3));
  float headYaw = still * HEAD_TURN * look * (0.55 + 0.45 * r.w) * (1.0 - 0.3 * queue) * (1.0 - 0.75 * phone) * (1.0 - 0.6 * reach);
  float headNod = still * (HEAD_NOD * (r.z + 0.5 * sin(t * 0.47 + seed * 1.3)) + BROWSE_NOD * browse + PHONE_NOD * phone);
  // The hand that is free: the one without the bag, otherwise this person's own.
  float freeSide = aState.x > 0.5 ? uHand.z : (r.x < 0.5 ? 1.0 : -1.0);

  // The bag folds away into the hand until the figure has paid: to a single point, so nothing of it is left to draw.
  if (isBag) p = mix(vec3(uHand.w, uHand.xy), p, aState.x);
  float restY = p.y;
  float idleSway = IDLE_SWAY * still * shift;
  float walkSway = SWAY * walk * stride * sin(FIG_TAU * u);

  if (limb > 0.5 && limb < 2.5) {
    float legSide = limb > 1.5 ? -1.0 : 1.0;
    vec2 foot = figGait(u + (limb > 1.5 ? 0.5 : 0.0));
    // A short step bends the knee less. Standing, the leg that carries no weight is let go at the knee.
    float gamma = uGaitK.y * walk * (0.45 + 0.55 * stride) * foot.y;
    float slack = still * IDLE_KNEE * max(0.0, -shift * legSide);
    float beta = asin(clamp(halfStep * foot.x / leg, -0.95, 0.95)) + THIGH_LIFT * (gamma + slack);
    // A planted shoe stays level on the floor; a lifted one hangs a little from the shin.
    if (region > 3.5 && region < 4.5) {
      float walking = beta - THIGH_LIFT * slack - gamma;
      figTurn(p, n, vec2(uLegs.z, 0.0), -walking * (1.0 - FOOT_FOLLOW * foot.y) + (1.0 - THIGH_LIFT) * slack);
    }
    figTurn(p, n, vec2(uLegs.y, 0.0), -(gamma + slack) * _fig.z);
    figTurn(p, n, vec2(hipY, 0.0), beta * _fig.y);
    // Weight moves over the standing leg. Scaled by height, so the feet stay where they are.
    p.x += (walkSway + idleSway) * uGaitK.w * clamp(restY / hipY, 0.0, 1.0);
  } else {
    float turn = smoothstep(hipY, uArms.x, restY);
    if (limb > 2.5) {
      float side = limb > 3.5 ? 1.0 : -1.0;
      float swing = cos(FIG_TAU * u - ARM_LAG);
      // The hand that carries the bag hardly swings, and stays down when standing.
      float carries = aState.x * step(0.0, -side * uHand.z);
      float ease = 1.0 - carries * (1.0 - BAG_ARM);
      float hang = still * (1.0 - 0.8 * carries);
      float own = side > 0.0 ? r.x : r.w;
      float busy = step(0.0, side * freeSide);
      float arm = side * uGaitK.z * walk * stride * swing * ease
        + hang * (0.1 * (own - 0.4) + 0.05 * sin(t * 0.53 + seed * (side + 2.0)) + busy * (PHONE_ARM * phone + REACH_ARM * reach));
      float flex = walk * (ELBOW_REST + ELBOW_SWING * stride * max(0.0, side * swing)) * ease
        + hang * (0.08 + 0.3 * own * (1.0 - busy * phone) + busy * (PHONE_ELBOW * phone + REACH_ELBOW * reach));
      if (isBag) figTurn(p, n, uHand.xy, -(arm + flex) * BAG_HANG);
      figTurn(p, n, uArms.zw, flex * _fig.z);
      // A phone is held in front of the chest: the forearm turns in across the body.
      float armX = -side * abs(uHand.w);
      p.x -= armX;
      figYaw(p, n, uArms.w, side * hang * busy * PHONE_ACROSS * phone * _fig.z);
      p.x += armX;
      figTurn(p, n, uArms.xy, arm * _fig.y);
      turn = 1.0;
    } else if (_fig.y > 0.0) {
      // The head nods, then turns, about the middle of the neck. Hair and a scarf follow by their own share.
      figTurn(p, n, uNeck, -headNod * _fig.y);
      figYaw(p, n, uNeck.y, headYaw * _fig.y);
    }
    // Shoulders turn against the hips; standing figures turn slowly, and a little the way they look.
    figYaw(p, n, 0.0, (TWIST * walk * stride * cos(FIG_TAU * u) + still * IDLE_TWIST * sin(t * 0.37 + seed * 1.7) + BODY_FOLLOWS_HEAD * headYaw) * turn);
    figTurn(p, n, vec2(hipY, 0.0), LEAN * aGait.z * walk + REACH_LEAN * reach * still);
    // The hips carry the weight across; the shoulders and head go half as far.
    p.x += (walkSway + idleSway * (1.0 - 0.5 * turn)) * uGaitK.w;
  }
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
  uNeck: IUniform<Vector2>
}

function poseUniforms(v: FigureVariant): PoseUniforms {
  const p = v.pivots
  return {
    uLegs: { value: new Vector4(p.hip[0], p.knee[0], p.ankle[0], v.gait.legLength) },
    uArms: { value: new Vector4(p.shoulder[0], p.shoulder[1], p.elbow[0], p.elbow[1]) },
    uHand: { value: new Vector4(p.hand[0], p.hand[1], v.gait.bagSide, v.gait.bagX) },
    uGaitK: { value: new Vector4(v.gait.halfStep, v.gait.kneeFlex, v.gait.armSwing, p.hip[0] / REFERENCE_HIP_M) },
    uNeck: { value: new Vector2(p.neck[0], p.neck[1]) },
  }
}

export interface FigureMaterialOptions {
  /** Flat grey, shadowless and held still: a person at the last place the store saw them. */
  ghost: boolean
}

/** The lit material for one variant. Every variant compiles to the same program and differs only in its joint uniforms. */
export function createFigureMaterial(variant: FigureVariant, options: FigureMaterialOptions): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    roughness: options.ghost ? 1 : 0.66,
    metalness: 0,
    // Ghosts are solid: a see-through crowd reads as an empty store. The flag stays on because the bake
    // exporter (src/scene/bake/exportScene.ts) tells ghosts from bodies by it.
    transparent: options.ghost,
    opacity: 1,
  })
  const own = poseUniforms(variant)
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, {
      uFigTime: clock,
      uFigMotion: motion,
      uFigGait: gait,
      // A ghost is a remembered pose: its clock stands still.
      uFigLive: { value: options.ghost ? 0 : 1 },
      uFigTones: tones,
      uFigEmphasis: emphasisTone,
      uFigGhost: { value: options.ghost ? GHOST_FLATTEN : 0 },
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
    Object.assign(shader.uniforms, own, { uFigTime: clock, uFigMotion: motion, uFigGait: gait, uFigLive: { value: 1 } })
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
