// m09: the worked saving (slide 9). "Hypothetical gross savings" is on screen from the first frame to the
// last. "8 staff-hours × RM12/hour" appears, the total ticks up to RM96 and "/ day" lands beside it, the
// sum steps back to soft ink, then "RM1,152 over 12 sale days" and "per outlet".
import { Piece } from '../lib/piece.mjs';
import { C, W } from '../lib/tokens.mjs';
import { pill } from '../lib/parts.mjs';

export default function build() {
  const p = new Piece({ id: 'm09-rm96', comp: 'RM96', width: 720, height: 520, frames: 120, kind: 'webm', file: 'm09-rm96.webm', poster: 'm09-rm96.png' });

  pill(p, 'Hypothetical gross savings', { x: 24, y: 22, dashed: true }); // no fade: visible on frame 0

  // the sum: ink while it is the subject, soft ink once it has resolved
  const sum = '8 staff-hours × RM12/hour';
  p.text('SumSoft', sum, { x: 24, y: 142, size: 38, weight: W.bold, fill: C.inkSoft });
  p.text('Sum', sum, { x: 24, y: 142, size: 38, weight: W.bold, fill: C.ink });
  p.enter('SumSoft', 2, { dur: 12, dy: 12 });
  p.enter('Sum', 2, { dur: 12, dy: 12 });
  p.fade('Sum', 50, 62, 100, 0);

  // the total ticks up
  p.text('Total', 'RM96', { x: 24, y: 298, size: 140, weight: W.heavy, fill: C.ink, tracking: -15, tabular: true });
  const clock = p.clock('Ringgit', [[20, 0], [50, 96]]);
  p.expr('Total', 'text/sourceText', `"RM" + Math.round(${clock})`);
  p.fade('Total', 18, 24, 0, 100);
  p.text('PerDay', '/ day', { x: 300, y: 298, size: 52, weight: W.bold, fill: C.inkSoft });
  const r = 'thisComp.layer("Total").sourceRectAtTime(time, false)';
  p.expr('PerDay', 'transform/position', `[24 + ${r}.left + ${r}.width + 20, 298, 0]`);
  p.fade('PerDay', 48, 58, 0, 100);

  p.group('Rule', 24, 338);
  p.path('Rule', { vertices: [[0, 0], [672, 0]], stroke: C.line, width: 2 });
  p.trim('Rule');
  p.anim('Rule', 'contents/trim/end', [[56, 0], [68, 100]]);

  p.text('Period', 'RM1,152 over 12 sale days', { x: 24, y: 400, size: 40, weight: W.bold, fill: C.ink });
  p.enter('Period', 62, { dur: 12, dy: 12 });
  p.text('Scope', 'per outlet', { x: 24, y: 448, size: 30, weight: W.semi, fill: C.inkSoft });
  p.enter('Scope', 70, { dur: 12, dy: 10 });

  p.moment('total', 58);
  p.moment('settled', 82);
  p.words_('Hypothetical gross savings', sum, 'RM96 / day', 'RM1,152 over 12 sale days', 'per outlet');
  return p;
}
