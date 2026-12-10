// Probe 4: the wide gap before the period in "More styles." at ExtraBold. Tracking, kerning mode, weight.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { ec, MOTION_DIR } from '../lib/ec.mjs';

const dir = path.join(MOTION_DIR, 'build', '_probe');
mkdirSync(dir, { recursive: true });
const steps = [];
const add = (command, params = {}) => steps.push({ command, params });
add('comp.new', { name: 'K', width: 720, height: 620, frameRate: 30, duration: 1, background: '#000000' });
const rows = [
  ['a', { style: 'ExtraBold', tracking: -10 }, {}],
  ['b', { style: 'ExtraBold', tracking: 0 }, {}],
  ['c', { style: 'ExtraBold', tracking: 0 }, { kerning: 'optical' }],
  ['d', { style: 'Bold', tracking: 0 }, {}],
  ['e', { style: 'ExtraBold', tracking: 0 }, { ligatures: false, contextualAlternates: false }],
];
rows.forEach(([n, t, s], i) => {
  add('layer.newText', { text: 'More styles.', name: n, font: 'Plus Jakarta Sans', size: 84, fill: '#14171C', position: [24, 100 + i * 115], ...t });
  if (Object.keys(s).length) add('layer.setText', { layer: n, ...s });
});
writeFileSync(path.join(dir, 'p4.json'), JSON.stringify(steps));
ec(['run', '--commands', 'p4.json', '--empty', '--save-as', 'p4.ecproj', '--json'], dir);
ec(['render-frame', 'p4.ecproj', '--comp', 'K', '--frame', '0', '--out', 'p4.png', '--transparent', '--json'], dir);
console.log('ok');
