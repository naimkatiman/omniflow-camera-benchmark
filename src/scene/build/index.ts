/**
 * Builds the whole static store once and hands back three merged geometries.
 * Both store models in the comparison view draw these same buffers.
 */
import type { BufferGeometry } from 'three'
import { GeoBatch } from './GeoBatch'
import { buildCheckout } from './checkout'
import { buildFitting } from './fitting'
import { buildFixtures } from './fixtures'
import { buildRacks } from './racks'
import { Batches, buildShell } from './shell'

export interface StoreGeometry {
  /** Card, plaster and fabric. */
  matte: BufferGeometry
  /** Powder coat, lacquer and glass. */
  satin: BufferGeometry
  /** The unlit uplink dashes. */
  signal: BufferGeometry
  triangles: number
}

let built: StoreGeometry | null = null

export function storeGeometry(): StoreGeometry {
  if (built) return built
  const b = new Batches()
  const signal = new GeoBatch()
  buildShell(b)
  buildRacks(b)
  buildFitting(b)
  buildCheckout(b)
  buildFixtures(b, signal)
  const triangles = b.matte.triangles + b.satin.triangles + signal.triangles
  built = { matte: b.matte.build(), satin: b.satin.build(), signal: signal.build(), triangles }
  return built
}
