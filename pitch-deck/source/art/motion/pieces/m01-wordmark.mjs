// m01: the OmniFlow mark draws on, then "OmniFlow AI" settles beside it.
// Mark geometry is the product favicon (omniflow/public/shell/favicon.svg) scaled from its 32 unit box:
// blue rounded square rx 10, a white ring r 8.5 stroke 3.6 split into five dashes (8.2 on, 2.48 off),
// rotated -76 degrees; four dashes solid, the fifth at 42 percent.
import { Piece, arcPath } from '../lib/piece.mjs';
import { C, W } from '../lib/tokens.mjs';

export default function build() {
  const p = new Piece({ id: 'm01-wordmark', comp: 'Wordmark', width: 720, height: 200, frames: 48, kind: 'lottie', file: 'm01-wordmark.json' });

  const S = 136 / 32; // mark 136 px square
  const cx = 24 + 68;
  const cy = 100;

  // tile
  p.shape('Tile', 'rounded', { x: cx, y: cy, w: 32 * S, h: 32 * S, fill: C.blue, radius: 10 * S });
  p.pop('Tile', 0, { dur: 10, from: 86 });

  // ring dashes: favicon dash pattern along a circle that starts at 3 o'clock, then rotate(-76)
  const r = 8.5 * S;
  const stroke = 3.6 * S;
  const period = 360 / 5;
  const on = period * (8.2 / (8.2 + 2.48));
  const arc = (k) => arcPath(0, 0, r, -76 + period * k, -76 + period * k + on, 30);

  p.group('RingFaint', cx, cy);
  p.path('RingFaint', { ...arc(4), stroke: C.card, width: stroke });
  p.strokeStyle('RingFaint', { cap: 'butt' });
  p.anim('RingFaint', 'transform/opacity', [[8, 0], [18, 42]]);

  // solid dashes in one layer, trimmed one after another (clockwise). EffectCraft stacks the newest
  // path first and "individually" trims in stack order, so add them last to first.
  p.group('Ring', cx, cy);
  for (const k of [3, 2, 1, 0]) p.path('Ring', { ...arc(k), stroke: C.card, width: stroke });
  // (butt caps are the default, as in the favicon)
  p.trim('Ring', { mode: 'individually' });
  p.anim('Ring', 'contents/trim/end', [[6, 0], [18, 100]]);

  // name
  p.text('Name', 'OmniFlow AI', { x: 188, y: 124, size: 66, weight: W.bold, fill: C.ink });
  p.enter('Name', 14, { dur: 12, dy: 0, dx: 18 });

  p.moment('mark', 18);
  p.moment('settled', 26);
  p.words_('OmniFlow AI');
  return p;
}
