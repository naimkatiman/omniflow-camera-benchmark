/**
 * Shaders of the post chain (see post.ts). GLSL ES 3.00, written for an
 * integrated GPU: occlusion is estimated at half resolution from the depth
 * buffer alone, and everything that touches full-resolution pixels happens in
 * one pass.
 */

export const QUAD_VERTEX = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

/** Depth helpers shared by the passes. Distances are metres in front of the camera. */
const DEPTH_COMMON = /* glsl */ `
uniform highp sampler2D tDepth;
uniform vec2 uNearFar;
uniform vec2 uInvProj;

float eyeDistance(float depth) {
  return uNearFar.x * uNearFar.y / (uNearFar.y - depth * (uNearFar.y - uNearFar.x));
}
vec3 viewPosition(vec2 uv, float dist) {
  return vec3((uv * 2.0 - 1.0) * uInvProj * dist, -dist);
}
`

/** Distance packed into three 8 bit channels, so the occlusion target needs no float support. */
const PACK = /* glsl */ `
vec3 packDistance(float dist) {
  vec3 enc = fract(clamp(dist / uNearFar.y, 0.0, 0.99999) * vec3(1.0, 255.0, 65025.0));
  enc.xy -= enc.yz / 255.0;
  return enc;
}
float unpackDistance(vec3 enc) {
  return dot(enc, vec3(1.0, 1.0 / 255.0, 1.0 / 65025.0)) * uNearFar.y;
}
`

export const AO_TAPS = 10

/**
 * Ambient obscurance after McGuire's scalable estimator: a spiral of taps in
 * screen space, each weighed by how far it rises above the surface's tangent
 * plane. The normal comes from depth differences, taking the nearer neighbour
 * on each axis so silhouettes do not bend it.
 */
export const AO_FRAGMENT = /* glsl */ `
precision highp float;
${DEPTH_COMMON}
uniform vec2 uFullSize;
uniform float uRadius;
uniform float uProjScale;
uniform float uIntensity;
in vec2 vUv;
out vec4 outColor;
${PACK}

const int TAPS = ${AO_TAPS};
const float TURNS = 7.0;
const float TAU = 6.28318530718;
const float BIAS = 0.012;
const float MAX_RADIUS_PX = 72.0;

float distanceAt(ivec2 texel) {
  return eyeDistance(texelFetch(tDepth, clamp(texel, ivec2(0), ivec2(uFullSize) - 1), 0).x);
}
vec3 positionAt(ivec2 texel) {
  return viewPosition((vec2(texel) + 0.5) / uFullSize, distanceAt(texel));
}

void main() {
  ivec2 texel = ivec2(gl_FragCoord.xy) * 2;
  float depth = texelFetch(tDepth, texel, 0).x;
  float dist = eyeDistance(depth);
  if (depth >= 0.99999) {
    outColor = vec4(1.0, packDistance(dist));
    return;
  }
  vec3 P = viewPosition((vec2(texel) + 0.5) / uFullSize, dist);
  vec3 l = positionAt(texel - ivec2(1, 0));
  vec3 r = positionAt(texel + ivec2(1, 0));
  vec3 d = positionAt(texel - ivec2(0, 1));
  vec3 u = positionAt(texel + ivec2(0, 1));
  vec3 dx = abs(l.z - P.z) < abs(r.z - P.z) ? P - l : r - P;
  vec3 dy = abs(d.z - P.z) < abs(u.z - P.z) ? P - d : u - P;
  vec3 N = normalize(cross(dx, dy));

  // Radius in full-resolution pixels. Capped so close-ups do not scatter taps across the cache.
  float radiusPx = min(uRadius * uProjScale / dist, MAX_RADIUS_PX);
  float radius = radiusPx * dist / uProjScale;
  float radius2 = radius * radius;
  float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * TAU;
  float sum = 0.0;
  for (int i = 0; i < TAPS; i++) {
    float alpha = (float(i) + 0.5) / float(TAPS);
    float angle = alpha * TURNS * TAU + spin;
    ivec2 tap = texel + ivec2(vec2(cos(angle), sin(angle)) * alpha * radiusPx);
    vec3 v = positionAt(tap) - P;
    float vv = dot(v, v);
    float vn = dot(v, N);
    float f = max(radius2 - vv, 0.0);
    sum += f * f * f * max((vn - BIAS) / (0.01 + vv), 0.0);
  }
  float ao = max(0.0, 1.0 - sum * uIntensity * 5.0 / (radius2 * radius2 * radius2 * float(TAPS)));
  // Fades out where the radius shrinks under a pixel: nothing left to resolve there but noise.
  ao = mix(1.0, ao, smoothstep(1.0, 3.0, radiusPx));
  outColor = vec4(ao, packDistance(dist));
}
`

/**
 * One direction of the separable blur that removes the tap pattern. It only
 * averages neighbours that lie on the same surface: each neighbour's distance
 * is compared with where the centre's surface would be at that offset.
 */
