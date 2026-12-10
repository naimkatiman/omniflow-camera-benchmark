// m02: the journey rail under slide 2's five stations. A grey route with five stops; each deck step
// plays one segment: the blue line reaches the next stop, the stop fills and takes the soft halo.
// Stops sit at the centres of five equal columns across 1680 px (x = 168, 504, 840, 1176, 1512).
// Segments (frames): route 0-30, station-1 30-60, station-2 60-90, ... station-5 150-180; every
// segment's motion finishes at least 6 frames before its end, so each end frame is a clean hold.
import { Piece } from '../lib/piece.mjs';
import { C } from '../lib/tokens.mjs';

export const STOPS = [168, 504, 840, 1176, 1512];
const Y = 60;
const SEG = 30;

export default function build() {
  const p = new Piece({ id: 'm02-journey-rail', comp: 'JourneyRail', width: 1680, height: 120, frames: 192, kind: 'lottie', file: 'm02-journey-rail.json' });
  const span = STOPS[4] - STOPS[0];

  // route (grey), drawn on in the first segment
  p.group('Route', STOPS[0], Y);
  p.path('Route', { vertices: [[0, 0], [span, 0]], stroke: C.line, width: 6 });
  p.strokeStyle('Route');
  p.trim('Route');
  p.anim('Route', 'contents/trim/end', [[0, 0], [14, 100]]);

  // progress (blue): trim end steps from stop to stop
  p.group('Progress', STOPS[0], Y);
  p.path('Progress', { vertices: [[0, 0], [span, 0]], stroke: C.blue, width: 6 });
  p.strokeStyle('Progress');
  p.trim('Progress');
  const prog = [[0, 0]];
  for (let k = 2; k <= 5; k += 1) {
    const f0 = SEG * k;
    prog.push([f0, ((k - 2) / 4) * 100], [f0 + 12, ((k - 1) / 4) * 100]);
  }
  p.anim('Progress', 'contents/trim/end', prog);

  STOPS.forEach((x, i) => {
    const n = i + 1;
    const reach = SEG * n; // segment start for this station
    const land = n === 1 ? reach : reach + 8; // stop fills once the line arrives
    // halo of the current stop; it leaves when the next stop is reached
    const halo = p.shape(`halo-${n}`, 'ellipse', { x, y: Y, w: 64, h: 64, fill: C.blueSoft });
    if (n < 5) {
      const next = SEG * (n + 1);
      p.anim(halo, 'transform/opacity', [[land, 0], [land + 9, 100], [next + 4, 100], [next + 12, 0]]);
      p.anim(halo, 'transform/scale', [[land, [50, 50, 100]], [land + 12, [100, 100, 100]], [next + 4, [100, 100, 100]], [next + 12, [70, 70, 100]]]);
    } else {
      p.anim(halo, 'transform/opacity', [[land, 0], [land + 9, 100]]);
      p.anim(halo, 'transform/scale', [[land, [50, 50, 100]], [land + 12, [100, 100, 100]]]);
    }
    // the stop: white with a soft-ink ring, then blue with a white core
    const stop = p.shape(`stop-${n}`, 'ellipse', { x, y: Y, w: 30, h: 30, fill: C.card, stroke: C.inkFaint, width: 3 });
    p.pop(stop, 2 + i * 2, { dur: 9, from: 60 });
    const dot = p.shape(`reached-${n}`, 'ellipse', { x, y: Y, w: 34, h: 34, fill: C.blue });
    p.pop(dot, land, { dur: 9, from: 55 });
    const core = p.shape(`core-${n}`, 'ellipse', { x, y: Y, w: 12, h: 12, fill: C.card });
    p.pop(core, land + 2, { dur: 8, from: 40 });
  });

  p.moment('start', 0);
  p.moment('route', SEG);
  for (let n = 1; n <= 5; n += 1) p.moment(`station-${n}`, SEG * (n + 1));
  return p;
}
