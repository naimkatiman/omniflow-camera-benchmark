// m05: the fitting-room display (slide 5, step 3). Eight room pips light up (rooms 3 and 6 are the two
// shown as available, as in slides.ts rooms[2]), "2 available" lands large, then "8 rooms total",
// "10 waiting" (ticks up) and the pending line "Staff verifying readiness".
import { Piece } from '../lib/piece.mjs';
import { C, W } from '../lib/tokens.mjs';
import { pill, pendingMark } from '../lib/parts.mjs';

const ROOMS = ['occupied', 'occupied', 'free', 'occupied', 'occupied', 'free', 'occupied', 'occupied'];

export default function build() {
  const p = new Piece({ id: 'm05-fitting-display', comp: 'FittingDisplay', width: 720, height: 520, frames: 90, kind: 'webm', file: 'm05-fitting-display.webm', poster: 'm05-fitting-display.png' });

  pill(p, 'Illustrative display', { x: 24, y: 22 });

  // "2 available"
  p.text('Avail', '2', { x: 24, y: 236, size: 168, weight: W.heavy, fill: C.ink });
  p.text('AvailWord', 'available', { x: 140, y: 236, size: 52, weight: W.bold, fill: C.ink });
  const r = 'thisComp.layer("Avail").sourceRectAtTime(0, false)';
  p.expr('AvailWord', 'transform/position', `[24 + ${r}.left + ${r}.width + 18, 236, 0]`);
  p.enter('Avail', 16, { dur: 12, dy: 16 });
  p.enter('AvailWord', 20, { dur: 12, dy: 0 });

  // room pips: 8 x 70 px, 10 px apart
  ROOMS.forEach((s, i) => {
    const x = 24 + 35 + i * 80;
    const y = 286;
    const n = i + 1;
    p.shape(`room-${n}`, 'rounded', { x, y, w: 70, h: 34, fill: C.line, radius: 10 });
    p.enter(`room-${n}`, 2 + i * 2, { dur: 9, dy: 8 });
    if (s === 'free') {
      p.shape(`room-${n}-free`, 'rounded', { x, y, w: 70, h: 34, fill: C.blue, radius: 10 });
      p.pop(`room-${n}-free`, 22, { dur: 10, from: 80 });
    }
  });

  // "8 rooms total" and "10 waiting"
  p.text('Total', '8 rooms total', { x: 24, y: 376, size: 34, weight: W.semi, fill: C.inkSoft });
  p.enter('Total', 30, { dur: 11, dy: 10 });

  // waiting count ticks up, right-aligned on the final width of "10" so the line never jumps
  p.text('WaitRef', '10', { x: 380, y: 376, size: 34, weight: W.bold, fill: C.ink, tabular: true });
  p.set('WaitRef', 'transform/opacity', 0);
  const ref = 'thisComp.layer("WaitRef").sourceRectAtTime(0, false)';
  p.text('WaitNum', '10', { x: 380, y: 376, size: 34, weight: W.bold, fill: C.ink, justify: 'right', tabular: true });
  p.expr('WaitNum', 'transform/position', `[380 + ${ref}.left + ${ref}.width, 376, 0]`);
  const clock = p.clock('Waiting', [[34, 0], [58, 10]]);
  p.expr('WaitNum', 'text/sourceText', `Math.round(${clock}) + ""`);
  p.text('WaitWord', 'waiting', { x: 380, y: 376, size: 34, weight: W.bold, fill: C.ink });
  p.expr('WaitWord', 'transform/position', `[380 + ${ref}.left + ${ref}.width + 10, 376, 0]`);
  p.fade('WaitNum', 34, 42, 0, 100);
  p.fade('WaitWord', 34, 42, 0, 100);

  // pending status
  const marks = pendingMark(p, 'Pending', 37, 448, 26);
  p.text('Status', 'Staff verifying readiness', { x: 62, y: 458, size: 30, weight: W.semi, fill: C.ink });
  for (const l of marks) p.enter(l, 46, { dur: 11, dy: 0 });
  p.enter('Status', 46, { dur: 11, dy: 0, dx: -8 });

  p.moment('available', 32);
  p.moment('settled', 58);
  p.words_('Illustrative display', '2 available', '8 rooms total', '10 waiting', 'Staff verifying readiness');
  return p;
}
