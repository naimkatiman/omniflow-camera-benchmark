// Engine probe 3: cross-layer expressions, spatial ease on position, sourceRectAtTime, right-justified text,
// trim mode "individually" in Lottie, layer rotation around an anchor. Not part of the build.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { ec, MOTION_DIR } from '../lib/ec.mjs';

const dir = path.join(MOTION_DIR, 'build', '_probe');
mkdirSync(dir, { recursive: true });
const steps = [];
const add = (command, params = {}) => steps.push({ command, params });

add('comp.new', { name: 'Q', width: 720, height: 520, frameRate: 30, duration: 2, background: '#000000' });
add('layer.newNull', { name: 'Clock' });
add('prop.addKey', { layer: 'Clock', path: 'transform/position', time: 0, value: [0, 0, 0] });
add('prop.addKey', { layer: 'Clock', path: 'transform/position', time: 1, value: [300, 0, 0] });
add('keys.setEase', { layer: 'Clock', path: 'transform/position', time: 0, side: 'out', speed: (1 / 0.22) * 300, influence: 22 });
add('keys.setEase', { layer: 'Clock', path: 'transform/position', time: 1, side: 'in', speed: 0, influence: 64 });
add('layer.newText', { text: '0', name: 'Read', font: 'Plus Jakarta Sans', style: 'Bold', size: 60, fill: '#14171C', justify: 'right', position: [400, 100] });
add('prop.setExpression', { layer: 'Read', path: 'text/sourceText', expression: 'Math.round(thisComp.layer("Clock").transform.position[0]) + ""' });
add('layer.newText', { text: 'RM96', name: 'Big', font: 'Plus Jakarta Sans', style: 'ExtraBold', size: 120, fill: '#14171C', justify: 'left', position: [40, 300] });
add('layer.newText', { text: ' / day', name: 'Tail', font: 'Plus Jakarta Sans', style: 'Bold', size: 44, fill: '#5B6472', justify: 'left', position: [40, 300] });
add('prop.setExpression', { layer: 'Tail', path: 'transform/position', expression: 'var r = thisComp.layer("Big").sourceRectAtTime(time, false); [40 + r.left + r.width + 8, 300, 0]' });
// trimmed multi-path ring, individually
add('layer.newShape', { kind: 'none', name: 'Arcs' });
add('shape.newPath', { layer: 'Arcs', vertices: [[500, 300], [600, 300]], closed: false, space: 'comp', fill: false, stroke: '#2F5BEA', strokeWidth: 10 });
add('shape.newPath', { layer: 'Arcs', vertices: [[500, 340], [600, 340]], closed: false, space: 'comp', fill: false, stroke: '#2F5BEA', strokeWidth: 10 });
add('layer.addShapeItem', { layer: 'Arcs', kind: 'trim' });
add('prop.set', { layer: 'Arcs', path: 'contents/trim/mode', value: 1 });
add('prop.addKey', { layer: 'Arcs', path: 'contents/trim/end', time: 0, value: 0 });
add('prop.addKey', { layer: 'Arcs', path: 'contents/trim/end', time: 1, value: 100 });
// rotation around a centre
add('layer.newShape', { kind: 'ellipse', name: 'Dot', size: [30, 30], fill: '#2F5BEA', stroke: false, position: [360, 460] });
add('layer.setTransform', { layers: ['Dot'], prop: 'anchor', value: [0, -0, 0] });
add('prop.addKey', { layer: 'Dot', path: 'transform/rotation', time: 0, value: 0 });
add('prop.addKey', { layer: 'Dot', path: 'transform/rotation', time: 1, value: 360 });

writeFileSync(path.join(dir, 'p3.json'), JSON.stringify(steps, null, 1));
const res = JSON.parse(ec(['run', '--commands', 'p3.json', '--empty', '--save-as', 'p3.ecproj', '--json'], dir));
for (const r of res.result) if (r.error) console.log('ERR', JSON.stringify(r));
console.log('run ok', res.saved);
for (const t of ['0.1', '0.5', '1.5']) {
  const g = JSON.parse(ec(['get', 'Q', 'Clock', 'transform/position', '--time', t, 'p3.ecproj', '--json'], dir));
  console.log('clock', t, JSON.stringify(g.value ?? g.result?.value));
  ec(['render-frame', 'p3.ecproj', '--comp', 'Q', '--time', t, '--out', `p3_${t}.png`, '--transparent', '--json'], dir);
}
console.log(ec(['props', 'Q', 'Arcs', '--flat', 'p3.ecproj'], dir).split('\n').filter((l) => /trim/.test(l)).join('\n'));
console.log(ec(['exec', 'file.exportLottie', '--params', JSON.stringify({ comp: 'Q', path: 'p3.json.lottie.json', textAsShapes: true }), 'p3.ecproj', '--json'], dir));
const j = JSON.parse(readFileSync(path.join(dir, 'p3.json.lottie.json'), 'utf8'));
for (const l of j.layers) console.log(l.nm, l.ty, JSON.stringify(l.ks.r ?? {}).slice(0, 200), JSON.stringify(l.ks.a).slice(0, 80), l.ty === 4 ? JSON.stringify(l.shapes.filter((s) => s.ty === 'tm')) : '');
