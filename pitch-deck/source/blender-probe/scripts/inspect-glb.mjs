// Parses a GLB container by hand (no dependencies) and prints what is in it.
// Usage: node inspect-glb.mjs <file.glb> [--json out.json] [--nodes N]
import { readFileSync, writeFileSync, statSync } from 'node:fs'

const args = process.argv.slice(2)
const file = args[0]
if (!file) {
  console.error('usage: node inspect-glb.mjs <file.glb> [--json out.json] [--nodes N]')
  process.exit(2)
}
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null
const nodeLimit = args.includes('--nodes') ? Number(args[args.indexOf('--nodes') + 1]) : 40

const buf = readFileSync(file)
const magic = buf.toString('latin1', 0, 4)
if (magic !== 'glTF') throw new Error(`not a GLB: magic ${magic}`)
const version = buf.readUInt32LE(4)
const length = buf.readUInt32LE(8)
let offset = 12
let json = null
let binLength = 0
while (offset < length) {
  const chunkLength = buf.readUInt32LE(offset)
  const chunkType = buf.toString('latin1', offset + 4, offset + 8)
  if (chunkType === 'JSON') json = JSON.parse(buf.toString('utf8', offset + 8, offset + 8 + chunkLength))
  else if (chunkType.startsWith('BIN')) binLength += chunkLength
  offset += 8 + chunkLength
}
if (!json) throw new Error('no JSON chunk')

const accessors = json.accessors ?? []
const meshes = json.meshes ?? []
const nodes = json.nodes ?? []
const materials = json.materials ?? []

let triangles = 0
let primitives = 0
const attributeNames = new Set()
const meshInfo = meshes.map((m, i) => {
  let tris = 0
  const mats = new Set()
  const attrs = new Set()
  for (const p of m.primitives) {
    primitives++
    const mode = p.mode ?? 4
    const count = p.indices !== undefined ? accessors[p.indices].count : accessors[p.attributes.POSITION].count
    if (mode === 4) tris += count / 3
    for (const a of Object.keys(p.attributes)) {
      attrs.add(a)
      attributeNames.add(a)
    }
    mats.add(p.material === undefined ? '(none)' : materials[p.material]?.name ?? `#${p.material}`)
  }
  triangles += tris
  return { index: i, name: m.name ?? '', primitives: m.primitives.length, triangles: tris, attributes: [...attrs], materials: [...mats] }
})

