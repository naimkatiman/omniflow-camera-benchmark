// Builds the EffectCraft command list for one motion piece. Generators describe the piece with these
// helpers in frames and comp pixels; the result is a plain steps JSON for `effectcraft-cli run`.
import { C, EASE, FONT, FPS, W } from './tokens.mjs';

const sec = (frame) => Math.round((frame / FPS) * 1e6) / 1e6;

/** Bezier handles of a circular arc. Angles in degrees, clockwise from 3 o'clock (screen space). */
export function arcPath(cx, cy, r, a0, a1, maxStep = 90) {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / maxStep));
  const step = (a1 - a0) / n;
  const rad = (d) => (d * Math.PI) / 180;
  const h = (4 / 3) * Math.tan(rad(step) / 4) * r;
  const vertices = [];
  const inT = [];
  const outT = [];
  for (let i = 0; i <= n; i += 1) {
    const a = rad(a0 + step * i);
    const [x, y] = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const [tx, ty] = [-Math.sin(a), Math.cos(a)]; // clockwise tangent
    vertices.push([x, y]);
    inT.push(i === 0 ? [0, 0] : [-tx * h, -ty * h]);
    outT.push(i === n ? [0, 0] : [tx * h, ty * h]);
  }
  return { vertices, inTangents: inT, outTangents: outT };
}

/** A full circle as a closed four-point path that starts at 12 o'clock and runs clockwise. */
export function circlePath(cx, cy, r) {
  const p = arcPath(cx, cy, r, -90, 270, 90);
  // drop the duplicate closing vertex; carry its in-tangent to the first vertex
  const inT = [p.inTangents[4], ...p.inTangents.slice(1, 4)];
  return { vertices: p.vertices.slice(0, 4), inTangents: inT, outTangents: p.outTangents.slice(0, 4), closed: true };
}

export class Piece {
  constructor({ id, comp, width, height, frames, kind, file, poster }) {
    Object.assign(this, { id, comp, width, height, frames, kind, file, poster });
    this.steps = [];
    this.base = new Map(); // layer -> base position
    this.moments = {};
    this.words = [];
    this.add('comp.new', { name: comp, width, height, frameRate: FPS, duration: frames / FPS, background: '#000000' });
  }

  add(command, params = {}) {
    this.steps.push({ command, params });
    return this;
  }

  moment(name, frame) {
    this.moments[name] = frame;
    this.add('comp.addMarker', { time: sec(frame), comment: name });
  }

  // ---- layers -----------------------------------------------------------------------------------

  /** Text layer. `x, y` is the baseline point (left, centre or right by `justify`). Tabular figures only for
   *  numbers that tick (tnum also widens the font's period and comma, so plain text stays proportional). */
  text(name, str, { x, y, size, weight = W.bold, fill = C.ink, justify = 'left', tracking = 0, ranges = [], tabular = false }) {
    this.add('layer.newText', { text: str, name, font: FONT, style: weight, size, fill, justify, position: [x, y], tracking });
    if (tabular) this.add('layer.setText', { layer: name, figureWidth: 'tabular' });
    for (const r of ranges) this.add('layer.setText', { layer: name, range: r.range, ...r.style });
    this.base.set(name, [x, y, 0]);
    return name;
  }

  /** Empty shape layer whose origin sits at (x, y); paths added with `path` are in that local space. */
  group(name, x, y) {
    this.add('layer.newShape', { kind: 'none', name });
    this.add('layer.setTransform', { layers: [name], prop: 'position', value: [x, y, 0] });
    this.base.set(name, [x, y, 0]);
    return name;
  }

  /** One path in a group layer, local coordinates. */
  path(layer, { vertices, inTangents, outTangents, closed = false, fill = false, stroke = false, width = 0 }) {
    const p = { layer, vertices, closed, space: 'layer', fill, stroke: stroke || false };
    if (inTangents) p.inTangents = inTangents;
    if (outTangents) p.outTangents = outTangents;
    if (stroke) p.strokeWidth = width;
    this.add('shape.newPath', p);
  }

  /** Parametric shape layer centred at (x, y). */
  shape(name, kind, { x, y, w, h, fill = false, stroke = false, width = 0, radius }) {
    const p = { kind, name, size: [w, h], fill: fill || false, stroke: stroke || false, position: [x, y] };
    if (stroke) p.strokeWidth = width;
    this.add('layer.newShape', p);
    if (kind === 'rounded' && radius !== undefined) this.set(name, 'contents/group/contents/rect/roundness', radius);
    this.base.set(name, [x, y, 0]);
    return name;
  }

  set(layer, path, value) {
    this.add('prop.set', { layer, path, value });
  }

