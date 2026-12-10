// Prints the node names of a GLB (grouped by prefix) and a summary of its animations.
//   node glb-nodes.mjs <file.glb> [--all]
import { readFileSync } from 'node:fs'

const file = process.argv[2]
const all = process.argv.includes('--all')
const buf = readFileSync(file)
const jsonLength = buf.readUInt32LE(12)
const gltf = JSON.parse(buf.subarray(20, 20 + jsonLength).toString('utf8'))
const names = (gltf.nodes || []).map((n) => n.name || '')
const groups = {}
for (const name of names) {
  const key = /^(queue_|staff_|arr_|peel_|ns__|figures_|shell_)/.exec(name)?.[1] ?? 'other'
  ;(groups[key] ||= []).push(name)
}
console.log(`${file}: ${buf.length} bytes, ${names.length} nodes, ${(gltf.animations || []).length} animations`)
for (const [key, list] of Object.entries(groups)) {
  console.log(`${key}: ${list.length}${all || key !== 'ns__' ? '  ' + list.join(' ') : ''}`)
}
const accessors = gltf.accessors || []
let maxTime = 0
const perGroup = {}
for (const anim of gltf.animations || []) {
  for (const ch of anim.channels) {
    const sampler = anim.samplers[ch.sampler]
    const input = accessors[sampler.input]
    const end = input.max ? input.max[0] : 0
    maxTime = Math.max(maxTime, end)
    const node = names[ch.target.node]
    const key = /^(queue_|staff_|arr_|peel_)/.exec(node)?.[1] ?? 'other:' + node
    perGroup[key] = Math.max(perGroup[key] || 0, end)
  }
}
console.log(`animation end times by group: ${JSON.stringify(perGroup)}  (max ${maxTime.toFixed(3)} s)`)
