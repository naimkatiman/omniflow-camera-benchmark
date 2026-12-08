/**
 * Baked sky light for the static model (blender/bake.py). One greyscale
 * texture, addressed by the lightmap coordinates the builders write, says for
 * every surface how much of the sky and bounce light actually reaches it.
 *
 * It is used as the ambient occlusion map of the three shared materials, so it
 * scales the hemisphere term only. The key light and its shadow stay realtime:
 * nothing is lit or shadowed twice. An open surface bakes to 1, which keeps
 * the paint calibration in lighting.ts true.
 *
 * Without the files in public/bake, or with ?nobake=1, the materials stay as
 * they are and the model is lit by the plain hemisphere.
 */
import { LinearFilter, NoColorSpace, TextureLoader, type MeshStandardMaterial, type Texture } from 'three'
import { floorMaterial } from '../FloorMaterial'
import { matte, satin } from '../materials'

const MANIFEST_URL = `${import.meta.env.BASE_URL}bake/manifest.json`

interface Manifest { file: string; hash: string; size: number }

const disabled = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('nobake') === '1'
let started = false

function isManifest(value: unknown): value is Manifest {
  const m = value as Partial<Manifest> | null
  return typeof m === 'object' && m !== null && typeof m.file === 'string' && /^[\w.-]+$/.test(m.file) && typeof m.hash === 'string'
}

/** The dev server answers a missing file with the app page, so anything that is not a manifest counts as "no bake". */
async function readManifest(): Promise<Manifest | null> {
  try {
    const response = await fetch(MANIFEST_URL, { cache: 'no-cache' })
    if (!response.ok) return null
    const parsed: unknown = JSON.parse(await response.text())
    return isManifest(parsed) ? parsed : null
  } catch {
    return null
  }
}

function apply(texture: Texture): void {
  // Lightmap coordinates count rows from the top, as the bake wrote them.
  texture.flipY = false
  texture.colorSpace = NoColorSpace
  // Shade varies slowly inside a chart, and mip levels would mix neighbouring charts.
  texture.generateMipmaps = false
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.channel = 1
  texture.needsUpdate = true
  const materials: MeshStandardMaterial[] = [matte, satin, floorMaterial]
  for (const material of materials) {
    material.aoMap = texture
    material.aoMapIntensity = 1
    material.needsUpdate = true
  }
}

/** Loads the bake once and hands it to the shared materials, so both stores in the comparison use it. */
export function loadSkyLight(): void {
  if (started || disabled) return
  started = true
  void readManifest().then((manifest) => {
    if (!manifest) return
    new TextureLoader().load(`${import.meta.env.BASE_URL}bake/${manifest.file}?v=${manifest.hash.slice(0, 12)}`, apply, undefined, () => {
      // A manifest without its texture: keep the plain hemisphere.
    })
  })
}
