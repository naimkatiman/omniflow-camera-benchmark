import { Component, Suspense, lazy, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import '@fontsource-variable/plus-jakarta-sans'
import { useApp } from './state/store'
import { color } from './theme/tokens'

// Each part loads on its own, so one broken module cannot blank the others.
const StoreScene = lazy(() => import('./scene/StoreScene').then((m) => ({ default: m.StoreScene })))
const LiveLayers = lazy(() => import('./scene/live/LiveLayers').then((m) => ({ default: m.LiveLayers })))
const Hud = lazy(() => import('./ui/Hud').then((m) => ({ default: m.Hud })))
const Harness = lazy(() => import('./harness/Harness').then((m) => ({ default: m.Harness })))

interface BoundaryProps { name: string; children: ReactNode }
interface BoundaryState { error: Error | null }

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null }
  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }
  componentDidCatch(error: Error): void {
    // Surfaced to the capture harness, which fails the still if any part crashed.
    const w = window as unknown as { __errors?: string[] }
    w.__errors = [...(w.__errors ?? []), `${this.props.name}: ${error.message}`]
  }
  render(): ReactNode {
    return this.state.error ? null : this.props.children
  }
}

/** Steps the simulations once per rendered frame. */
function SimDriver(): null {
  const advance = useApp((s) => s.advance)
  useFrame((_, dt) => advance(Math.min(dt, 0.1)))
  return null
}

const only = new URLSearchParams(window.location.search).get('only')

export function App(): ReactNode {
  return (
    <div style={{ position: 'fixed', inset: 0, background: color.paper }}>
      <Canvas shadows dpr={[1, 1.5]} gl={{ antialias: false, powerPreference: 'high-performance' }} camera={{ position: [20, 24, 30], fov: 26, near: 0.5, far: 400 }}>
        <SimDriver />
        {only === 'live' && (
          <Boundary name="live">
            <Suspense fallback={null}>
              {/* Bare preview host for the live layers: plain floor, plain light, no store model. */}
              <ambientLight intensity={1.1} />
              <directionalLight position={[-12, 24, 14]} intensity={2.2} castShadow />
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[30, 20]} />
                <meshStandardMaterial color={color.floor} />
              </mesh>
              <LiveLayers arm="main" />
            </Suspense>
          </Boundary>
        )}
        {only !== 'ui' && only !== 'live' && (
          <Boundary name="scene">
            <Suspense fallback={null}>
              <StoreScene />
            </Suspense>
          </Boundary>
        )}
      </Canvas>
      {only !== 'scene' && only !== 'live' && (
        <Boundary name="hud">
          <Suspense fallback={null}>
            <Hud />
          </Suspense>
        </Boundary>
      )}
      <Boundary name="harness">
        <Suspense fallback={null}>
          <Harness />
        </Suspense>
      </Boundary>
    </div>
  )
}
