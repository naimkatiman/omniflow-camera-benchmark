import { useMemo, type ReactNode } from 'react'
import { Text } from '@react-three/drei'
import { Color, DataTexture, MeshStandardMaterial, NearestFilter, PlaneGeometry, RGBAFormat, SRGBColorSpace } from 'three'
import { color } from '../theme/tokens'
import { PRIVACY_BOARD } from './build/fixtures'
import { useDetailSwap } from './detail'
import { FONT } from './font'
import { paint } from './lighting'
import { printInk } from './materials'
import { mulberry32 } from './rand'

const MODULES = 25
const QUIET = 2

/**
 * A drawn block in the manner of a QR code: three finder squares, timing
 * rows and seeded filler. It is a picture of a code, not a working one, and
 * links nowhere.
 */
function codeTexture(): DataTexture {
  const size = MODULES + QUIET * 2
  const dark = new Uint8Array(MODULES * MODULES)
  const rand = mulberry32(2026)
  const set = (x: number, y: number, on: boolean): void => {
    dark[y * MODULES + x] = on ? 1 : 0
  }
  for (let y = 0; y < MODULES; y++) for (let x = 0; x < MODULES; x++) set(x, y, rand() < 0.48)
  for (let i = 0; i < MODULES; i++) {
    set(i, 6, i % 2 === 0)
    set(6, i, i % 2 === 0)
  }
  const finder = (ox: number, oy: number): void => {
    for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) {
      const px = ox + x
      const py = oy + y
      if (px < 0 || py < 0 || px >= MODULES || py >= MODULES) continue
      const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3))
      set(px, py, ring === 3 || ring <= 1)
    }
  }
  finder(0, 0)
  finder(MODULES - 7, 0)
  finder(0, MODULES - 7)

  // Texture bytes are sRGB.
  const ink = new Color(color.ink).convertLinearToSRGB()
  const inkBytes = [Math.round(ink.r * 255), Math.round(ink.g * 255), Math.round(ink.b * 255)]
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const mx = x - QUIET
    const my = y - QUIET
    const on = mx >= 0 && my >= 0 && mx < MODULES && my < MODULES && dark[my * MODULES + mx] === 1
    const o = (y * size + x) * 4
    // Paper stays at full white so the board paint decides its tone.
    data[o] = on ? inkBytes[0] : 255
    data[o + 1] = on ? inkBytes[1] : 255
    data[o + 2] = on ? inkBytes[2] : 255
    data[o + 3] = 255
  }
  const texture = new DataTexture(data, size, size, RGBAFormat)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.flipY = true
  texture.needsUpdate = true
  return texture
}

let sharedCode: MeshStandardMaterial | null = null
function codeMaterial(): MeshStandardMaterial {
  sharedCode ??= new MeshStandardMaterial({
    map: codeTexture(), color: paint(color.model), roughness: 0.8,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })
  return sharedCode
}

const codeGeometry = new PlaneGeometry(1, 1)

const softInk = new MeshStandardMaterial({
  color: paint(color.inkSoft), roughness: 0.75, transparent: true, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
})

/** The three promises, Bahasa Melayu first, English under each. */
const LINES: [string, string][] = [
  ['Kiraan zon sahaja', 'Zone counting only'],
  ['Tidak mengecam wajah', 'Does not recognise faces'],
  ['Tiada imej disimpan', 'Stores no images'],
]

/** The notice is print while a metre of it covers this many pixels (its body text is then four pixels high). */
const READABLE_PIXELS_PER_METRE = 50

/**
 * The print on the bilingual privacy notice at the entrance. The board and
 * its feet are part of the merged model; this lays the words and the code on it.
 * From further away than the words can be read, the same layout is drawn as
 * plain bars: a title, three pairs of lines and a block where the code is.
 */
export function PrivacyNotice(): ReactNode {
  const p = PRIVACY_BOARD
  const code = useMemo(codeMaterial, [])
  const { fine, coarse } = useDetailSwap(READABLE_PIXELS_PER_METRE)
  const left = -p.width / 2 + 0.11
  const face = p.thickness / 2 + 0.002
  const top = p.height / 2
  const bar = (key: string, y: number, width: number, height: number, material: MeshStandardMaterial): ReactNode => (
    <mesh key={key} position={[left + width / 2, y, face]} scale={[width, height, 1]} geometry={codeGeometry} material={material} renderOrder={-10} />
  )
  return (
    <>
      <group ref={coarse} position={[p.x, p.centreY, p.z]} rotation={[0, p.ry, 0]} visible={false}>
        {bar('title', top - 0.2, 0.74, 0.07, softInk)}
        {bar('sub', top - 0.36, 0.6, 0.05, softInk)}
        {LINES.map(([bm], i) => bar(bm, top - 0.68 - i * 0.235, 0.92 - i * 0.12, 0.06, softInk))}
        {bar('code', -top + 0.3, 0.38, 0.38, softInk)}
      </group>
      <group ref={fine} position={[p.x, p.centreY, p.z]} rotation={[0, p.ry, 0]}>
        <Text font={FONT.bold} fontSize={0.132} material={printInk} position={[left, top - 0.2, face]} anchorX="left" anchorY="middle" renderOrder={-10}>
          Notis privasi
        </Text>
        <Text font={FONT.medium} fontSize={0.1} material={softInk} position={[left, top - 0.36, face]} anchorX="left" anchorY="middle" renderOrder={-10}>
          Privacy notice
        </Text>
        <mesh position={[0, top - 0.5, face]} scale={[p.width - 0.22, 0.008, 1]} geometry={codeGeometry} material={printInk} renderOrder={-10} />
        {LINES.map(([bm, en], i) => (
          <group key={bm} position={[left, top - 0.66 - i * 0.235, face]}>
            <Text font={FONT.semibold} fontSize={0.086} material={printInk} anchorX="left" anchorY="middle" renderOrder={-10}>
              {bm}
            </Text>
            <Text font={FONT.medium} fontSize={0.07} material={softInk} position={[0, -0.1, 0]} anchorX="left" anchorY="middle" renderOrder={-10}>
              {en}
            </Text>
          </group>
        ))}
        <mesh position={[left + 0.19, -top + 0.3, face]} scale={[0.38, 0.38, 1]} geometry={codeGeometry} material={code} />
        <Text font={FONT.semibold} fontSize={0.074} lineHeight={1.25} material={printInk} position={[left + 0.47, -top + 0.4, face]} anchorX="left" anchorY="middle" renderOrder={-10}>
          {'Imbas untuk\nbutiran'}
        </Text>
        <Text font={FONT.medium} fontSize={0.064} lineHeight={1.25} material={softInk} position={[left + 0.47, -top + 0.2, face]} anchorX="left" anchorY="middle" renderOrder={-10}>
          {'Scan for\ndetails'}
        </Text>
      </group>
    </>
  )
}