export const BLUR_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tAo;
uniform vec2 uNearFar;
uniform ivec2 uAxis;
out vec4 outColor;
${PACK}

void main() {
  ivec2 texel = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(tAo, 0) - 1;
  vec4 centre = texelFetch(tAo, texel, 0);
  float dist = unpackDistance(centre.gba);
  float before = unpackDistance(texelFetch(tAo, clamp(texel - uAxis, ivec2(0), last), 0).gba);
  float after = unpackDistance(texelFetch(tAo, clamp(texel + uAxis, ivec2(0), last), 0).gba);
  float slope = abs(dist - before) < abs(after - dist) ? dist - before : after - dist;
  float sum = centre.r;
  float total = 1.0;
  for (int i = -4; i <= 4; i++) {
    if (i == 0) continue;
    vec4 s = texelFetch(tAo, clamp(texel + uAxis * i, ivec2(0), last), 0);
    float off = unpackDistance(s.gba) - (dist + slope * float(i));
    float tolerance = 0.04 + 0.35 * abs(slope * float(i));
    float w = exp(-float(i * i) / 12.0) * exp(-off * off / (tolerance * tolerance));
    sum += s.r * w;
    total += w;
  }
  outColor = vec4(sum / total, centre.gba);
}
`

/**
 * The only full-resolution pass: joins the half-resolution occlusion to the
 * image along depth edges, applies the miniature blur (sharp across a band,
 * softening towards the top and bottom edges like a tilted lens on a table-top
 * model), then the Khronos neutral tone curve and the display transfer.
 */
export const FINAL_FRAGMENT = /* glsl */ `
precision highp float;
${DEPTH_COMMON}
uniform sampler2D tColor;
uniform sampler2D tAo;
uniform vec2 uFullSize;
uniform vec3 uTint;
uniform float uAoOn;
uniform float uTilt;
uniform float uFocus;
uniform float uBand;
in vec2 vUv;
out vec4 outColor;
${PACK}

const int BLUR_TAPS = 14;

vec3 shade(vec3 colour, float ao) {
  return colour * mix(uTint, vec3(1.0), mix(1.0, ao, uAoOn));
}

/** Occlusion for this pixel from the four half-resolution texels around it, ignoring those on another surface. */
float occlusion() {
  vec2 h = gl_FragCoord.xy * 0.5 - 0.5;
  ivec2 base = ivec2(floor(h));
  vec2 f = fract(h);
  ivec2 last = textureSize(tAo, 0) - 1;
  float dist = eyeDistance(texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).x);
  float tolerance = 0.06 + 0.004 * dist;
  float sum = 0.0;
  float total = 0.0;
  float nearest = 1.0;
  float nearestOff = 1e9;
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    vec4 s = texelFetch(tAo, clamp(base + o, ivec2(0), last), 0);
    float off = abs(unpackDistance(s.gba) - dist);
    float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) * exp(-off * off / (tolerance * tolerance));
    sum += s.r * w;
    total += w;
    if (off < nearestOff) { nearestOff = off; nearest = s.r; }
  }
  return total > 1e-4 ? sum / total : nearest;
}

vec3 neutralToneMap(vec3 colour) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(colour.r, min(colour.g, colour.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  colour -= offset;
  float peak = max(colour.r, max(colour.g, colour.b));
  if (peak < startCompression) return colour;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  colour *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(colour, vec3(newPeak), g);
}

vec3 displayTransfer(vec3 c) {
  return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308))));
}

void main() {
  float away = abs(vUv.y - uFocus);
  float radius = smoothstep(uBand, uBand + 0.3, away) * uTilt * uFullSize.y * 0.0044;
  vec3 colour;
  if (radius < 0.4) {
    colour = shade(textureLod(tColor, vUv, 0.0).rgb, occlusion());
  } else {
    // A small disc of taps rather than a one-direction smear, so it reads as optics.
    // Out of focus, the occlusion is taken with plain filtering: its edges are blurred with the image.
    colour = shade(textureLod(tColor, vUv, 0.0).rgb, textureLod(tAo, vUv, 0.0).r);
    for (int i = 0; i < BLUR_TAPS; i++) {
      float fi = float(i);
      float angle = fi * 2.39996323;
      vec2 uv = vUv + vec2(cos(angle), sin(angle)) * sqrt((fi + 0.5) / float(BLUR_TAPS)) * radius / uFullSize;
      colour += shade(textureLod(tColor, uv, 0.0).rgb, textureLod(tAo, uv, 0.0).r);
    }
    colour /= float(BLUR_TAPS + 1);
  }
  colour = displayTransfer(clamp(neutralToneMap(max(colour, 0.0)), 0.0, 1.0));
  // Half a code value of ordered noise: the long gradients of the table would otherwise band in 8 bits.
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  outColor = vec4(colour + (noise - 0.5) / 255.0, 1.0);
}
`
