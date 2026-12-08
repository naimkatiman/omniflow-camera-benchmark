import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing'
import { Effect, EffectAttribute, ToneMappingMode, type EffectComposer as ComposerImpl } from 'postprocessing'
import { Color, HalfFloatType, UnsignedByteType, Uniform } from 'three'
import { color } from '../../theme/tokens'
import { rigState } from '../CameraRig'
import { diagNumber, isOff } from './diag'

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
export function LegacyEffects(): ReactNode {
  const miniature = useMemo(() => new MiniatureEffect(), [])
  const gl = useThree((s) => s.gl)
  useLayoutEffect(() => {
    if (isOff('shadow')) gl.shadowMap.enabled = false
  }, [gl])
  const composer = useRef<ComposerImpl>(null)
  const tuned = useRef(false)
  useFrame(() => {
    miniature.strength = rigState.tiltShift
    const c = composer.current
    if (c && !tuned.current) {
      tuned.current = true
      if (diagNumber('outms', 1) === 0) {
        c.outputBuffer.samples = 0
        c.outputBuffer.dispose()
      }
      const ao = c.passes.find((p) => 'configuration' in p) as unknown as { configuration: Record<string, unknown> } | undefined
      if (ao) {
        if (diagNumber('aotr', 1) === 0) ao.configuration.transparencyAware = false
        if (diagNumber('aomip', 1) === 0) ao.configuration.depthMips = false
      }
    }
  })
  if (isOff('fx')) return null
  return (
    <EffectComposer ref={composer} multisampling={diagNumber('msaa', 4)} enableNormalPass={false} frameBufferType={diagNumber('fbt', 16) === 8 ? UnsignedByteType : HalfFloatType}>
      {isOff('ao') ? <></> : <N8AO halfRes={diagNumber('aofull', 0) === 0} depthAwareUpsampling aoRadius={1.2} distanceFalloff={1} intensity={3.6} aoSamples={diagNumber('aos', 12)} denoiseSamples={diagNumber('dns', 6)} denoiseRadius={12} color={occlusionTint} />}
      {isOff('tilt') ? <></> : <primitive object={miniature} />}
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
    </EffectComposer>
  )
}