// World bounding box: walk the scene graph, apply node transforms to accessor min/max corners.
function mat4Identity() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }
function mat4Mul(a, b) {
  const o = new Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
    o[c * 4 + r] = s
  }
  return o
}
function mat4FromTRS(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q
  const x2 = x + x, y2 = y + y, z2 = z + z
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2
  const wx = w * x2, wy = w * y2, wz = w * z2
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
    (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
    (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ]
}
function nodeMatrix(n) { return n.matrix ?? mat4FromTRS(n.translation, n.rotation, n.scale) }
const lo = [Infinity, Infinity, Infinity]
const hi = [-Infinity, -Infinity, -Infinity]
let meshNodes = 0
let cameraNodes = 0
let lightNodes = 0
let skinnedNodes = 0
function visit(index, parent) {
  const n = nodes[index]
  const m = mat4Mul(parent, nodeMatrix(n))
  if (n.camera !== undefined) cameraNodes++
  if (n.extensions?.KHR_lights_punctual) lightNodes++
  if (n.skin !== undefined) skinnedNodes++
  if (n.mesh !== undefined) {
    meshNodes++
    for (const p of meshes[n.mesh].primitives) {
      const acc = accessors[p.attributes.POSITION]
      if (!acc?.min || !acc?.max) continue
      for (const x of [acc.min[0], acc.max[0]]) for (const y of [acc.min[1], acc.max[1]]) for (const z of [acc.min[2], acc.max[2]]) {
        const wx = m[0] * x + m[4] * y + m[8] * z + m[12]
        const wy = m[1] * x + m[5] * y + m[9] * z + m[13]
        const wz = m[2] * x + m[6] * y + m[10] * z + m[14]
        if (wx < lo[0]) lo[0] = wx
        if (wy < lo[1]) lo[1] = wy
        if (wz < lo[2]) lo[2] = wz
        if (wx > hi[0]) hi[0] = wx
        if (wy > hi[1]) hi[1] = wy
        if (wz > hi[2]) hi[2] = wz
      }
    }
  }
  for (const c of n.children ?? []) visit(c, m)
}
const scene = json.scenes?.[json.scene ?? 0]
for (const root of scene?.nodes ?? []) visit(root, mat4Identity())

const animations = (json.animations ?? []).map((a) => {
  let maxTime = 0
  const targets = a.channels.map((c) => {
    const sampler = a.samplers[c.sampler]
    const t = accessors[sampler.input]
    if (t.max && t.max[0] > maxTime) maxTime = t.max[0]
    return `${nodes[c.target.node]?.name ?? c.target.node}.${c.target.path}[${t.count} keys, ${sampler.interpolation ?? 'LINEAR'}]`
  })
  return { name: a.name ?? '', channels: a.channels.length, seconds: maxTime, targets }
})

const round = (v) => Math.round(v * 1000) / 1000
const summary = {
  file,
  bytes: statSync(file).size,
  glbVersion: version,
  generator: json.asset?.generator ?? '',
  gltfVersion: json.asset?.version ?? '',
  extensionsUsed: json.extensionsUsed ?? [],
  scenes: (json.scenes ?? []).length,
  nodes: nodes.length,
  meshNodes,
  cameraNodes,
  lightNodes,
  skinnedNodes,
  meshes: meshes.length,
  primitives,
  triangles,
  vertexAttributes: [...attributeNames],
  materials: materials.map((m) => ({
    name: m.name ?? '',
    baseColor: m.pbrMetallicRoughness?.baseColorFactor ?? null,
    baseColorTexture: m.pbrMetallicRoughness?.baseColorTexture !== undefined,
    roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1,
    metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1,
    alphaMode: m.alphaMode ?? 'OPAQUE',
    doubleSided: m.doubleSided ?? false,
    extensions: Object.keys(m.extensions ?? {}),
    extras: m.extras ?? null,
  })),
  textures: (json.textures ?? []).length,
  images: (json.images ?? []).map((i) => ({ name: i.name ?? '', mimeType: i.mimeType ?? '', uri: i.uri ? i.uri.slice(0, 40) : null })),
  cameras: (json.cameras ?? []).map((c) => ({ name: c.name ?? '', type: c.type, yfovDeg: c.perspective ? round((c.perspective.yfov * 180) / Math.PI) : null, aspect: c.perspective?.aspectRatio ?? null, znear: c.perspective?.znear ?? null, zfar: c.perspective?.zfar ?? null })),
  skins: (json.skins ?? []).length,
  animations,
  bboxMin: lo.map(round),
  bboxMax: hi.map(round),
  bboxSize: hi.map((v, i) => round(v - lo[i])),
  binBytes: binLength,
}

console.log(JSON.stringify(summary, null, 2))
console.log(`--- first ${nodeLimit} of ${nodes.length} nodes ---`)
nodes.slice(0, nodeLimit).forEach((n, i) => {
  const bits = []
  if (n.mesh !== undefined) bits.push(`mesh=${n.mesh}(${meshInfo[n.mesh].triangles} tris)`)
  if (n.camera !== undefined) bits.push(`camera=${n.camera}`)
  if (n.children) bits.push(`children=${n.children.length}`)
  if (n.translation) bits.push(`t=[${n.translation.map(round)}]`)
  if (n.extras) bits.push(`extras=${JSON.stringify(n.extras).slice(0, 120)}`)
  console.log(`${i}: ${n.name ?? '(unnamed)'} ${bits.join(' ')}`)
})
if (jsonOut) {
  writeFileSync(jsonOut, JSON.stringify({ summary, meshes: meshInfo, nodeNames: nodes.map((n) => n.name ?? '') }, null, 2))
  console.log(`wrote ${jsonOut}`)
}
