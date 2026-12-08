/**
 * Crowd pressure on the floor, drawn like a contour map: three quantised
 * bands that step into each other over a soft edge, with no outline. Inside
 * a zone the bands are steps of one colour, the colour of that zone's state,
 * so a zone never shows a second state hue under its border; on the open
 * floor between zones they run building amber, spilling orange, blocked red.
 * The engine's grid goes into one small texture that is reused every frame
 * and resampled smoothly in the shader.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  ClampToEdgeWrapping, Color, DataTexture, LinearFilter, Mesh, PlaneGeometry, RedFormat, ShaderMaterial, UnsignedByteType,
  Vector2, Vector4,
} from 'three'
import { HEAT_COLS, HEAT_ROWS, STORE, ZONES, ZONE_ORDER } from '../../sim/layout'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import type { ZoneState } from '../../sim/types'
import { C, GLSL_OUTPUT, LAYER, STATE_COLOR, damp, isUncertain } from './shared'
import { shownState } from './shownState'

export interface HeatLayerProps { arm: Arm }

const CELLS = HEAT_COLS * HEAT_ROWS
/** Smooths the grid over time so the bands do not flicker when the simulation runs fast. */
const GRID_LAMBDA = 6
/**
 * A clear zone carries no state colour on its floor, so the heat in it stays the quiet amber of "more people here"
 * and is drawn lighter; from building on, heat takes the zone's own colour at full strength.
 */
const HEAT_TINT: Record<ZoneState, Color> = { clear: C.building, building: STATE_COLOR.building, spilling: STATE_COLOR.spilling, blocked: STATE_COLOR.blocked }
const HEAT_GAIN: Record<ZoneState, number> = { clear: 0.6, building: 1, spilling: 1, blocked: 1 }
const TINT_LAMBDA = 7

const vertexShader = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uHeat;
  uniform vec2 uGrid;
  uniform vec4 uStore;
  uniform vec4 uZone[4];
  uniform float uSeen[4];
  uniform vec3 uTint[4];
  uniform float uGain[4];
  uniform float uSeenElsewhere;
  uniform float uOpacity;
  uniform vec3 uLow;
  uniform vec3 uMid;
  uniform vec3 uHigh;
  varying vec2 vPos;

  const float T1 = 0.2;
  const float T2 = 0.36;
  const float T3 = 0.56;
  const float OUTER_FEATHER = 0.06;
  const float STEP_FEATHER = 0.018;
  // The zone's colour takes over across this much floor at its edge, so a patch of heat lying across the edge has no seam.
  const float ZONE_FEATHER_M = 0.25;

  vec4 cubic(float v) {
    vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v;
    vec4 s = n * n * n;
    float x = s.x;
    float y = s.y - 4.0 * s.x;
    float z = s.z - 4.0 * s.y + 6.0 * s.x;
    float w = 6.0 - x - y - z;
    return vec4(x, y, z, w) / 6.0;
  }

  // Bicubic resampling from four bilinear taps: the 0.5 m grid becomes smooth contours instead of diamonds.
  float heatAt(vec2 uv) {
    vec2 texel = 1.0 / uGrid;
    vec2 st = uv * uGrid - 0.5;
    vec2 f = fract(st);
    st -= f;
    vec4 xc = cubic(f.x);
    vec4 yc = cubic(f.y);
    vec4 c = st.xxyy + vec2(-0.5, 1.5).xyxy;
    vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw);
    vec4 o = (c + vec4(xc.yw, yc.yw) / s) * texel.xxyy;
    float a = texture2D(uHeat, o.xz).r;
    float b = texture2D(uHeat, o.yz).r;
    float cc = texture2D(uHeat, o.xw).r;
    float d = texture2D(uHeat, o.yw).r;
    float sx = s.x / (s.x + s.y);
    float sy = s.z / (s.z + s.w);
    return mix(mix(d, cc, sx), mix(b, a, sx), sy);
  }

  float inRect(vec2 p, vec4 r) {
    return step(r.x, p.x) * step(p.x, r.z) * step(r.y, p.y) * step(p.y, r.w);
  }

  float nearRect(vec2 p, vec4 r) {
    vec2 d = min(p - r.xy, r.zw - p);
    return smoothstep(-ZONE_FEATHER_M, ZONE_FEATHER_M, min(d.x, d.y));
  }

  void main() {
    vec2 uv = (vPos - uStore.xy) / (uStore.zw - uStore.xy);
    float h = heatAt(uv);
    // Each band fades in over a feathered edge: wide on the outside so the heat has no hard rim on the floor,
    // narrower between bands so the steps of the contour map still read.
    float aa = fwidth(h);
    float b1 = smoothstep(T1 - max(aa, OUTER_FEATHER), T1 + max(aa, OUTER_FEATHER), h);
    float b2 = smoothstep(T2 - max(aa, STEP_FEATHER), T2 + max(aa, STEP_FEATHER), h);
    float b3 = smoothstep(T3 - max(aa, STEP_FEATHER), T3 + max(aa, STEP_FEATHER), h);
    vec3 col = mix(mix(uLow, uMid, b2), uHigh, b3);
    // Weighed against the offline targets, where the glow under a packed queue covers four tenths of the floor's
    // tone. The core goes a shade deeper as well as denser: a crowd also keeps the light off the floor it stands on.
    float alpha = b1 * 0.23 + b2 * 0.13 + b3 * 0.14;
    col *= 1.0 - 0.1 * b2 - 0.1 * b3;

    // No heat where the store cannot see: the hatch speaks there instead.
    float inAny = 0.0;
    float seen = 0.0;
    for (int i = 0; i < 4; i++) {
      float m = inRect(vPos, uZone[i]);
      inAny = max(inAny, m);
      seen += m * uSeen[i];
      float z = nearRect(vPos, uZone[i]);
      col = mix(col, uTint[i], z);
      alpha *= mix(1.0, uGain[i], z);
    }
    seen = mix(uSeenElsewhere, min(seen, 1.0), inAny);

    gl_FragColor = vec4(col, alpha * seen * uOpacity);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

interface HeatRig {
  mesh: Mesh<PlaneGeometry, ShaderMaterial>
  texture: DataTexture
  bytes: Uint8Array
  smooth: Float32Array
  seen: number[]
  tint: Color[]
  gain: number[]
}

function createRig(): HeatRig {
  const bytes = new Uint8Array(CELLS)
  const texture = new DataTexture(bytes, HEAT_COLS, HEAT_ROWS, RedFormat, UnsignedByteType)
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.wrapS = ClampToEdgeWrapping
  texture.wrapT = ClampToEdgeWrapping
  texture.unpackAlignment = 1
  texture.needsUpdate = true

  const geo = new PlaneGeometry(STORE.x1 - STORE.x0, STORE.z1 - STORE.z0)
  geo.rotateX(-Math.PI / 2)
  geo.translate((STORE.x0 + STORE.x1) / 2, LAYER.heat, (STORE.z0 + STORE.z1) / 2)
  const seen = [1, 1, 1, 1]
  const tint = ZONE_ORDER.map(() => new Color().copy(HEAT_TINT.clear))
  const gain = ZONE_ORDER.map(() => HEAT_GAIN.clear)
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uHeat: { value: texture },
      uGrid: { value: new Vector2(HEAT_COLS, HEAT_ROWS) },
      uStore: { value: new Vector4(STORE.x0, STORE.z0, STORE.x1, STORE.z1) },
      uZone: { value: ZONE_ORDER.map((id) => new Vector4(ZONES[id].rect.x0, ZONES[id].rect.z0, ZONES[id].rect.x1, ZONES[id].rect.z1)) },
      uSeen: { value: seen },
      uTint: { value: tint },
      uGain: { value: gain },
      uSeenElsewhere: { value: 1 },
      uOpacity: { value: 0 },
      uLow: { value: C.building },
      uMid: { value: C.spilling },
      uHigh: { value: C.blocked },
    },
    transparent: true,
    depthWrite: false,
  })
  const mesh = new Mesh(geo, material)
  mesh.renderOrder = 2
  return { mesh, texture, bytes, smooth: new Float32Array(CELLS), seen, tint, gain }
}