  expr(layer, path, expression) {
    this.add('prop.setExpression', { layer, path, expression });
  }

  strokeStyle(layer, { cap = 'round', dash, group = 'group' } = {}) {
    const s = `contents/${group}/contents/stroke`;
    this.set(layer, `${s}/cap`, cap === 'round' ? 1 : cap === 'square' ? 2 : 0);
    this.set(layer, `${s}/join`, 1);
    if (dash) {
      this.add('shape.dashes.add', { layer });
      this.set(layer, `${s}/dashes/dash`, dash[0]);
      this.set(layer, `${s}/dashes/gap`, dash[1]);
      if (dash[2] !== undefined) this.set(layer, `${s}/dashes/offset`, dash[2]);
    }
  }

  trim(layer, { mode = 'together' } = {}) {
    this.add('layer.addShapeItem', { layer, kind: 'trim' });
    if (mode === 'individually') this.set(layer, 'contents/trim/mode', 1);
  }

  // ---- animation --------------------------------------------------------------------------------

  /**
   * Keys at frames with cubic-bezier easing between each pair.
   * keys: [[frame, value], ...]; curve: a name in EASE, 'linear', or [x1, y1, x2, y2].
   */
  anim(layer, path, keys, curve = 'out') {
    for (const [f, v] of keys) this.add('prop.addKey', { layer, path, time: sec(f), value: v });
    if (curve === 'linear') return;
    const [x1, y1, x2, y2] = Array.isArray(curve) ? curve : EASE[curve];
    const spatial = path === 'transform/position';
    for (let i = 0; i < keys.length - 1; i += 1) {
      const [f0, v0] = keys[i];
      const [f1, v1] = keys[i + 1];
      const dt = (f1 - f0) / FPS;
      const dims = spatial || !Array.isArray(v0) ? [null] : v0.map((_, d) => d);
      for (const d of dims) {
        let delta;
        if (spatial) delta = Math.hypot(...v1.map((b, k) => b - v0[k]));
        else delta = d === null ? v1 - v0 : v1[d] - v0[d];
        const avg = delta / dt;
        const out = { layer, path, time: sec(f0), side: 'out', speed: (avg * y1) / x1, influence: x1 * 100 };
        const inn = { layer, path, time: sec(f1), side: 'in', speed: (avg * (1 - y2)) / (1 - x2), influence: (1 - x2) * 100 };
        if (spatial) {
          out.speed = Math.abs(out.speed);
          inn.speed = Math.abs(inn.speed);
        }
        if (d !== null) {
          out.dim = d;
          inn.dim = d;
        }
        this.add('keys.setEase', out);
        this.add('keys.setEase', inn);
      }
    }
  }

  /** Fade in with a short rise (or slide when dx is given). */
  enter(layer, f0, { dur = 11, dy = 14, dx = 0, from = 0, to = 100 } = {}) {
    const b = this.base.get(layer);
    this.anim(layer, 'transform/opacity', [[f0, from], [f0 + dur, to]]);
    if (b && (dy || dx)) this.anim(layer, 'transform/position', [[f0, [b[0] + dx, b[1] + dy, 0]], [f0 + dur, b]]);
  }

  fade(layer, f0, f1, from, to) {
    this.anim(layer, 'transform/opacity', [[f0, from], [f1, to]]);
  }

  /** Scale in about the layer's anchor (its own centre for parametric shapes and groups). */
  pop(layer, f0, { dur = 10, from = 60 } = {}) {
    this.anim(layer, 'transform/scale', [[f0, [from, from, 100]], [f0 + dur, [100, 100, 100]]]);
    this.anim(layer, 'transform/opacity', [[f0, 0], [f0 + Math.round(dur * 0.6), 100]]);
  }

  /** A null layer whose x position is an eased clock other layers read in expressions. */
  clock(name, keys, curve = 'out') {
    this.add('layer.newNull', { name });
    this.anim(name, 'transform/position', keys.map(([f, v]) => [f, [v, 0, 0]]), curve);
    return `thisComp.layer("${name}").transform.position[0]`;
  }

  words_(...lines) {
    this.words.push(...lines);
  }

  manifestEntry() {
    const e = {
      file: this.file,
      comp: this.comp,
      kind: this.kind,
      width: this.width,
      height: this.height,
      fps: FPS,
      frames: this.frames,
      durationSec: Math.round((this.frames / FPS) * 1000) / 1000,
      lastFrame: this.frames - 1,
      moments: this.moments,
      lastFrameWords: this.words,
    };
    if (this.poster) e.poster = this.poster;
    return e;
  }
}
