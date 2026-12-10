// Checks that the lightmap uv set of the shell survives the Blender round trip (uncompressed GLBs only).
// usage: node compare-uv.mjs <static.glb> <meshNameA> <deck.glb> <meshNameB>
import { readFileSync } from 'node:fs'

function load(file) {
  const buf = readFileSync(file)
  const jsonLength = buf.readUInt32LE(12)
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLength))
  const binStart = 20 + jsonLength + 8
  return { json, bin: buf.subarray(binStart) }
}

function floats(glb, accessorIndex) {
  const acc = glb.json.accessors[accessorIndex]
  const view = glb.json.bufferViews[acc.bufferView]
  const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type]
  if (acc.componentType !== 5126) throw new Error(`accessor ${accessorIndex} is not float (${acc.componentType})`)
  const stride = view.byteStride ?? size * 4
  const start = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0)
  const out = new Float32Array(acc.count * size)
  for (let i = 0; i < acc.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = glb.bin.readFloatLE(start + i * stride + k * 4)
  return out
}

function stats(file, name) {
  const glb = load(file)
  const node = glb.json.nodes.find((n) => n.name === name)
  if (!node) throw new Error(`${file}: no node ${name}`)
  const prim = glb.json.meshes[node.mesh].primitives[0]
  const pos = floats(glb, prim.attributes.POSITION)
  const uv = floats(glb, prim.attributes.TEXCOORD_0)
  const indices = prim.indices !== undefined ? glb.json.accessors[prim.indices].count : pos.length / 3
  // Per triangle corner, so the figures do not depend on how vertices were merged or ordered.
  const corner = (i) => i
  let n = 0
  let su = 0, sv = 0, sux = 0, svz = 0, uMin = 1, uMax = 0, vMin = 1, vMax = 0
  const each = (v) => {
    const u = uv[v * 2], w = uv[v * 2 + 1]
    su += u; sv += w; sux += u * pos[v * 3]; svz += w * pos[v * 3 + 2]
    if (u < uMin) uMin = u
    if (u > uMax) uMax = u
    if (w < vMin) vMin = w
    if (w > vMax) vMax = w
    n++
  }
  if (prim.indices !== undefined) {
    const acc = glb.json.accessors[prim.indices]
    const view = glb.json.bufferViews[acc.bufferView]
    const start = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0)
    const read = acc.componentType === 5125 ? (i) => glb.bin.readUInt32LE(start + i * 4) : acc.componentType === 5123 ? (i) => glb.bin.readUInt16LE(start + i * 2) : (i) => glb.bin.readUInt8(start + i)
    for (let i = 0; i < acc.count; i++) each(read(i))
  } else {
    for (let i = 0; i < pos.length / 3; i++) each(corner(i))
  }
  const r = (v) => Number(v.toFixed(5))
  return { file, name, corners: indices, vertices: pos.length / 3, meanU: r(su / n), meanV: r(sv / n), meanUx: r(sux / n), meanVz: r(svz / n), uMin: r(uMin), uMax: r(uMax), vMin: r(vMin), vMax: r(vMax) }
}

const [fileA, nameA, fileB, nameB] = process.argv.slice(2)
const a = stats(fileA, nameA)
const b = stats(fileB, nameB)
console.log(JSON.stringify(a))
console.log(JSON.stringify(b))
const keys = ['meanU', 'meanV', 'meanUx', 'meanVz', 'uMin', 'uMax', 'vMin', 'vMax']
const worst = Math.max(...keys.map((k) => Math.abs(a[k] - b[k])))
console.log(`largest difference over ${keys.join(', ')}: ${worst.toExponential(2)} -> ${worst < 1e-3 ? 'uv set preserved' : 'UV SET CHANGED'}`)
