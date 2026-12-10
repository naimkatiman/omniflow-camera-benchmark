// Collects the camera pose the product solved for each judged shot (1920x1080) into one JSON for the deck.
// usage: node camera-poses.mjs <productShotsDir> <out.json>
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const [shotsDir, out] = process.argv.slice(2)
if (!shotsDir || !out) {
  console.error('usage: node camera-poses.mjs <productShotsDir> <out.json>')
  process.exit(2)
}
const names = { S01: 'overview', S02: 'pay', S03: 'browse', S04: 'fit', S05: 'staff', S06: 'compare', S07: 'link', S08: 'enter' }
const poses = {}
for (const id of Object.keys(names)) {
  const file = join(shotsDir, id, 'shot.json')
  if (!existsSync(file)) continue
  const meta = JSON.parse(readFileSync(file, 'utf8'))
  const c = meta.camera
  const r = (v) => Math.round(v * 1000) / 1000
  poses[id] = {
    name: names[id], position: c.position.map(r), target: c.target.map(r), fov: c.fov, tiltShift: c.tiltShift,
    viewport: [meta.width, meta.height], figures: meta.counts ?? null, exportedAt: meta.exportedAt ?? null,
  }
}
writeFileSync(out, JSON.stringify({ note: 'three.js axes: x west to east, y up, z back of store to shopfront. Solved for 1920x1080 with the product interface in place.', poses }, null, 2))
for (const [id, p] of Object.entries(poses)) console.log(id, p.name, 'pos', p.position.join(','), 'target', p.target.join(','), 'fov', p.fov, 'tilt', p.tiltShift)
