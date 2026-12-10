// OmniFlow deck vector kit, authored through VectorCraft's command API (vectorcraft-cli 0.25.3).
// One function per asset. Each asset is one VectorCraft document, built from commands by
// vc-build.mjs and exported by the engine as SVG (unique ids, responsive) into public/art/.
// The exact command list of every asset is kept in art/vector/out/steps/<name>.steps.json.
//
//   node art/vector/build.mjs            rebuild every asset, then public/art/manifest.json
//   node art/vector/build.mjs mark loop  rebuild only these (manifest is rebuilt from all files)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { doc, DECK } from './vc-build.mjs';

const ART = join(DECK, 'public/art');
const STEPS = join(DECK, 'art/vector/out/steps');

// ---------------------------------------------------------------------------------------------
// Tokens. The identity's colours and nothing else (docs/DECK_SPEC.md, Identity).
const C = {
  paper: '#F4F5F7', model: '#FBFBFC', floor: '#E9EBEE', ink: '#14171C', inkSoft: '#5B6472',
  inkFaint: '#9AA2AE', line: '#DDE1E6', card: '#FFFFFF', blue: '#2F5BEA', blueSoft: '#E8EDFD',
  clear: '#1E9E6A', building: '#F2A900', spilling: '#F26A1B', blocked: '#E5352B', uncertain: '#8A93A0',
};
// Icon family: 24 px grid, 1.75 px round-capped, round-joined ink strokes, no fill.
const ICON = { fill: null, stroke: C.ink, weight: 1.75, cap: 'round', join: 'round' };
// Blue only where the system acts (a sensing beam, a sensor point, a chosen measure).
const ACCENT = { ...ICON, stroke: C.blue };
// Glyphs knocked out of solid state badges.
const GLYPH = { fill: null, stroke: C.card, weight: 2.25, cap: 'round', join: 'round' };
// Plans and diagrams: drawn at their own scale with heavier strokes so they hold at panel size.
const PLAN = { fill: null, stroke: C.ink, cap: 'round', join: 'round' };
const SVG_OPTS = { objectIds: 'unique', responsive: true };
const LETTER = { font: 'Plus Jakarta Sans', style: 'Bold' };