export function HeatLayer({ arm }: HeatLayerProps): ReactNode {
  const heatOn = useApp((s) => s.heatOn)
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({ primed: false }), [])
  useEffect(() => () => {
    rig.mesh.geometry.dispose()
    rig.mesh.material.dispose()
    rig.texture.dispose()
  }, [rig])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const u = rig.mesh.material.uniforms
    const first = !anim.primed
    anim.primed = true

    const opacity = first ? (heatOn ? 1 : 0) : damp(u.uOpacity.value as number, heatOn ? 1 : 0, 6, dt)
    u.uOpacity.value = opacity
    rig.mesh.visible = opacity > 0.005
    const ease = first ? 1 : 1 - Math.exp(-TINT_LAMBDA * dt)
    for (let i = 0; i < 4; i++) {
      const zone = snap.zones[ZONE_ORDER[i]]
      const target = isUncertain(zone.quality) ? 0 : 1
      rig.seen[i] = first ? target : damp(rig.seen[i], target, 6, dt)
      // The same steadied state as the zone's border and its pill.
      const state = shownState(arm, ZONE_ORDER[i], zone.state, snap.timeS)
      rig.tint[i].lerp(HEAT_TINT[state], ease)
      rig.gain[i] += (HEAT_GAIN[state] - rig.gain[i]) * ease
    }
    const elsewhere = isUncertain(snap.store.quality) ? 0 : 1
    u.uSeenElsewhere.value = first ? elsewhere : damp(u.uSeenElsewhere.value as number, elsewhere, 6, dt)
    if (!rig.mesh.visible) return

    const heat = snap.heat
    const n = Math.min(heat.length, CELLS)
    const k = first ? 1 : 1 - Math.exp(-GRID_LAMBDA * dt)
    const { smooth, bytes } = rig
    for (let i = 0; i < n; i++) {
      const v = smooth[i] + (heat[i] - smooth[i]) * k
      smooth[i] = v
      bytes[i] = v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0
    }
    rig.texture.needsUpdate = true
  })

  return <primitive object={rig.mesh} />
}
