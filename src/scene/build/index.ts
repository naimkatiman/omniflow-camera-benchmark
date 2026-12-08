/**
 * Builds the whole static store once and hands back three merged geometries.
 * Both store models in the comparison view draw these same buffers.
 */
import { BufferAttribute, PlaneGeometry, type BufferGeometry } from 'three'
import { STORE } from '../../sim/layout'
import { LightAtlas, type ChartRect } from '../bake/atlas'
import { GeoBatch } from './GeoBatch'
import { buildCheckout } from './checkout'
import { buildFitting } from './fitting'
import { buildFixtures } from './fixtures'
import { buildProps } from './props'
import { buildRacks } from './racks'
import { Batches, buildShell } from './shell'

export interface StoreGeometry {
  /** Card, plaster and fabric. */
  matte: BufferGeometry
  /** Powder coat, lacquer and glass. */
  satin: BufferGeometry
  /** Hairline parts (ornament threads and their cross bars): satin, but they cast no shadow. */
  fine: BufferGeometry
  /** The store floor: one flat sheet, patterned by its material. */
  floor: BufferGeometry
  triangles: number
  /** Lightmap texels per metre the atlas settled on. */
  lightmapDensity: number
}

/** The floor sheet with its lightmap chart. Plain uv stays as PlaneGeometry made it; uv1 addresses the atlas. */
function buildFloor(atlas: LightAtlas, chart: number): BufferGeometry {
  const geo = new PlaneGeometry(STORE.x1 - STORE.x0, STORE.z1 - STORE.z0).rotateX(-Math.PI / 2)
  const rect: ChartRect = atlas.rect(chart, { x: 0, y: 0, w: 0, h: 0, turned: false })
  const position = geo.getAttribute('position')
  const uv = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    const fu = (position.getX(i) - STORE.x0) / (STORE.x1 - STORE.x0)
    const fv = (position.getZ(i) - STORE.z0) / (STORE.z1 - STORE.z0)
    LightAtlas.place(rect, fu, fv, atlas.size, uv, i * 2)
  }
  geo.setAttribute('uv1', new BufferAttribute(uv, 2))
  return geo
}

let built: StoreGeometry | null = null

export function storeGeometry(): StoreGeometry {
  if (built) return built
  const atlas = new LightAtlas()
  // The floor is the largest and most looked-at receiver of baked shade, so it anchors the atlas.
  const floorChart = atlas.addAnchor(STORE.x1 - STORE.x0, STORE.z1 - STORE.z0)
  const b = new Batches(atlas)
  const fine = new GeoBatch()
  buildShell(b)
  buildRacks(b)
  buildFitting(b)
  buildCheckout(b)
  buildProps(b)
  buildFixtures(b, fine)
  const triangles = b.matte.triangles + b.satin.triangles + fine.triangles
  atlas.pack()
  built = {
    matte: b.matte.build(), satin: b.satin.build(), fine: fine.build(), floor: buildFloor(atlas, floorChart),
    triangles, lightmapDensity: atlas.density,
  }
  return built
}
