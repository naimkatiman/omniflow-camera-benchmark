// Engine probe: easing, dashes, tabular figures, arrow glyph, markers, text-as-shapes. Not part of the build.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ec, MOTION_DIR } from '../lib/ec.mjs';

const dir = path.join(MOTION_DIR, 'build', '_probe');
mkdirSync(dir, { recursive: true });
const steps = [];
const add = (command, params = {}) => steps.push({ command, params });

add('comp.new', { name: 'P', width: 720, height: 520, frameRate: 30, duration: 2, background: '#000000' });
// eased position
add('layer.newShape', { kind: 'rounded', name: 'Box', size: [120, 60], fill: '#2F5BEA', stroke: false, position: [100, 60] });
add('prop.addKey', { layer: 'Box', path: 'transform/position', time: 0, value: [100, 60] });
add('prop.addKey', { layer: 'Box', path: 'transform/position', time: 1, value: [600, 60] });
add('prop.addKey', { layer: 'Box', path: 'transform/opacity', time: 0, value: 0 });
add('prop.addKey', { layer: 'Box', path: 'transform/opacity', time: 1, value: 100 });
// dashed line with trim
add('layer.newShape', { kind: 'none', name: 'Dash' });
add('shape.newPath', { layer: 'Dash', vertices: [[60, 200], [660, 140]], closed: false, space: 'comp', fill: false, stroke: '#2F5BEA', strokeWidth: 6 });
add('shape.dashes.add', { layer: 'Dash' });
add('layer.addShapeItem', { layer: 'Dash', kind: 'trim' });
add('prop.addKey', { layer: 'Dash', path: 'contents/trim/end', time: 0, value: 0 });
add('prop.addKey', { layer: 'Dash', path: 'contents/trim/end', time: 1, value: 100 });
// text
add('layer.newText', { text: '111 → 86', name: 'Num', font: 'Plus Jakarta Sans', style: 'ExtraBold', size: 96, fill: '#14171C', justify: 'left', position: [60, 340]});
add('layer.setText', { layer: 'Num', figureWidth: 'tabular' });
add('layer.newText', { text: '111 → 86', name: 'NumP', font: 'Plus Jakarta Sans', style: 'ExtraBold', size: 96, fill: '#14171C', justify: 'left', position: [60, 450] });
add('comp.addMarker', { time: 0.5, comment: 'half' });
add('comp.addMarker', { time: 1.0, comment: 'one' });

writeFileSync(path.join(dir, 'p1.json'), JSON.stringify(steps, null, 1));
console.log(ec(['run', '--commands', 'p1.json', '--empty', '--save-as', 'p1.ecproj', '--json'], dir).slice(0, 3000));
for (const layer of ['Box', 'Dash', 'Num']) {
  console.log('---', layer);
  console.log(ec(['props', 'P', layer, '--flat', 'p1.ecproj'], dir).slice(0, 6000));
}
console.log(ec(['exec', 'text.fontFeatures', '--params', JSON.stringify({ font: 'Plus Jakarta Sans', style: 'ExtraBold' }), 'p1.ecproj', '--json'], dir));
