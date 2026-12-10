// m06: blocked walkway over the next five minutes, three responses (slide 6). One clock runs from 0 to
// 300 seconds; every bar grows with it and stops at its forecast: 53, 293 and 299 seconds. Bars are banded
// (striped, like the product's comparison bars) because they are forecasts. The chosen response is blue.
import { Piece } from '../lib/piece.mjs';
import { C, W } from '../lib/tokens.mjs';


const OPTIONS = [
  { name: 'Reorganise queue', seconds: 53, text: '53 seconds', chosen: true },
  { name: 'Opening counter 3', seconds: 293, text: '4 min 53 sec', chosen: false },
  { name: 'Keeping the line', seconds: 299, text: '4 min 59 sec', chosen: false },
];
const HORIZON = 300;
const X0 = 24;
const X1 = 696;
const PX = (X1 - X0) / HORIZON;

// the value text, as the deck writes it: under a minute "N seconds", else "M min S sec"
const FORMAT = `function fmt(s) { s = Math.round(s); if (s < 60) return s + (s === 1 ? " second" : " seconds"); return Math.floor(s / 60) + " min " + (s % 60) + " sec"; }`;

export default function build() {
  const p = new Piece({ id: 'm06-walkway-bars', comp: 'WalkwayBars', width: 720, height: 520, frames: 120, kind: 'webm', file: 'm06-walkway-bars.webm', poster: 'm06-walkway-bars.png' });

  p.text('Title', 'Blocked walkway', { x: 24, y: 50, size: 30, weight: W.bold, fill: C.ink });

  const clock = p.clock('Seconds', [[14, 0], [80, HORIZON]], 'soft');

  OPTIONS.forEach((o, i) => {
    const top = 104 + i * 112;
    const colour = o.chosen ? C.blue : C.inkSoft;
    const name = `name-${i + 1}`;
    const value = `value-${i + 1}`;
    p.text(name, o.name, { x: X0, y: top + 28, size: 30, weight: W.bold, fill: C.ink });
    p.text(value, o.text, { x: X1, y: top + 28, size: 30, weight: W.bold, fill: colour, justify: 'right', tabular: true });
    p.expr(value, 'text/sourceText', `${FORMAT} fmt(Math.min(${clock}, ${o.seconds}))`);
    p.enter(name, 2 + i * 4, { dur: 11, dy: 10 });
    p.enter(value, 2 + i * 4, { dur: 11, dy: 10 });

    const y = top + 62;
    const track = `track-${i + 1}`;
    p.group(track, X0, y);
    p.path(track, { vertices: [[0, 0], [X1 - X0, 0]], stroke: C.floor, width: 30 });
    p.enter(track, 2 + i * 4, { dur: 11, dy: 0 });

    const bar = `bar-${i + 1}`;
    p.group(bar, X0, y);
    p.path(bar, { vertices: [[0, 0], [o.seconds * PX, 0]], stroke: o.chosen ? C.blue : C.inkFaint, width: 30 });
    p.strokeStyle(bar, { cap: 'butt', dash: [5, 4] });
    p.trim(bar);
    p.expr(bar, 'contents/trim/end', `Math.min(${clock}, ${o.seconds}) / ${o.seconds} * 100`);
    // the forecast end: a solid cap where the bar stops
    const end = `end-${i + 1}`;
    p.group(end, X0 + o.seconds * PX, y);
    p.path(end, { vertices: [[0, -19], [0, 19]], stroke: o.chosen ? C.blue : C.inkSoft, width: 3 });
    p.expr(end, 'transform/opacity', `${clock} >= ${o.seconds} ? 100 : 0`);
  });

  // axis: five minutes, a tick per minute
  p.group('Axis', X0, 448);
  p.path('Axis', { vertices: [[0, 0], [X1 - X0, 0]], stroke: C.line, width: 2 });
  for (let m = 0; m <= 5; m += 1) p.path('Axis', { vertices: [[m * 60 * PX, 0], [m * 60 * PX, -10]], stroke: C.line, width: 2 });
  p.text('AxisLabel', 'Next five minutes', { x: X0, y: 490, size: 28, weight: W.semi, fill: C.inkSoft });
  p.enter('Axis', 0, { dur: 10, dy: 0 });
  p.enter('AxisLabel', 0, { dur: 10, dy: 0 });

  p.moment('reorganised', 14 + framesTo(53));
  p.moment('settled', 80);
  p.words_('Blocked walkway', ...OPTIONS.flatMap((o) => [o.name, o.text]), 'Next five minutes');
  return p;
}

// frame offset (from the clock start) at which the soft clock reaches `s` seconds
function framesTo(s) {
  const [x1, y1, x2, y2] = [0.3, 0.3, 0.3, 1];
  const bez = (t, a, b) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i += 1) {
    const m = (lo + hi) / 2;
    if (bez(m, y1, y2) < s / HORIZON) lo = m;
    else hi = m;
  }
  return Math.ceil(bez(lo, x1, x2) * 66);
}