// ---------------------------------------------------------------------------------------------
// Geometry helpers (screen coordinates, y down; angles in degrees, clockwise from 3 o'clock).
const f = (n) => Number(n.toFixed(3));
const rad = (a) => (a * Math.PI) / 180;
const polar = (cx, cy, r, a) => [f(cx + r * Math.cos(rad(a))), f(cy + r * Math.sin(rad(a)))];
const arcD = (cx, cy, r, a0, a1) => {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${x0} ${y0} A${r} ${r} 0 ${large} ${a1 > a0 ? 1 : 0} ${x1} ${y1}`;
};
const polyD = (pts, closed = false) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L')}${closed ? ' Z' : ''}`;
const dot = (d, cx, cy, r, color, s = {}) =>
  d.ellipse({ x: f(cx - r), y: f(cy - r), width: f(2 * r), height: f(2 * r) }, { fill: color, stroke: null, ...s });
const ring = (d, cx, cy, r, s) => d.ellipse({ x: f(cx - r), y: f(cy - r), width: f(2 * r), height: f(2 * r) }, s);

// Smooth closed blob through points at even angles (Catmull-Rom as cubic Beziers).
function blobD(cx, cy, radii, rot = 0) {
  const n = radii.length;
  const p = radii.map((r, i) => polar(cx, cy, r, rot + (360 / n) * i));
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    const c1 = [f(p1[0] + (p2[0] - p0[0]) / 6), f(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [f(p2[0] - (p3[0] - p1[0]) / 6), f(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
  }
  return `${d} Z`;
}

// Parallel 45 degree hatch lines clipped to a circle, leaving out an inner disc of radius ri.
function hatchCircleD(cx, cy, r, step, ri = 0) {
  const dir = [Math.SQRT1_2, -Math.SQRT1_2]; // up and to the right
  const nrm = [Math.SQRT1_2, Math.SQRT1_2];
  const segs = [];
  for (let t = -r + step / 2; t < r; t += step) {
    const h = Math.sqrt(r * r - t * t);
    const c = [cx + nrm[0] * t, cy + nrm[1] * t];
    const at = (s) => [c[0] + dir[0] * s, c[1] + dir[1] * s];
    if (Math.abs(t) < ri) {
      const hi = Math.sqrt(ri * ri - t * t);
      segs.push([at(-h), at(-hi)], [at(hi), at(h)]);
    } else segs.push([at(-h), at(h)]);
  }
  return segs.filter(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.6).map((s) => polyD(s)).join(' ');
}

// 45 degree hatch clipped to an axis-aligned rectangle.
function hatchRectD(x0, y0, x1, y1, step) {
  const segs = [];
  // lines x + y = k
  for (let k = x0 + y0 + step / 2; k < x1 + y1; k += step) {
    const sx = Math.max(x0, k - y1), ex = Math.min(x1, k - y0);
    if (ex - sx > 0.5) segs.push([[sx, k - sx], [ex, k - ex]]);
  }
  return segs.map((s) => polyD(s)).join(' ');
}

// A curtain hem in plan: n half-waves of amplitude amp between xa and xb on line y.
function waveD(xa, xb, y, n, amp) {
  const w = (xb - xa) / n;
  let d = `M${f(xa)} ${f(y)}`;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1;
    const x = xa + i * w;
    d += ` C${f(x + w * 0.25)} ${f(y + s * amp * 1.33)} ${f(x + w * 0.75)} ${f(y + s * amp * 1.33)} ${f(x + w)} ${f(y)}`;
  }
  return d;
}

// Open arrowhead (two strokes meeting at the tip) pointing along unit vector t.
function headD([x, y], [tx, ty], len, half) {
  const bx = x - tx * len, by = y - ty * len;
  const nx = -ty, ny = tx;
  return polyD([[bx + nx * half, by + ny * half], [x, y], [bx - nx * half, by - ny * half]]);
}

// Outlined Plus Jakarta Sans letter, centred on (cx, cy). Returns the outline group's id ref.
function letter(d, ch, cx, cy, size, color, name) {
  const t = d.cmd('text.create', { x: cx, y: cy, text: ch, size, ...LETTER, color });
  d.cmd('select.set', { ids: [t.id] });
  const o = d.cmd('type.createOutlines', {});
  const id = o.ids(0);
  d.cmd('object.setBounds', { ids: [id], x: cx, y: cy, reference: 4 });
  d.cmd('select.set', { ids: [] });
  d.style(id, { name });
  return id;
}

const icon = (name) => doc({ name, width: 24, height: 24 });

// ---------------------------------------------------------------------------------------------
const assets = {
  // Brand mark: the product's favicon.svg redrawn as named parts. Blue tile, five-segment ring
  // (8.2 long, 2.48 gap on r 8.5, so exactly five), one segment at 0.42, ring turned -76 degrees.
  // Segments are separate open arcs so each can draw on with stroke-dashoffset.
  mark() {
    const d = doc({ name: 'mark', width: 32, height: 32 });
    d.rect({ x: 0, y: 0, width: 32, height: 32, radius: 10 }, { fill: C.blue, name: 'tile' });
    const seg = (8.2 / 8.5) * (180 / Math.PI);
    const ids = [];
    for (let k = 0; k < 5; k++) {
      const a0 = -76 + 72 * k;
      ids.push(
        d.path({ d: arcD(16, 16, 8.5, a0, a0 + seg) }, {
          stroke: C.card, weight: 3.6, cap: 'butt', join: 'round', name: `seg-${k + 1}`,
          ...(k === 4 ? { opacity: 42 } : {}), // object.setProps opacity is a percentage
        }),
      );
    }
    d.group(ids, { name: 'ring' });
    return d;
  },

  // ---- journey stages ------------------------------------------------------------------------
  // Enter: a door frame with an arrow coming in through the opening.
  'icon-enter'() {
    const d = icon('icon-enter');
    d.path({ d: 'M13 3.5 H18.5 A1.5 1.5 0 0 1 20 5 V19 A1.5 1.5 0 0 1 18.5 20.5 H13' }, { ...ICON, name: 'frame' });
    d.path({ d: 'M3.5 12 H14.5' }, { ...ICON, name: 'arrow' });
    d.path({ d: 'M10.5 8 L14.5 12 L10.5 16' }, { ...ICON, name: 'arrow-head' });
    return d;
  },

  // Browse: a shirt on a hanger, the hanger's hook above the collar.
  'icon-browse'() {
    const d = icon('icon-browse');
    d.path({ d: 'M10.1 4.4 A1.9 1.9 0 1 1 12 6.3 V7.6' }, { ...ICON, name: 'hook' });
    d.path({ d: 'M12 7.6 L19.6 10.9 L18.4 15 L16.5 14.3 V20.5 H7.5 V14.3 L5.6 15 L4.4 10.9 Z' }, { ...ICON, name: 'garment' });
    return d;
  },

  // Try on: a fitting-room curtain on its rail, both drapes drawn back and gathered at the waist.
  'icon-tryon'() {
    const d = icon('icon-tryon');
    d.path({ d: 'M3 3.5 H21' }, { ...ICON, name: 'rail' });
    d.path({ d: 'M4.5 3.5 V20.5 H8.75 C7.75 18 6.6 15.2 6.6 12.75 C6.6 9.75 9 6.5 10.5 3.5' }, { ...ICON, name: 'drape-left' });
    d.path({ d: 'M19.5 3.5 V20.5 H15.25 C16.25 18 17.4 15.2 17.4 12.75 C17.4 9.75 15 6.5 13.5 3.5' }, { ...ICON, name: 'drape-right' });
    return d;
  },

  // Pay: a payment card.
  'icon-pay'() {
    const d = icon('icon-pay');
    d.rect({ x: 2.75, y: 5.25, width: 18.5, height: 13.5, radius: 2.25 }, { ...ICON, name: 'card' });
    d.path({ d: 'M2.75 9.75 H21.25' }, { ...ICON, name: 'stripe' });
    d.path({ d: 'M6.25 15 H10' }, { ...ICON, name: 'number' });
    return d;
  },

  // Operate: two staff, one in front of the other.
  'icon-operate'() {
    const d = icon('icon-operate');
    ring(d, 9, 8, 3.5, { ...ICON, name: 'head-1' });
    d.path({ d: 'M2.5 20.5 V19 A4.5 4.5 0 0 1 7 14.5 H11 A4.5 4.5 0 0 1 15.5 19 V20.5' }, { ...ICON, name: 'body-1' });
    d.path({ d: 'M15.5 4.6 A3.5 3.5 0 0 1 15.5 11.4' }, { ...ICON, name: 'head-2' });
    d.path({ d: 'M18 14.6 A4.5 4.5 0 0 1 21.5 19 V20.5' }, { ...ICON, name: 'body-2' });
    return d;
  },

  // ---- data sources --------------------------------------------------------------------------
  // People counter: a doorway with an overhead sensor whose beam (blue) fans down over the
  // opening, and tally ticks on the threshold.
  'sensor-counter'() {
    const d = icon('sensor-counter');
    d.path({ d: 'M4 20.5 V5.5 A1.5 1.5 0 0 1 5.5 4 H18.5 A1.5 1.5 0 0 1 20 5.5 V20.5' }, { ...ICON, name: 'doorway' });
    d.path({ d: 'M10.25 4 V5.75 H13.75 V4' }, { ...ICON, name: 'sensor' });
    d.path({ d: 'M10.6 8.6 L8 13.4 M13.4 8.6 L16 13.4' }, { ...ACCENT, name: 'beam' });
    d.path({ d: 'M8.5 17 V20.5 M12 17 V20.5 M15.5 17 V20.5' }, { ...ICON, name: 'ticks' });
    return d;
  },

  // AI heatmap: three nested contour rings, the hottest core a blue point.
  'sensor-heatmap'() {
    const d = icon('sensor-heatmap');
    d.path({ d: blobD(12, 12.2, [9.4, 8.6, 9.2, 8.9, 9.6, 8.4], 10) }, { ...ICON, name: 'contour-1' });
    d.path({ d: blobD(12.9, 11.6, [5.9, 5.2, 5.6, 5.0, 5.8, 5.1], 30) }, { ...ICON, name: 'contour-2' });
    d.path({ d: blobD(13.6, 11.1, [2.5, 2.2, 2.4, 2.1], 20) }, { ...ICON, name: 'contour-3' });
    dot(d, 13.6, 11.1, 0.9, C.blue, { name: 'core' });
    return d;
  },

  // Room sensor: a closed door with its handle and a sensor point (blue) above it.
  'sensor-room'() {
    const d = icon('sensor-room');
    d.path({ d: 'M6 20.5 V7.5 A1.5 1.5 0 0 1 7.5 6 H16.5 A1.5 1.5 0 0 1 18 7.5 V20.5' }, { ...ICON, name: 'door' });
    d.path({ d: 'M3 20.5 H21' }, { ...ICON, name: 'floor' });
    d.path({ d: 'M14.75 13 V14.75' }, { ...ICON, name: 'handle' });
    dot(d, 12, 2.75, 1.35, C.blue, { name: 'sensor' });
    return d;
  },

  // Queue + POS: a till (display on a stand, sloped keypad, cash drawer) with a receipt (its
  // data line blue) rising from the printer slot.
  'sensor-pos'() {
    const d = icon('sensor-pos');
    d.path({ d: 'M5.5 11 V3.5 H10.5 V11' }, { ...ICON, name: 'receipt' });
    d.path({ d: 'M7.5 6.5 H8.5' }, { ...ACCENT, name: 'receipt-line' });
    d.rect({ x: 13, y: 3.5, width: 6.5, height: 4.5, radius: 1 }, { ...ICON, name: 'display' });
    d.path({ d: 'M16.25 8 V11' }, { ...ICON, name: 'stand' });
    d.path({ d: 'M3.5 16 L4.6 12 A1.4 1.4 0 0 1 5.95 11 H18.05 A1.4 1.4 0 0 1 19.4 12 L20.5 16' }, { ...ICON, name: 'till' });
    d.rect({ x: 3, y: 16, width: 18, height: 4.5, radius: 1.25 }, { ...ICON, name: 'drawer' });
    d.path({ d: 'M10.75 18.25 H13.25' }, { ...ICON, name: 'drawer-handle' });
    return d;
  },

  // Demand + skills: a small bar chart (demand, the peak in blue) beside a person (skills).
  'sensor-skills'() {
    const d = icon('sensor-skills');
    d.path({ d: 'M3.5 20.5 V15.5' }, { ...ICON, name: 'bar-1' });
    d.path({ d: 'M7 20.5 V9.5' }, { ...ACCENT, name: 'bar-2' });
    d.path({ d: 'M10.5 20.5 V13' }, { ...ICON, name: 'bar-3' });
    ring(d, 17.5, 9, 2.75, { ...ICON, name: 'head' });
    d.path({ d: 'M13.75 20.5 V19.25 A3.75 3.75 0 0 1 21.25 19.25 V20.5' }, { ...ICON, name: 'body' });
    return d;
  },

  // ---- state badges: a different silhouette per state, glyph knocked out in white ------------
  'badge-clear'() {
    const d = icon('badge-clear');
    dot(d, 12, 12, 10, C.clear, { name: 'shape' });
    d.path({ d: 'M7.4 12.4 L10.5 15.4 L16.6 9.1' }, { ...GLYPH, name: 'glyph' });
    return d;
  },
  // Building: a warning triangle with a rising bar.
  'badge-building'() {
    const d = icon('badge-building');
    d.path({ d: 'M12 3.6 L21.2 19.6 H2.8 Z' }, { fill: C.building, stroke: C.building, weight: 2.6, join: 'round', name: 'shape' });
    d.path({ d: 'M12 9.6 V13.6' }, { ...GLYPH, name: 'glyph' });
    dot(d, 12, 16.7, 1.2, C.card, { name: 'glyph-dot' });
    return d;
  },
  // Spilling: a box with an arrow running out of it.
  'badge-spilling'() {
    const d = icon('badge-spilling');
    d.rect({ x: 2, y: 4.5, width: 13, height: 15, radius: 3 }, { fill: C.spilling, name: 'shape' });
    d.path({ d: 'M6.5 12 H15' }, { ...GLYPH, name: 'glyph' });
    d.path({ d: 'M15 12 H21' }, { ...GLYPH, stroke: C.spilling, weight: 2.5, name: 'spill' });
    d.path({ d: headD([21.6, 12], [1, 0], 3.6, 3.6) }, { ...GLYPH, stroke: C.spilling, weight: 2.5, name: 'spill-head' });
    return d;
  },
  // Blocked: an octagon with a bar.
  'badge-blocked'() {
    const d = icon('badge-blocked');
    const pts = Array.from({ length: 8 }, (_, i) => polar(12, 12, 10.4, 22.5 + 45 * i));
    d.path({ d: polyD(pts, true) }, { fill: C.blocked, stroke: C.blocked, weight: 1, join: 'round', name: 'shape' });
    d.path({ d: 'M7.5 12 H16.5' }, { ...GLYPH, weight: 2.5, name: 'glyph' });
    return d;
  },
  // Uncertain: a hatched circle with a question mark in a clear core.
  'badge-uncertain'() {
    const d = icon('badge-uncertain');
    d.path({ d: hatchCircleD(12, 12, 9.6, 2.6, 6.6) }, { stroke: C.uncertain, weight: 1.25, cap: 'butt', name: 'hatch' });
    ring(d, 12, 12, 9.6, { stroke: C.uncertain, weight: 1.75, name: 'shape' });
    d.path({ d: 'M9.75 9.9 A2.3 2.3 0 0 1 14.25 10.4 C14.25 11.9 12 12.2 12 13.6' }, { ...ICON, stroke: C.uncertain, weight: 2, name: 'glyph' });
    dot(d, 12, 16.3, 1.1, C.uncertain, { name: 'glyph-dot' });
    return d;
  },

  // ---- small marks ---------------------------------------------------------------------------
  tick() {
    const d = icon('tick');
    ring(d, 12, 12, 9.25, { ...ACCENT, name: 'circle' });
    d.path({ d: 'M8 12.4 L10.7 15 L16 9.5' }, { ...ACCENT, name: 'check' });
    return d;
  },
  // Pending: a dashed (not yet) clock face.
  pending() {
    const d = icon('pending');
    ring(d, 12, 12, 9.25, { ...ICON, stroke: C.inkSoft, dash: [2.2, 2.65], name: 'circle' });
    d.path({ d: 'M12 7.5 V12 L15 13.75' }, { ...ICON, stroke: C.inkSoft, name: 'hands' });
    return d;
  },
  wifi() {
    const d = icon('wifi');
    d.path({ d: arcD(12, 19, 4.25, -135, -45) }, { ...ICON, name: 'arc-1' });
    d.path({ d: arcD(12, 19, 8.5, -135, -45) }, { ...ICON, name: 'arc-2' });
    d.path({ d: arcD(12, 19.5, 13, -132, -48) }, { ...ICON, name: 'arc-3' });
    dot(d, 12, 19, 1.3, C.ink, { name: 'source' });
    return d;
  },
  // No camera: a camera crossed through. The slash is drawn as its own stroke.
  'no-camera'() {
    const d = icon('no-camera');
    d.path({ d: 'M3 9 A1.5 1.5 0 0 1 4.5 7.5 H7.5 L9 5.5 H15 L16.5 7.5 H19.5 A1.5 1.5 0 0 1 21 9 V17 A1.5 1.5 0 0 1 19.5 18.5 H4.5 A1.5 1.5 0 0 1 3 17 Z' }, { ...ICON, name: 'body' });
    ring(d, 12, 12.75, 3.25, { ...ICON, name: 'lens' });
    d.path({ d: 'M3.5 3 L20.5 21' }, { ...ICON, name: 'slash' });
    return d;
  },
  'link-out'() {
    const d = icon('link-out');
    d.path({ d: 'M18 13.5 V18.5 A2 2 0 0 1 16 20.5 H5.5 A2 2 0 0 1 3.5 18.5 V8 A2 2 0 0 1 5.5 6 H10.5' }, { ...ICON, name: 'box' });
    d.path({ d: 'M11 13 L20.5 3.5' }, { ...ICON, name: 'arrow' });
    d.path({ d: 'M14.5 3.5 H20.5 V9.5' }, { ...ICON, name: 'arrow-head' });
    return d;
  },
  chevron() {
    const d = icon('chevron');
    d.path({ d: 'M9 5.5 L15.5 12 L9 18.5' }, { ...ICON, name: 'chevron' });
    return d;
  },
  arrow() {
    const d = icon('arrow');
    d.path({ d: 'M4 12 H19.5' }, { ...ICON, name: 'shaft' });
    d.path({ d: 'M13.5 6 L19.5 12 L13.5 18' }, { ...ICON, name: 'head' });
    return d;
  },
  'phone-small'() {
    const d = icon('phone-small');
    d.rect({ x: 6, y: 2.5, width: 12, height: 19, radius: 2.5 }, { ...ICON, name: 'body' });
    d.path({ d: 'M10.5 5.5 H13.5' }, { ...ICON, name: 'speaker' });
    d.path({ d: 'M11.25 18.25 H12.75' }, { ...ICON, name: 'home' });
    return d;
  },

  // ---- plans and diagrams --------------------------------------------------------------------
  // Store plan to scale: 30 px per metre, product coordinates from omniflow src/sim/layout.ts.
  'zone-map'() {
    const S = 30, M = 30;
    const X = (x) => f(M + (x + 15) * S), Y = (z) => f(M + (z + 10) * S);
    const R = (x0, z0, x1, z1) => ({ x: X(x0), y: Y(z0), width: f((x1 - x0) * S), height: f((z1 - z0) * S) });
    const d = doc({ name: 'zone-map', width: 960, height: 660 });
    d.rect({ ...R(-15, -10, 15, 10), radius: 6 }, { fill: C.model, name: 'floor' });
    const zones = { a: [-14, -3, -1.5, 4.5], b: [0.5, -9.3, 9, -3], c: [-14, -9.5, -2, -4], d: [5, -2, 14.3, 5.2] };
    for (const [k, r] of Object.entries(zones)) {
      d.rect({ ...R(...r), radius: 4 }, { fill: C.floor, stroke: C.inkFaint, weight: 1.5, name: `zone-${k}`, data: { zone: k } });
    }
    d.rect(R(-14.5, 5.5, 14.5, 8.5), { stroke: C.inkFaint, weight: 1.5, dash: [10, 8], cap: 'round', name: 'walkway' });
    // racks (13): rails white, tables filled
    const racks = [
      ['a1', -11.6, -1.6, 2.6, 0.7, 'rail'], ['a2', -7.8, -1.6, 2.6, 0.7, 'rail'], ['a3', -4.0, -1.6, 2.6, 0.7, 'rail'],
      ['a4', -11.6, 0.9, 2.6, 0.7, 'rail'], ['a5', -7.8, 0.9, 2.6, 0.7, 'rail'], ['a6', -4.0, 0.9, 2.6, 0.7, 'rail'],
      ['a7', -10.2, 3.3, 2.2, 1.2, 'table'], ['a8', -5.4, 3.3, 2.2, 1.2, 'table'],
      ['b1', 2.4, -8.0, 2.4, 0.7, 'rail'], ['b2', 6.0, -8.0, 2.4, 0.7, 'rail'], ['b3', 2.4, -5.6, 2.4, 0.7, 'rail'],
      ['b4', 6.0, -5.6, 2.4, 0.7, 'rail'], ['b5', 4.2, -3.9, 2.2, 1.1, 'table'],
    ];
    const rackIds = racks.map(([id, x, z, w, dd, kind]) =>
      d.rect({ ...R(x - w / 2, z - dd / 2, x + w / 2, z + dd / 2), radius: 2 }, {
        fill: kind === 'rail' ? C.card : C.line, stroke: C.ink, weight: 1.5, join: 'round', name: `rack-${id}`, data: { kind },
      }));
    d.group(rackIds, { name: 'racks' });
    // eight fitting rooms along the north wall, doors to the south
    const roomIds = [];
    for (let i = 0; i < 8; i++) {
      const x0 = -13.6 + 1.35 * i;
      roomIds.push(d.rect(R(x0, -9.8, x0 + 1.35, -7.9), { fill: C.card, stroke: C.ink, weight: 1.5, join: 'round', name: `room-${i + 1}` }));
    }
    d.group(roomIds, { name: 'fitting-rooms' });
    // three counters on the east wall
    const counterIds = [-0.8, 1.4, 3.6].map((z, i) =>
      d.rect({ ...R(12.6 - 0.6, z - 0.8, 12.6 + 0.6, z + 0.8), radius: 3 }, { fill: C.ink, name: `counter-${i + 1}` }));
    d.group(counterIds, { name: 'counters' });
    // walls, with the entrance (x -13..-9) and exit (x 9..13) open in the shopfront
    d.path({ d: `M${X(-13)} ${Y(10)} H${X(-15)} V${Y(-10)} H${X(15)} V${Y(10)} H${X(13)} M${X(-9)} ${Y(10)} H${X(9)}` },
      { ...PLAN, weight: 4, name: 'walls' });
    // entrance arrow in, exit arrow out
    const ent = [d.path({ d: `M${X(-11)} ${Y(10) + 22} V${Y(8.9)}` }, { ...PLAN, weight: 3, name: 'entrance-arrow' }),
      d.path({ d: headD([X(-11), Y(8.9)], [0, -1], 11, 10) }, { ...PLAN, weight: 3, name: 'entrance-head' })];
    d.group(ent, { name: 'entrance' });
    const ex = [d.path({ d: `M${X(11)} ${Y(8.9)} V${Y(10) + 22}` }, { ...PLAN, weight: 3, name: 'exit-arrow' }),
      d.path({ d: headD([X(11), Y(10) + 22], [0, 1], 11, 10) }, { ...PLAN, weight: 3, name: 'exit-head' })];
    d.group(ex, { name: 'exit' });
    // zone letters, outlined, in clear floor beside the racks
    const letters = { a: [-7.8, 3.2], b: [8.1, -6.8], c: [-8, -5.7], d: [7.4, 1.5] };
    for (const [k, [x, z]] of Object.entries(letters)) letter(d, k.toUpperCase(), X(x), Y(z), 56, C.inkSoft, `letter-${k}`);
    return d;
  },

  // Fitting area in plan, 60 px per metre: eight rooms (doors south), the waiting lane with ten
  // shoppers, the attendant and the display. Each room carries four state layers. There is no
  // camera symbol anywhere in this file.
  'fitting-plan'() {
    const S = 60;
    const X = (x) => f(20 + (x + 14.6) * S), Y = (z) => f(20 + (z + 10.2) * S);
    const d = doc({ name: 'fitting-plan', width: 808, height: 290 });
    const W = 1.35 * S, Dp = 1.9 * S;
    const yb = Y(-9.8), yd = Y(-7.9);
    // waiting lane
    d.rect({ x: X(-13.05), y: Y(-7.1), width: f((13.05 - 3.05) * S), height: f(1.0 * S), radius: 30 }, { fill: C.floor, name: 'lane' });
    // states as a step-0 picture; the deck switches layers (see manifest.json "states")
    const step0 = ['occupied', 'occupied', 'unknown', 'occupied', 'occupied', 'unknown', 'occupied', 'occupied'];
    for (let i = 0; i < 8; i++) {
      const x0 = X(-13.6 + 1.35 * i), x1 = f(x0 + W), cx = f(x0 + W / 2), cy = f(yb + Dp / 2);
      const ly = f(yd + 18);
      const layer = (state, ids) => d.group(ids, {
        name: state, data: { state, room: String(i + 1) }, ...(step0[i] === state ? {} : { opacity: 0 }),
      });
      const parts = [];
      // occupied: curtain closed, lamp lit ink
      parts.push(layer('occupied', [
        d.path({ d: waveD(x0 + 5, x1 - 5, yd, 6, 3.2) }, { ...PLAN, weight: 2.5, name: 'curtain-closed' }),
        dot(d, cx, ly, 7, C.ink, { name: 'lamp' }),
      ]));
      // unknown (vacant or not ready, nobody has checked): hatched room, curtain half, lamp hollow
      parts.push(layer('unknown', [
        d.path({ d: hatchRectD(x0 + 4, yb + 4, x1 - 4, yd - 4, 13) }, { stroke: C.uncertain, weight: 1.5, cap: 'round', name: 'hatch' }),
        d.path({ d: waveD(x0 + 5, cx + 4, yd, 3, 3.2) }, { ...PLAN, weight: 2.5, name: 'curtain-half' }),
        ring(d, cx, ly, 6, { stroke: C.uncertain, weight: 2.5, name: 'lamp' }),
      ]));
      // check (sensors flag it for an attendant): blue outline inside the room, blue target lamp
      parts.push(layer('check', [
        d.rect({ x: f(x0 + 7), y: f(yb + 7), width: f(W - 14), height: f(Dp - 14), radius: 6 }, { stroke: C.blue, weight: 2.5, dash: [8, 6], cap: 'round', name: 'flag' }),
        d.path({ d: waveD(x0 + 5, cx + 4, yd, 3, 3.2) }, { ...PLAN, weight: 2.5, name: 'curtain-half' }),
        ring(d, cx, ly, 8.5, { stroke: C.blue, weight: 2.5, name: 'lamp' }),
        dot(d, cx, ly, 3.5, C.blue, { name: 'lamp-core' }),
      ]));
      // free (verified): curtain open and gathered west, green tick, green lamp
      parts.push(layer('free', [
        d.path({ d: waveD(x0 + 5, x0 + 21, yd, 2, 4) }, { ...PLAN, weight: 2.5, name: 'curtain-open' }),
        d.path({ d: polyD([[cx - 12, cy + 1], [cx - 3.5, cy + 9.5], [cx + 13, cy - 8]]) }, { ...PLAN, stroke: C.clear, weight: 4, name: 'tick' }),
        dot(d, cx, ly, 7, C.clear, { name: 'lamp' }),
      ]));
      // walls: back and both sides, open to the south
      parts.push(d.path({ d: `M${x0} ${yd} V${yb} H${x1} V${yd}` }, { ...PLAN, weight: 3, name: 'walls' }));
      d.group(parts, { name: `room-${i + 1}`, data: { room: String(i + 1) } });
    }
    // ten waiting shoppers, head of the line at the west end beside the attendant
    const q = [];
    for (let i = 0; i < 10; i++) q.push(dot(d, X(-12.6 + 0.95 * i), Y(-6.6), 12, C.inkSoft, { name: `queue-${i + 1}` }));
    d.group(q, { name: 'queue' });
    // attendant: the person OmniFlow asks to verify readiness, so blue; a ring round a solid core
    const att = [ring(d, X(-13.9), Y(-6.6), 15, { stroke: C.blue, weight: 3, name: 'attendant-ring' }),
      dot(d, X(-13.9), Y(-6.6), 8, C.blue, { name: 'attendant-core' })];
    d.group(att, { name: 'attendant' });
    // the availability display at the fitting-area entrance
    d.rect({ x: X(-2.4) - 14, y: Y(-6.2) - 22, width: 28, height: 44, radius: 6 }, { fill: C.blueSoft, stroke: C.ink, weight: 2.5, name: 'display' });
    return d;
  },

  // Phone frame, 360 x 720: ink body, white screen area named "screen" (16, 16, 328 x 688), and a
  // camera island the deck may hide.
  phone() {
    const d = doc({ name: 'phone', width: 360, height: 720 });
    d.rect({ x: 355, y: 168, width: 5, height: 72, radius: 2.5 }, { fill: C.inkSoft, name: 'button-power' });
    d.rect({ x: 0, y: 140, width: 5, height: 48, radius: 2.5 }, { fill: C.inkSoft, name: 'button-up' });
    d.rect({ x: 0, y: 200, width: 5, height: 48, radius: 2.5 }, { fill: C.inkSoft, name: 'button-down' });
    d.rect({ x: 3, y: 2, width: 354, height: 716, radius: 56 }, { fill: C.ink, name: 'body' });
    d.rect({ x: 16, y: 16, width: 328, height: 688, radius: 43 }, { fill: C.card, name: 'screen' });
    d.rect({ x: 136, y: 30, width: 88, height: 26, radius: 13 }, { fill: C.ink, name: 'island' });
    return d;
  },

  // Five-node loop: ring centre (450, 450), radius 360, node-1 at 12 o'clock, clockwise; the
  // motion builder's m08-loop-pulse travels the same circle. Arcs and arrowheads are separate paths.
  loop() {
    const d = doc({ name: 'loop', width: 900, height: 900 });
    const cx = 450, cy = 450, R = 360, RN = 48;
    ring(d, cx, cy, R, { stroke: C.line, weight: 2, name: 'ring' });
    const trim = ((RN + 16) / R) * (180 / Math.PI);
    const arcs = [];
    for (let k = 0; k < 5; k++) {
      const a0 = -90 + 72 * k + trim, a1 = -90 + 72 * (k + 1) - trim;
      const tip = polar(cx, cy, R, a1);
      const t = [-Math.sin(rad(a1)), Math.cos(rad(a1))];
      // pull the shaft back so its round cap hides under the head
      const shaft = d.path({ d: arcD(cx, cy, R, a0, a1 - 0.4) }, { ...PLAN, stroke: C.blue, weight: 4, name: `arc-${k + 1}` });
      const head = d.path({ d: headD(tip, t, 24, 15) }, { ...PLAN, stroke: C.blue, weight: 4, name: `arc-${k + 1}-head` });
      arcs.push(d.group([shaft, head], { name: `arc-${k + 1}-group` }));
    }
    d.group(arcs, { name: 'arcs' });
    const nodes = [];
    for (let k = 0; k < 5; k++) {
      const [x, y] = polar(cx, cy, R, -90 + 72 * k);
      nodes.push(ring(d, x, y, RN, { fill: C.card, stroke: C.ink, weight: 3, name: `node-${k + 1}`, data: { step: String(k) } }));
    }
    d.group(nodes, { name: 'nodes' });
    return d;
  },
};

// ---------------------------------------------------------------------------------------------
const only = process.argv.slice(2);
const names = only.length ? only : Object.keys(assets);
let total = 0;
for (const name of names) {
  if (!assets[name]) throw new Error(`unknown asset ${name}`);
  const d = assets[name]();
  const r = d.run({ outDir: ART, stepsDir: STEPS, exports: [`${name}.svg`], svg: SVG_OPTS });
  total += r.ms;
  console.log(`${name}: ${d.steps.length} steps, ${r.ms.toFixed(0)} ms${r.warnings.length ? `, warnings: ${r.warnings.join(' | ')}` : ''}`);
}
console.log(`built ${names.length} assets in ${total.toFixed(0)} ms`);

// Manifest: every SVG in public/art with its viewBox and named parts, plus checks that the files
// are what the deck expects (no text, no duplicate ids, no gradients).
const files = readdirSync(ART).filter((n) => n.endsWith('.svg')).sort();
const manifest = { generator: 'art/vector/build.mjs via vectorcraft-cli 0.25.3', files: [] };
const problems = [];
for (const file of files) {
  const svg = readFileSync(join(ART, file), 'utf8');
  const viewBox = /<svg[^>]*viewBox="([^"]+)"/.exec(svg)?.[1];
  const parts = [...new Set([...svg.matchAll(/data-name="([^"]+)"/g)].map((m) => m[1]).filter((n) => n !== 'Layer 1'))];
  const ids = [...svg.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) problems.push(`${file}: duplicate ids ${dup.join(', ')}`);
  if (/<text[\s>]/.test(svg)) problems.push(`${file}: contains <text>`);
  if (/Gradient/.test(svg)) problems.push(`${file}: contains a gradient`);
  const entry = { file, viewBox, parts };
  if (file === 'fitting-plan.svg') {
    entry.states = {
      layers: ['occupied', 'unknown', 'check', 'free'],
      select: '[data-name="room-N"] [data-state="<state>"]',
      default: 'Exported showing slides.ts rooms step 0 (rooms 3 and 6 unknown, the rest occupied); the other layers carry opacity="0". Show a state by setting opacity 1 on its layer and 0 on the other three.',
    };
  }
  if (file === 'loop.svg') entry.ring = { cx: 450, cy: 450, r: 360, start: '12 o\'clock (node-1)', direction: 'clockwise' };
  if (file === 'phone.svg') entry.screen = { x: 16, y: 16, width: 328, height: 688, radius: 43 };
  if (file === 'zone-map.svg') entry.scale = { pxPerMetre: 30, origin: 'store corner x -15, z -10 at (30, 30)' };
  if (file === 'fitting-plan.svg') entry.scale = { pxPerMetre: 60, origin: 'x -14.6, z -10.2 at (20, 20)' };
  manifest.files.push(entry);
}
writeFileSync(join(ART, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`manifest: ${files.length} files`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
