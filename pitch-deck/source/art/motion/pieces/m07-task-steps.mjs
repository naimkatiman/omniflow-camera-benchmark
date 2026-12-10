// m07: the staff task tracker on the phone mock (slide 7). Three stops, Sent, Accepted, Ready.
// Each state is one segment; the stop fills blue with a white tick and its word turns from soft to ink.
// Segments (frames): start 0, sent 0-30, accepted 30-60, ready 60-90; hold to 101.
import { Piece } from '../lib/piece.mjs';
import { C, W } from '../lib/tokens.mjs';

const XS = [100, 300, 500];
const Y = 34;
const WORDS = ['Sent', 'Accepted', 'Ready'];
const SEG = 30;

export default function build() {
  const p = new Piece({ id: 'm07-task-steps', comp: 'TaskSteps', width: 600, height: 120, frames: 102, kind: 'lottie', file: 'm07-task-steps.json' });

  p.group('Track', XS[0], Y);
  p.path('Track', { vertices: [[0, 0], [XS[2] - XS[0], 0]], stroke: C.line, width: 5 });
  p.strokeStyle('Track');

  p.group('Progress', XS[0], Y);
  p.path('Progress', { vertices: [[0, 0], [XS[2] - XS[0], 0]], stroke: C.blue, width: 5 });
  p.strokeStyle('Progress');
  p.trim('Progress');
  p.anim('Progress', 'contents/trim/end', [[0, 0], [SEG, 0], [SEG + 12, 50], [2 * SEG, 50], [2 * SEG + 12, 100]]);

  XS.forEach((x, i) => {
    const n = i + 1;
    const land = i === 0 ? 4 : SEG * i + 8;
    const stop = p.shape(`stop-${n}`, 'ellipse', { x, y: Y, w: 30, h: 30, fill: C.card, stroke: C.inkFaint, width: 3 });
    const dot = p.shape(`done-${n}`, 'ellipse', { x, y: Y, w: 36, h: 36, fill: C.blue });
    p.pop(dot, land, { dur: 9, from: 55 });
    p.group(`tick-${n}`, x, Y);
    p.path(`tick-${n}`, { vertices: [[-7, 0.5], [-2, 5.5], [7.5, -5]], stroke: C.card, width: 3.5 });
    p.strokeStyle(`tick-${n}`);
    p.trim(`tick-${n}`);
    p.anim(`tick-${n}`, 'contents/trim/end', [[land + 3, 0], [land + 12, 100]]);

    const soft = p.text(`word-soft-${n}`, WORDS[i], { x, y: 100, size: 28, weight: W.semi, fill: C.inkFaint, justify: 'center' });
    const ink = p.text(`word-${n}`, WORDS[i], { x, y: 100, size: 28, weight: W.semi, fill: C.ink, justify: 'center' });
    p.fade(soft, land, land + 9, 100, 0);
    p.fade(ink, land, land + 9, 0, 100);
    void stop;
  });

  p.moment('start', 0);
  p.moment('sent', SEG);
  p.moment('accepted', 2 * SEG);
  p.moment('ready', 3 * SEG);
  p.words_(...WORDS);
  return p;
}
