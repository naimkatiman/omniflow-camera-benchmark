/**
 * Link state on the sensors themselves: while the simulated uplink is down,
 * each ceiling camera puck gets a small grey struck-through marker. The zones
 * going hatched and the figures freezing are handled by their own layers.
 */
import { useEffect, useMemo, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { DynamicDrawUsage, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { CAMERA_NODES } from '../../sim/layout'
import { liveSnapshot, type Arm } from '../../state/store'
import { C, GLSL_OUTPUT, PROP, damp } from './shared'

export interface LinkMarksProps { arm: Arm }

/** The fitting lane is counted without a ceiling device, so there is no puck to mark there. */
const PUCKS = CAMERA_NODES.filter((n) => n.area !== 'C')
const MARK_RADIUS_M = 0.36

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uGrey;
  uniform vec3 uBack;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    float r = length(vUv);
    float aa = fwidth(r) * 1.2;
    float disc = 1.0 - smoothstep(0.98 - aa, 0.98, r);
    float ring = smoothstep(0.78 - aa, 0.78, r) * disc;
    float slash = (1.0 - smoothstep(0.1 - aa, 0.1, abs(vUv.x + vUv.y) * 0.7071)) * disc;
    float mark = max(ring, slash);
    vec3 col = mix(uBack, uGrey, mark);
    gl_FragColor = vec4(col, disc * mix(0.82, 1.0, mark) * uAlpha);
    if (gl_FragColor.a < 0.004) discard;
    ${GLSL_OUTPUT}
  }
`

function createMarks(): InstancedMesh<PlaneGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uGrey: { value: C.uncertain }, uBack: { value: C.card }, uAlpha: { value: 0 } },
    transparent: true,
    depthWrite: false,
  })
  const mesh = new InstancedMesh(new PlaneGeometry(2, 2), material, PUCKS.length)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.renderOrder = 8
  mesh.visible = false
  return mesh
}

const matrix = new Matrix4()
const position = new Vector3()
const scale = new Vector3()
const facing = new Quaternion()
const parentTurn = new Quaternion()

export function LinkMarks({ arm }: LinkMarksProps): ReactNode {
  const marks = useMemo(createMarks, [])
  const anim = useMemo(() => ({ primed: false, on: 0 }), [])
  useEffect(() => () => {
    marks.geometry.dispose()
    marks.material.dispose()
  }, [marks])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const down = liveSnapshot(arm).link.down
    anim.on = anim.primed ? damp(anim.on, down ? 1 : 0, 7, dt) : down ? 1 : 0
    anim.primed = true
    marks.visible = anim.on > 0.01
    if (!marks.visible) return
    marks.material.uniforms.uAlpha.value = anim.on
    // Flat markers turned to the camera, allowing for a turned parent in comparison mode.
    if (marks.parent) {
      marks.parent.getWorldQuaternion(parentTurn).invert()
      facing.copy(parentTurn).multiply(state.camera.quaternion)
    } else {
      facing.copy(state.camera.quaternion)
    }
    scale.setScalar(MARK_RADIUS_M * (0.8 + 0.2 * anim.on))
    for (let i = 0; i < PUCKS.length; i++) {
      position.set(PUCKS[i].x, PROP.cameraPuckY - 0.02, PUCKS[i].z)
      matrix.compose(position, facing, scale)
      marks.setMatrixAt(i, matrix)
    }
    marks.instanceMatrix.needsUpdate = true
  })

  return <primitive object={marks} />
}
