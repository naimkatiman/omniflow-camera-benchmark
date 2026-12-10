// m08: one pulse travelling once round the loop ring of art/loop.svg (slide 8).
// Ring agreed with the vector builder: 900 x 900 box, centre (450, 450), radius 360, start at 12 o'clock,
// clockwise, one lap. The ring itself is loop.svg's; this piece only carries the pulse, and a ping at each
// of the five nodes as the pulse passes (node-1 at 12 o'clock, then every 72 degrees clockwise).
// Loopable: frame 0 and the last frame are the same picture (pulse resting at 12 o'clock).
import { Piece, arcPath } from '../lib/piece.mjs';
import { C, EASE } from '../lib/tokens.mjs';

const CX = 450;
const CY = 450;
const R = 360;
const LAP = 132; // frames for the lap; then the pulse rests at 12 o'clock to the end (18 frames)
const FRAMES = 150;

// frame at which the eased rotation reaches `deg` (rotation keys use EASE.inout over 0..LAP)
function frameAt(deg) {
  const [x1, y1, x2, y2] = EASE.inout;
  const bez = (t, a, b) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  const target = deg / 360;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (bez(mid, y1, y2) < target) lo = mid;
    else hi = mid;
  }
  return bez(lo, x1, x2) * LAP;
}

export default function build() {
  const p = new Piece({ id: 'm08-loop-pulse', comp: 'LoopPulse', width: 900, height: 900, frames: FRAMES, kind: 'lottie', file: 'm08-loop-pulse.json' });

  // pings at the nodes (under the pulse)
  const nodeFrames = {};
  for (let k = 0; k < 5; k += 1) {
    const a = ((k * 72 - 90) * Math.PI) / 180;
    const x = CX + R * Math.cos(a);
    const y = CY + R * Math.sin(a);
    const f = k === 0 ? LAP : Math.round(frameAt(k * 72));
    nodeFrames[`node-${k + 1}`] = f;
    const ping = p.shape(`ping-${k + 1}`, 'ellipse', { x, y, w: 64, h: 64, stroke: C.blue, width: 3 });
    const end = Math.min(f + 16, FRAMES - 2);
    p.anim(ping, 'transform/scale', [[f, [60, 60, 100]], [end, [150, 150, 100]]]);
    p.anim(ping, 'transform/opacity', [[f, 0], [f + 2, 70], [end, 0]]);
  }

  // the pulse: a fading tail behind a head, drawn at 12 o'clock and rotated about the ring centre
  p.group('Pulse', CX, CY);
  const tail = (deg) => arcPath(0, 0, R, -90 - deg, -90, 12);
  p.path('Pulse', { ...tail(34), stroke: C.blue, width: 10 });
  p.path('Pulse', { ...tail(20), stroke: C.blue, width: 10 });
  p.path('Pulse', { ...tail(9), stroke: C.blue, width: 10 });
  // stack is newest first: group = 9 deg, group#2 = 20 deg, group#3 = 34 deg
  [['group', 45], ['group#2', 35], ['group#3', 25]].forEach(([g, o]) => {
    p.set('Pulse', `contents/${g}/contents/stroke/opacity`, o);
    p.set('Pulse', `contents/${g}/contents/stroke/cap`, 1);
  });
  p.anim('Pulse', 'transform/rotation', [[0, 0], [LAP, 360]], 'inout');
  // the tail only shows while the pulse moves; at rest the head sits alone at 12 o'clock
  p.anim('Pulse', 'transform/opacity', [[0, 0], [22, 100], [LAP - 22, 100], [LAP - 2, 0]], 'inout');

  p.group('Head', CX, CY);
  p.path('Head', { ...circleAt(0, -R, 28), fill: C.blueSoft });
  p.path('Head', { ...circleAt(0, -R, 16), fill: C.blue });
  p.path('Head', { ...circleAt(0, -R, 6), fill: C.card });
  p.anim('Head', 'transform/rotation', [[0, 0], [LAP, 360]], 'inout');

  p.moment('start', 0);
  for (const [k, f] of Object.entries(nodeFrames)) p.moment(k, f);
  p.moment('lap', LAP);
  return p;
}

function circleAt(x, y, r) {
  const k = 0.5522847498 * r;
  return {
    vertices: [[x, y - r], [x + r, y], [x, y + r], [x - r, y]],
    inTangents: [[-k, 0], [0, -k], [k, 0], [0, k]],
    outTangents: [[k, 0], [0, k], [-k, 0], [0, -k]],
    closed: true,
  };
}
