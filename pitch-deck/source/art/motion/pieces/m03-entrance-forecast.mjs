// m03: the entrance forecast (slide 3). The count over capacity ring ticks up to 86 / 120 (observed, solid,
// amber for Building), the observed line rises to now, then a dashed blue projection with a soft band runs
// five minutes ahead to 121 and crosses the 120 limit, and the sentence lands: "Projected: 121 in 5 min."
// The observed line is straight at the deck's stated rate (12 in, 5 out per minute = 7 per minute), so the
// picture claims nothing beyond slides.ts: 86 now, 121 in five minutes, limit 120.
import { Piece, circlePath } from '../lib/piece.mjs';
import { C, W } from '../lib/tokens.mjs';
import { pill, badgeBuilding } from '../lib/parts.mjs';

const COUNT = 86;
const CAP = 120;
const PROJ = 121;

export default function build() {
  const p = new Piece({ id: 'm03-entrance-forecast', comp: 'EntranceForecast', width: 720, height: 520, frames: 120, kind: 'webm', file: 'm03-entrance-forecast.webm', poster: 'm03-entrance-forecast.png' });

  // ---- label pill: dashed, because the whole panel is a forecast
  pill(p, 'Illustrative forecast', { x: 24, y: 22, dashed: true });

  // ---- ring: count over capacity
  const rx = 150;
  const ry = 236;
  const rr = 106;
  p.group('RingTrack', rx, ry);
  p.path('RingTrack', { ...circlePath(0, 0, rr), stroke: C.line, width: 20 });
  p.group('RingFill', rx, ry);
  p.path('RingFill', { ...circlePath(0, 0, rr), stroke: C.building, width: 20 });
  p.strokeStyle('RingFill');
  p.trim('RingFill');
  const clock = p.clock('Count', [[6, 0], [36, COUNT]]);
  p.expr('RingFill', 'contents/trim/end', `${clock} / ${CAP} * 100`);
  p.text('CountNum', String(COUNT), { x: rx, y: ry + 22, size: 100, weight: W.heavy, fill: C.ink, justify: 'center', tracking: -10, tabular: true });
  p.expr('CountNum', 'text/sourceText', `Math.round(${clock}) + ""`);
  p.text('CountCap', `/ ${CAP}`, { x: rx, y: ry + 64, size: 30, weight: W.semi, fill: C.inkSoft, justify: 'center' });
  p.enter('CountCap', 6, { dur: 10, dy: 6 });

  // state: badge shape and word, never colour alone
  badgeBuilding(p, 'BadgeBuilding', rx - 64, 392);
  p.text('StateWord', 'Building', { x: rx - 44, y: 402, size: 28, weight: W.semi, fill: C.ink });
  p.enter('BadgeBuilding', 30, { dur: 10, dy: 0 });
  p.enter('BadgeBuilding-mark', 30, { dur: 10, dy: 0 });
  p.enter('StateWord', 30, { dur: 10, dy: 0, dx: -8 });

  // ---- chart: -5 min .. now .. +5 min, values 40 .. 130
  const X0 = 316;
  const XN = 500;
  const X1 = 684;
  const vy = (v) => 336 - (v - 40) * (236 / 90);
  const yCap = vy(CAP);
  const yNow = vy(COUNT);
  const yPast = vy(COUNT - 35);
  const yProj = vy(PROJ);

  // limit line and its number
  p.group('Limit', X0, yCap);
  p.path('Limit', { vertices: [[0, 0], [X1 + 12 - X0, 0]], stroke: C.inkSoft, width: 2 });
  p.text('LimitNum', String(CAP), { x: X0, y: yCap - 12, size: 28, weight: W.semi, fill: C.inkSoft });
  p.enter('Limit', 0, { dur: 10, dy: 0 });
  p.enter('LimitNum', 0, { dur: 10, dy: 0 });

  // time axis under the chart, with a tick at now
  p.group('Axis', X0, 352);
  p.path('Axis', { vertices: [[0, 0], [X1 + 12 - X0, 0]], stroke: C.line, width: 2 });
  p.path('Axis', { vertices: [[XN - X0, -8], [XN - X0, 0]], stroke: C.line, width: 2 });
  p.enter('Axis', 0, { dur: 10, dy: 0 });

  // soft band, revealed left to right from now
  p.group('Band', XN, yNow);
  p.path('Band', { vertices: [[0, 0], [X1 - XN, vy(PROJ + 11) - yNow], [X1 - XN, vy(PROJ - 13) - yNow]], closed: true, fill: C.blueSoft });
  p.anim('Band', 'transform/scale', [[44, [0, 100, 100]], [70, [100, 100, 100]]]);

  // observed: solid ink, drawn with the count
  p.group('Observed', X0, yPast);
  p.path('Observed', { vertices: [[0, 0], [XN - X0, yNow - yPast]], stroke: C.ink, width: 4 });
  p.strokeStyle('Observed');
  p.trim('Observed');
  p.anim('Observed', 'contents/trim/end', [[6, 0], [36, 100]]);

  // projection: dashed blue, five minutes ahead to 121
  p.group('Projection', XN, yNow);
  p.path('Projection', { vertices: [[0, 0], [X1 - XN, yProj - yNow]], stroke: C.blue, width: 4 });
  p.strokeStyle('Projection', { cap: 'butt', dash: [11, 8] });
  p.trim('Projection');
  p.anim('Projection', 'contents/trim/end', [[44, 0], [70, 100]]);

  // now point (observed) and the projected point
  p.shape('NowDot', 'ellipse', { x: XN, y: yNow, w: 16, h: 16, fill: C.ink, stroke: C.card, width: 3 });
  p.pop('NowDot', 34, { dur: 9, from: 40 });
  p.shape('ProjDot', 'ellipse', { x: X1, y: yProj, w: 18, h: 18, fill: C.card, stroke: C.blue, width: 4 });
  p.pop('ProjDot', 66, { dur: 9, from: 40 });

  // horizon under the chart end
  p.text('Horizon', '5 min', { x: X1 + 12, y: 380, size: 28, weight: W.semi, fill: C.inkSoft, justify: 'right' });
  p.enter('Horizon', 46, { dur: 10, dy: 0 });

  // ---- the sentence
  p.text('Projected', 'Projected: 121 in 5 min.', {
    x: 24, y: 482, size: 40, weight: W.bold, fill: C.ink,
    ranges: [{ range: [11, 14], style: { fill: C.blue } }],
  });
  p.enter('Projected', 74, { dur: 12, dy: 12 });

  p.moment('counted', 36);
  p.moment('projected', 70);
  p.moment('settled', 86);
  p.words_('Illustrative forecast', '86', '/ 120', 'Building', '120', '5 min', 'Projected: 121 in 5 min.');
  return p;
}

