/**
 * The entrance people counter at work: a light curtain under the counter bar
 * that flickers each time someone is counted in or out, and, when the Enter
 * stage is selected, floor arrows at the entrance and exit carrying the
 * people-per-minute rates.
 */
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { BoxGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry } from 'three'
import { ENTRANCE, ENTRANCE_SENSOR, EXIT } from '../../sim/layout'
import { liveSnapshot, useApp, type Arm } from '../../state/store'
import { crispPosition } from './dom'
import { C, LAYER, PROP, damp } from './shared'

export interface EntranceProps { arm: Arm }

const BEAMS = 4
const X0 = ENTRANCE.x0 + 0.06
const X1 = ENTRANCE.x1 - 0.06
const BEAM_Z = ENTRANCE_SENSOR[1]
/** North of the door lettering on the floor, so arrow and lettering do not run into each other. */
const IN_ARROW: [number, number] = [ENTRANCE.centre[0], 7.9]
const OUT_ARROW: [number, number] = [EXIT.centre[0] + 0.8, 8]
const NO_POINTER = { pointerEvents: 'none' } as const

/** A flat arrow pointing toward -z (into the store), about 1 m long. */
function createArrowGeometry(): ShapeGeometry {
  const s = new Shape()
  s.moveTo(0, 0.52)
  s.lineTo(0.36, 0.1)
  s.lineTo(0.13, 0.1)
  s.lineTo(0.13, -0.48)
  s.lineTo(-0.13, -0.48)
  s.lineTo(-0.13, 0.1)
  s.lineTo(-0.36, 0.1)
  s.closePath()
  const geo = new ShapeGeometry(s)
  // Shape y becomes -z, so the head points north into the store.
  geo.rotateX(-Math.PI / 2)
  return geo
}

interface Rig {
  beams: InstancedMesh<BoxGeometry, MeshBasicMaterial>
  sheet: Mesh<PlaneGeometry, MeshBasicMaterial>
  sill: Mesh<BoxGeometry, MeshBasicMaterial>
  arrowIn: Mesh<ShapeGeometry, MeshBasicMaterial>
  arrowOut: Mesh<ShapeGeometry, MeshBasicMaterial>
  dispose: () => void
}

function createRig(): Rig {
  const beamGeometry = new BoxGeometry(0.012, PROP.counterBarY, 0.012)
  const beamMaterial = new MeshBasicMaterial({ color: C.system, transparent: true, opacity: 0.5, depthWrite: false })
  const beams = new InstancedMesh(beamGeometry, beamMaterial, BEAMS)
  const m = new Matrix4()
  for (let i = 0; i < BEAMS; i++) {
    beams.setMatrixAt(i, m.makeTranslation(X0 + ((i + 0.5) * (X1 - X0)) / BEAMS, PROP.counterBarY / 2, BEAM_Z))
  }
  const sheetGeometry = new PlaneGeometry(X1 - X0, PROP.counterBarY)
  const sheetMaterial = new MeshBasicMaterial({ color: C.system, transparent: true, opacity: 0.04, depthWrite: false, side: DoubleSide })
  const sheet = new Mesh(sheetGeometry, sheetMaterial)
  sheet.position.set((X0 + X1) / 2, PROP.counterBarY / 2, BEAM_Z)
  sheet.renderOrder = 7
  const sillGeometry = new BoxGeometry(X1 - X0, 0.004, 0.045)
  const sillMaterial = new MeshBasicMaterial({ color: C.system, transparent: true, opacity: 0.7, depthWrite: false })
  const sill = new Mesh(sillGeometry, sillMaterial)
  sill.position.set((X0 + X1) / 2, LAYER.route, BEAM_Z)

  const arrowGeometry = createArrowGeometry()
  const arrowMaterial = new MeshBasicMaterial({ color: C.system, transparent: true, opacity: 0, depthWrite: false })
  const arrowIn = new Mesh(arrowGeometry, arrowMaterial)
  arrowIn.position.set(IN_ARROW[0], LAYER.route, IN_ARROW[1])
  const arrowOut = new Mesh(arrowGeometry, arrowMaterial)
  arrowOut.position.set(OUT_ARROW[0], LAYER.route, OUT_ARROW[1])
  arrowOut.rotation.y = Math.PI
  arrowIn.visible = false
  arrowOut.visible = false
  return {
    beams, sheet, sill, arrowIn, arrowOut,
    dispose: () => {
      beamGeometry.dispose()
      sheetGeometry.dispose()
      sillGeometry.dispose()
      arrowGeometry.dispose()
      beamMaterial.dispose()
      sheetMaterial.dispose()
      sillMaterial.dispose()
      arrowMaterial.dispose()
    },
  }
}

