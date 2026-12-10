// Small parts shared by the WebM pieces.
import { C, W } from './tokens.mjs';

/**
 * Qualifier pill (sentence-case label in soft ink, fully round). Dashed border for things that are not
 * observed (forecasts, hypotheticals), solid line border otherwise. Sized to its text in the engine
 * (sourceRectAtTime), so the label is never clipped. Render-only: expressions do not reach Lottie.
 */
export function pill(p, label, { x, y, dashed = false, h = 46, padX = 18, size = 28, f0, dur = 10 }) {
  const key = label.replace(/[^A-Za-z]/g, '').slice(0, 14);
  const name = `Pill-${key}`;
  const tname = `PillText-${key}`;
  p.shape(name, 'rounded', { x: x + 150, y: y + h / 2, w: 300, h, stroke: dashed ? C.inkFaint : C.line, width: 2, radius: h / 2 });
  if (dashed) p.strokeStyle(name, { cap: 'butt', dash: [6, 5] });
  p.text(tname, label, { x: x + padX, y: y + h / 2 + size * 0.36, size, weight: W.medium, fill: C.inkSoft });
  const r = `thisComp.layer("${tname}").sourceRectAtTime(0, false)`;
  p.expr(name, 'contents/group/contents/rect/size', `[${r}.width + ${padX * 2}, ${h}]`);
  p.expr(name, 'transform/position', `[${x} + (${r}.width + ${padX * 2}) / 2, ${y + h / 2}, 0]`);
  if (f0 !== undefined) {
    p.fade(name, f0, f0 + dur, 0, 100);
    p.fade(tname, f0, f0 + dur, 0, 100);
  }
  return { name, tname };
}

/** Clear-state badge: green disc with a white tick (the product's clear marker). */
export function badgeClear(p, name, x, y, d = 26) {
  p.shape(name, 'ellipse', { x, y, w: d, h: d, fill: C.clear });
  const t = `${name}-tick`;
  p.group(t, x, y);
  const s = d / 26;
  p.path(t, { vertices: [[-5.5 * s, 0.5 * s], [-1.5 * s, 4.5 * s], [6 * s, -4 * s]], stroke: C.card, width: 3 * s });
  p.strokeStyle(t);
  return [name, t];
}

/** Building-state badge: amber triangle with a white bar (the product's warning marker). */
export function badgeBuilding(p, name, x, y) {
  p.group(name, x, y);
  p.path(name, { vertices: [[0, -12], [12.5, 10], [-12.5, 10]], closed: true, fill: C.building });
  const m = `${name}-mark`;
  p.group(m, x, y);
  p.path(m, { vertices: [[0, -4], [0, 2.5]], stroke: C.card, width: 3 });
  p.strokeStyle(m);
  return [name, m];
}

/** Pending marker: a dashed blue ring (the system has asked for something that has not happened yet). */
export function pendingMark(p, name, x, y, d = 26) {
  p.shape(name, 'ellipse', { x, y, w: d, h: d, stroke: C.blue, width: 3 });
  p.strokeStyle(name, { cap: 'butt', dash: [5, 4] });
  const core = `${name}-core`;
  p.shape(core, 'ellipse', { x, y, w: 8, h: 8, fill: C.blue });
  return [name, core];
}
