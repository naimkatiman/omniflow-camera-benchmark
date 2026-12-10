// Engine probe 2: cubic-bezier via keys.setEase, dash values, Lottie export of markers and text-as-shapes.
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ec, MOTION_DIR } from '../lib/ec.mjs';

const dir = path.join(MOTION_DIR, 'build', '_probe');
const steps = [];
const add = (command, params = {}) => steps.push({ command, params });

// cubic-bezier(0.22, 1, 0.36, 1) between two keys: out influence 22 %, out speed y1/x1 * avg; in influence 64 %, in speed 0.
const bez = (layer, p, t0, t1, v0, v1) => {
  const dims = Array.isArray(v0) ? v0.length : 1;
  for (let d = 0; d < dims; d += 1) {
    const a = Array.isArray(v0) ? v0[d] : v0;
    const b = Array.isArray(v1) ? v1[d] : v1;
    const avg = (b - a) / (t1 - t0);
    add('keys.setEase', { layer, path: p, time: t0, side: 'out', dim: d, speed: (1 / 0.22) * avg, influence: 22 });
    add('keys.setEase', { layer, path: p, time: t1, side: 'in', dim: d, speed: 0, influence: 64 });
  }
};
bez('Box', 'transform/opacity', 0, 1, 0, 100);
bez('Dash', 'contents/trim/end', 0, 1, 0, 100);
add('prop.set', { layer: 'Dash', path: 'contents/group/contents/stroke/dashes/dash', value: 14 });
add('prop.set', { layer: 'Dash', path: 'contents/group/contents/stroke/dashes/gap', value: 10 });
add('prop.set', { layer: 'Dash', path: 'contents/group/contents/stroke/cap', value: 1 });
add('prop.addKey', { layer: 'Num', path: 'transform/opacity', time: 0, value: 0 });
add('prop.addKey', { layer: 'Num', path: 'transform/opacity', time: 1, value: 100 });
add('prop.setExpression', { layer: 'NumP', path: 'text/sourceText', expression: 'Math.round(linear(time, 0, 1, 0, 111)) + " → 86"' });
add('layer.setText', { layer: 'NumP', figureWidth: 'tabular' });

writeFileSync(path.join(dir, 'p2.json'), JSON.stringify(steps, null, 1));
console.log(ec(['run', 'p1.ecproj', '--commands', 'p2.json', '--save-as', 'p2.ecproj', '--json'], dir).slice(0, 1500));
// expected cubic-bezier(0.22,1,0.36,1) values: t=0.1 -> 0.3718, t=0.25 -> 0.7089, t=0.5 -> 0.9312 (approx)
for (const t of ['0.1', '0.25', '0.5']) {
  console.log(t, ec(['get', 'P', 'Box', 'transform/opacity', '--time', t, 'p2.ecproj'], dir).trim(), ec(['get', 'P', 'Dash', 'contents/trim/end', '--time', t, 'p2.ecproj'], dir).trim());
}
for (const t of ['0.1', '0.3', '1.5']) {
  ec(['render-frame', 'p2.ecproj', '--comp', 'P', '--time', t, '--out', `p2_${t}.png`, '--transparent', '--json'], dir);
}
console.log(ec(['exec', 'file.exportLottie', '--params', JSON.stringify({ comp: 'P', path: 'p2.plain.json' }), 'p2.ecproj', '--json'], dir));
console.log(ec(['exec', 'file.exportLottie', '--params', JSON.stringify({ comp: 'P', path: 'p2.shapes.json', textAsShapes: true }), 'p2.ecproj', '--json'], dir));
const j = JSON.parse(readFileSync(path.join(dir, 'p2.plain.json'), 'utf8'));
console.log('markers', JSON.stringify(j.markers), 'keys', Object.keys(j));
for (const l of j.layers) {
  console.log(l.nm, l.ty, JSON.stringify(l.ks.o).slice(0, 300));
  if (l.ty === 4) console.log(JSON.stringify(l.shapes).slice(0, 1500));
}
const s = JSON.parse(readFileSync(path.join(dir, 'p2.shapes.json'), 'utf8'));
for (const l of s.layers) console.log('shapes:', l.nm, l.ty, JSON.stringify(l.ks.o).slice(0, 200), JSON.stringify(l.ks.p).slice(0, 120));