export function Entrance({ arm }: EntranceProps): ReactNode {
  const enter = useApp((s) => s.stage === 'enter')
  const rig = useMemo(createRig, [])
  const anim = useMemo(() => ({ primed: false, passed: -1, flash: 0, arrows: 0, shownIn: -1, shownOut: -1, seen: 1 }), [])
  const rateIn = useRef<HTMLSpanElement>(null)
  const rateOut = useRef<HTMLSpanElement>(null)
  useEffect(() => rig.dispose, [rig])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const snap = liveSnapshot(arm)
    const first = !anim.primed
    anim.primed = true

    // Every person counted in or out makes the curtain flicker once.
    const passed = snap.metrics.entered + snap.metrics.left
    if (!first && passed !== anim.passed) anim.flash = 1
    anim.passed = passed
    anim.flash = damp(anim.flash, 0, 7, dt)
    const seen = snap.store.quality === 'good' ? 1 : 0.25
    anim.seen = first ? seen : damp(anim.seen, seen, 6, dt)
    rig.beams.material.opacity = (0.42 + 0.5 * anim.flash) * anim.seen
    rig.sheet.material.opacity = (0.035 + 0.13 * anim.flash) * anim.seen
    rig.sill.material.opacity = (0.6 + 0.4 * anim.flash) * anim.seen

    const show = enter ? 1 : 0
    anim.arrows = first ? show : damp(anim.arrows, show, 6, dt)
    const visible = anim.arrows > 0.01
    rig.arrowIn.visible = visible
    rig.arrowOut.visible = visible
    rig.arrowIn.material.opacity = anim.arrows * 0.9

    const inRate = Math.round(snap.store.inPerMin)
    const outRate = Math.round(snap.store.outPerMin)
    if (rateIn.current && inRate !== anim.shownIn) { anim.shownIn = inRate; rateIn.current.textContent = String(inRate) }
    if (rateOut.current && outRate !== anim.shownOut) { anim.shownOut = outRate; rateOut.current.textContent = String(outRate) }
  })

  return (
    <>
      <primitive object={rig.beams} />
      <primitive object={rig.sheet} />
      <primitive object={rig.sill} />
      <primitive object={rig.arrowIn} />
      <primitive object={rig.arrowOut} />
      <Html position={[IN_ARROW[0] + 1.15, 0.05, IN_ARROW[1]]} zIndexRange={[0, 0]} calculatePosition={crispPosition} style={NO_POINTER}>
        <div className="ofl-anchor">
          <div className="ofl-rate" data-show={enter ? '1' : '0'}>
            <ArrowUpFromLine size={15} strokeWidth={2.2} />
            <span ref={rateIn} />
            <i>/min</i>
          </div>
        </div>
      </Html>
      <Html position={[OUT_ARROW[0] - 1.15, 0.05, OUT_ARROW[1]]} zIndexRange={[0, 0]} calculatePosition={crispPosition} style={NO_POINTER}>
        <div className="ofl-anchor">
          <div className="ofl-rate" data-show={enter ? '1' : '0'}>
            <ArrowDownToLine size={15} strokeWidth={2.2} />
            <span ref={rateOut} />
            <i>/min</i>
          </div>
        </div>
      </Html>
    </>
  )
}
