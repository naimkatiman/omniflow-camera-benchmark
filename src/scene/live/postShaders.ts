/**
 * Shaders of the post chain (see post.ts). GLSL ES 3.00. Everything that
 * touches full-resolution pixels happens in the one fragment shader here.
 */

export const QUAD_VERTEX = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

/**
 * The miniature blur (sharp across a band, softening towards the top and
 * bottom edges like a tilted lens on a table-top model), then the Khronos
 * neutral tone curve and the display transfer.
 */
export const FINAL_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tColor;
uniform vec2 uFullSize;
uniform float uTilt;
uniform float uFocus;
uniform float uBand;
in vec2 vUv;
out vec4 outColor;

const int BLUR_TAPS = 14;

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
  vec3 colour = textureLod(tColor, vUv, 0.0).rgb;
  if (radius >= 0.4) {
    // A small disc of taps rather than a one-direction smear, so it reads as optics.
    for (int i = 0; i < BLUR_TAPS; i++) {
      float fi = float(i);
      float angle = fi * 2.39996323;
      vec2 uv = vUv + vec2(cos(angle), sin(angle)) * sqrt((fi + 0.5) / float(BLUR_TAPS)) * radius / uFullSize;
      colour += textureLod(tColor, uv, 0.0).rgb;
    }
    colour /= float(BLUR_TAPS + 1);
  }
  colour = displayTransfer(clamp(neutralToneMap(max(colour, 0.0)), 0.0, 1.0));
  // Half a code value of ordered noise: the long gradients of the table would otherwise band in 8 bits.
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  outColor = vec4(colour + (noise - 0.5) / 255.0, 1.0);
}
`
