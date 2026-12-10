// m04: the customer digital sign switches on (slide 4). The two headline lines light up one after the
// other, a rule draws, then the guidance and the reason: "Additional sale stock → Zone B" (the proposal,
// "→ Zone B" in system blue) and "Less crowded right now" with zone B's clear marker.
import { Piece } from '../lib/piece.mjs';
import { C, W } from '../lib/tokens.mjs';
import { badgeClear } from '../lib/parts.mjs';

export default function build() {
  const p = new Piece({ id: 'm04-sign', comp: 'Sign', width: 720, height: 520, frames: 90, kind: 'webm', file: 'm04-sign.webm', poster: 'm04-sign.png' });

  // the font's period sits loose after a heavy s at display size: pull it in by tightening the s
  const tight = (str) => [{ range: [str.length - 2, str.length - 1], style: { tracking: -60 } }];
  p.text('Line1', 'More styles.', { x: 24, y: 142, size: 84, weight: W.heavy, fill: C.ink, tracking: -10, ranges: tight('More styles.') });
  p.text('Line2', 'Same sale.', { x: 24, y: 240, size: 84, weight: W.heavy, fill: C.ink, tracking: -10, ranges: tight('Same sale.') });
  p.enter('Line1', 0, { dur: 12, dy: 16 });
  p.enter('Line2', 7, { dur: 12, dy: 16 });

  p.group('Rule', 24, 292);
  p.path('Rule', { vertices: [[0, 0], [672, 0]], stroke: C.line, width: 2 });
  p.trim('Rule');
  p.anim('Rule', 'contents/trim/end', [[24, 0], [36, 100]]);

  const detail = 'Additional sale stock → Zone B';
  p.text('Detail', detail, {
    x: 24, y: 366, size: 38, weight: W.bold, fill: C.ink,
    ranges: [{ range: [detail.indexOf('→'), detail.length], style: { fill: C.blue } }],
  });
  p.enter('Detail', 32, { dur: 12, dy: 12 });

  const [b, bt] = badgeClear(p, 'ClearB', 37, 424, 26);
  p.text('Footnote', 'Less crowded right now', { x: 62, y: 434, size: 30, weight: W.semi, fill: C.inkSoft });
  for (const l of [b, bt]) p.enter(l, 42, { dur: 11, dy: 0 });
  p.enter('Footnote', 42, { dur: 11, dy: 0, dx: -8 });

  p.moment('headline', 19);
  p.moment('settled', 53);
  p.words_('More styles.', 'Same sale.', detail, 'Less crowded right now');
  return p;
}
