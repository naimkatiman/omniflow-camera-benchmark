import { useEffect, useLayoutEffect, useMemo, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, NeutralToneMapping } from 'three'
import { useApp } from '../state/store'
import { color } from '../theme/tokens'
import { rigState } from './CameraRig'
import { diagNumber, isOff, publishRenderer } from './live/diag'
import { LegacyEffects } from './live/LegacyEffects'
import { PostChain } from './live/post'
import { ResolutionGovernor } from './live/resolution'

/** Occlusion is tinted with ink rather than black, so corners darken without going dirty. */
const occlusionTint = new Color(color.ink).lerp(new Color(color.system), 0.12)

/** Edges are antialiased once, here: the canvas itself is created without multisampling. */
const SAMPLES = 4
const AO_RADIUS_M = 1.2
const AO_INTENSITY = 1
/** The store sits a little above the middle of the frame, over the timeline. */
const FOCUS = 0.52
const BAND = 0.27

/**
 * Keeps the frame rate by trading resolution: a dense screen starts below its
 * native pixel count and the canvas steps down further while frames run late.
 * Capture shots always render at the top level so stills are repeatable.
 */
function useResolutionGovernor(): void {
  const setDpr = useThree((s) => s.setDpr)
  const governor = useMemo(() => new ResolutionGovernor(window.devicePixelRatio), [])
  useLayoutEffect(() => {
    setDpr(governor.ratio)
  }, [governor, setDpr])
  useFrame((_, dt) => {
    if (governor.frame(dt, useApp.getState().shot !== null)) setDpr(governor.ratio)
  })
}

/**
 * Diagnosis only (?off=fx): the scene straight to the canvas with the same
 * tone curve, to measure what the post chain costs.
 */
function DirectRender(): null {
  const gl = useThree((s) => s.gl)
  useLayoutEffect(() => {
    const previous = gl.toneMapping
    gl.toneMapping = NeutralToneMapping
    return () => {
      gl.toneMapping = previous
    }
  }, [gl])
  return null
}

function PostRender(): null {
  const chain = useMemo(() => new PostChain({
    samples: diagNumber('msaa', SAMPLES),
    aoRadius: diagNumber('aor', AO_RADIUS_M),
    aoIntensity: diagNumber('aoi', AO_INTENSITY),
    aoTint: occlusionTint,
    focus: FOCUS,
    band: BAND,
  }), [])
  useEffect(() => () => chain.dispose(), [chain])
  const occlusion = !isOff('ao')
  const tilt = !isOff('tilt')
  // A positive priority hands the frame's drawing to this callback.
  useFrame((state) => {
    chain.render(state.gl, state.scene, state.camera, tilt ? rigState.tiltShift : 0, occlusion)
  }, 1)
  return null
}

/**
 * Post chain: ambient occlusion, the miniature blur, then the neutral tone
 * curve. See live/post.ts for how it is sized for an integrated GPU.
 */
export function Effects(): ReactNode {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    publishRenderer(gl, scene)
    if (isOff('shadow')) gl.shadowMap.enabled = false
  }, [gl, scene])
  useResolutionGovernor()
  if (diagNumber('legacy', 0) === 1) return <LegacyEffects />
  return isOff('fx') ? <DirectRender /> : <PostRender />
}
