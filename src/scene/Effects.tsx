import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { NeutralToneMapping } from 'three'
import { useApp } from '../state/store'
import { rigState } from './CameraRig'
import { diagNumber, isOff, publishRenderer } from './live/diag'
import { PostChain } from './live/post'
import { ResolutionGovernor } from './live/resolution'

/** Edges are antialiased once, here: the canvas itself is created without multisampling. */
const SAMPLES = 4
/** The store sits a little above the middle of the frame, over the timeline. */
const FOCUS = 0.52
const BAND = 0.27
/**
 * Frames after mount at which shader programs are built ahead of use. More than once because the live layers and
 * the figure meshes arrive after the model.
 */
const PRECOMPILE_AT_FRAMES = [2, 45, 180, 600]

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
  // ?off=governor holds the top level, so a measurement compares like with like.
  const held = isOff('governor')
  useFrame((state, dt) => {
    governor.frame(dt, held || useApp.getState().shot !== null)
    // Compared with what the canvas has, not with the last value sent: a window resize puts the canvas back on its own setting.
    if (state.viewport.dpr !== governor.ratio) setDpr(governor.ratio)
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
    focus: FOCUS,
    band: BAND,
  }), [])
  useEffect(() => () => chain.dispose(), [chain])
  const tilt = !isOff('tilt')
  const frames = useRef(0)
  // A positive priority hands the frame's drawing to this callback.
  useFrame((state) => {
    if (frames.current <= PRECOMPILE_AT_FRAMES[PRECOMPILE_AT_FRAMES.length - 1]) {
      if (PRECOMPILE_AT_FRAMES.includes(frames.current)) chain.precompile(state.gl, state.scene, state.camera)
      frames.current++
    }
    chain.render(state.gl, state.scene, state.camera, tilt ? rigState.tiltShift : 0)
  }, 1)
  return null
}

/**
 * Post chain: the miniature blur, then the neutral tone curve. See
 * live/post.ts for how it is sized for an integrated GPU.
 */
export function Effects(): ReactNode {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    publishRenderer(gl, scene)
    if (isOff('shadow')) gl.shadowMap.enabled = false
  }, [gl, scene])
  useResolutionGovernor()
  return isOff('fx') ? <DirectRender /> : <PostRender />
}
