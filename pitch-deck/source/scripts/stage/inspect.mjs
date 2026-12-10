// Lists what the stage cares about in a store GLB: node names with their rest position, animation clips grouped by
// the node they drive, cameras, and the mesh names the stage looks for. No dependencies.
//
//   node scripts/stage/inspect.mjs [public/models/store.glb]
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const file = resolve(root, process.argv[2] ?? 'public/models/store.glb')
const buffer = readFileSync(file)
if (buffer.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file} is not a GLB`)
const jsonLength = buffer.readUInt32LE(12)
const gltf = JSON.parse(buffer.subarray(20, 20 + jsonLength).toString('utf8'))

const nodes = gltf.nodes ?? []
const fixed = (v) => (v ?? [0, 0, 0]).map((n) => Number(n.toFixed(2))).join(', ')
console.log(`${file}\n${buffer.length} bytes, ${nodes.length} nodes, ${(gltf.meshes ?? []).length} meshes, ${(gltf.animations ?? []).length} clips, ${(gltf.cameras ?? []).length} cameras`)

console.log('\nnodes')
nodes.forEach((node, i) => {
  const mesh = node.mesh !== undefined ? gltf.meshes[node.mesh] : null
  const material = mesh?.primitives?.[0]?.material
  const materialName = material !== undefined ? gltf.materials[material].name : ''
  console.log(`  ${String(i).padStart(3)} ${String(node.name).padEnd(40)} t(${fixed(node.translation)}) ${node.camera !== undefined ? 'camera' : materialName}`)
})

console.log('\nclips')
for (const clip of gltf.animations ?? []) {
  const targets = new Set(clip.channels.map((c) => nodes[c.target.node]?.name))
  let end = 0
  for (const sampler of clip.samplers) end = Math.max(end, gltf.accessors[sampler.input].max?.[0] ?? 0)
  console.log(`  ${String(clip.name).padEnd(44)} ${end.toFixed(3)} s  ${clip.channels.length} channels -> ${[...targets].join(', ')}`)
}

const prefixes = {}
for (const node of nodes) {
  const prefix = /^([a-z]+_)/.exec(node.name ?? '')?.[1] ?? '(other)'
  prefixes[prefix] = (prefixes[prefix] ?? 0) + 1
}
console.log('\nname prefixes', prefixes)
