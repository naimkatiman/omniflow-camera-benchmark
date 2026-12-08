import { useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing'
import { Effect, EffectAttribute, ToneMappingMode } from 'postprocessing'
import { Color, Uniform } from 'three'
import { color } from '../theme/tokens'
import { rigState } from './CameraRig'

/**
 * Miniature blur: sharp across a horizontal band, softening towards the top
 * and bottom edges, the way a tilted lens renders a table-top model. A small
 * disc of taps rather than a one-direction smear, so it reads as optics.
 */
const MINIATURE_FRAGMENT = /* glsl */ `
uniform float strength;
uniform float focus;
uniform float band;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float away = abs(uv.y - focus);
  float radius = smoothstep(band, band + 0.3, away) * strength * resolution.y * 0.0044;
  if (radius < 0.4) {
    outputColor = inputColor;
    return;
  }
  vec3 sum = inputColor.rgb;
  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    float angle = fi * 2.39996323;
    vec2 tap = vec2(cos(angle), sin(angle)) * sqrt((fi + 0.5) / 14.0) * radius;
    sum += textureLod(inputBuffer, uv + tap / resolution, 0.0).rgb;
  }
  outputColor = vec4(sum / 15.0, inputColor.a);
}
`

class MiniatureEffect extends Effect {
  constructor() {
    super('MiniatureEffect', MINIATURE_FRAGMENT, {
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, Uniform<number>>([
        ['strength', new Uniform(0)],
        // The store sits a little above the middle of the frame, over the timeline.
        ['focus', new Uniform(0.52)],
        ['band', new Uniform(0.27)],
      ]),
    })
  }

  set strength(value: number) {
    const u = this.uniforms.get('strength')
    if (u) u.value = value
  }
}

/** Occlusion is tinted with ink rather than black, so corners darken without going dirty. */
const occlusionTint = new Color(color.ink).lerp(new Color(color.system), 0.12)

/**
 * Post chain: screen-space ambient occlusion, the miniature blur, then the
 * neutral tone curve. Sized for an integrated GPU: half-resolution occlusion
 * with few samples, one merged effect pass.
 */
export function Effects(): ReactNode {
  const miniature = useMemo(() => new MiniatureEffect(), [])
  useFrame(() => {
    miniature.strength = rigState.tiltShift
  })
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <N8AO halfRes depthAwareUpsampling aoRadius={1.2} distanceFalloff={1} intensity={3.6} aoSamples={12} denoiseSamples={6} denoiseRadius={12} color={occlusionTint} />
      <primitive object={miniature} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
    </EffectComposer>
  )
}
