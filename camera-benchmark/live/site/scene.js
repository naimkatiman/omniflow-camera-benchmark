// The bench: a phone, a relay mast and a supervisor screen on a white base, drawn as a small orthographic 3D
// scene in SVG. Every face is flat, so each one is an affine map of a 2D drawing: vector-sharp at any angle and
// cheap enough to leave the sender's timing alone. Nothing here moves unless the page tells it a sample moved.

const NS = 'http://www.w3.org/2000/svg';
const DEG = Math.PI / 180;
const DASH = '–';
const HOME = { yaw: 15, pitch: 33 };
// A narrow screen looks from lower down: the base takes less height and the devices more.
const HOME_NARROW = { yaw: 13, pitch: 25 };
const LIMIT = { yaw: [-16, 44], pitch: [20, 58] };
const LIGHT = [0.36, 0.3];

function node(tag, attributes, parent) {
  const element = document.createElementNS(NS, tag);
  for (const key in attributes) element.setAttribute(key, attributes[key]);
  if (parent) parent.appendChild(element);
  return element;
}
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const clamp = (value, [low, high]) => Math.min(high, Math.max(low, value));
const round = value => Math.round(value * 10) / 10;

// A plate is a rounded rectangle in space: centre c, unit axes u (width) and v (height).
function plate(c, u, v, w, h, r) {
  return { c, u, v, w, h, r: Math.min(r, w / 2, h / 2) };
}
function outline(p, shift) {
  const points = [];
  const hw = p.w / 2 - p.r;
  const hh = p.h / 2 - p.r;
  const steps = p.r > 0 ? 6 : 0;
  for (const [cx, cy, start] of [[hw, hh, 0], [-hw, hh, 90], [-hw, -hh, 180], [hw, -hh, 270]]) {
    for (let i = 0; i <= steps; i++) {
      const angle = (start + (steps ? 90 * i / steps : 0)) * DEG;
      const x = cx + p.r * Math.cos(angle);
      const y = cy + p.r * Math.sin(angle);
      const point = [p.c[0] + p.u[0] * x + p.v[0] * y, p.c[1] + p.u[1] * x + p.v[1] * y, p.c[2] + p.u[2] * x + p.v[2] * y];
      points.push(shift ? add(point, shift) : point);
    }
  }
  return points;
}
const at = (p, x, y) => add(p.c, add(scale(p.u, x * p.w / 2), scale(p.v, y * p.h / 2)));
function hull(points) {
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => {
    const chain = [];
    for (const point of list) {
      while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], point) <= 0) chain.pop();
      chain.push(point);
    }
    chain.pop();
    return chain;
  };
  return half(sorted).concat(half(sorted.reverse()));
}
const pathOf = (points, closed = true) => points.map((p, i) => (i ? 'L' : 'M') + round(p[0]) + ' ' + round(p[1])).join('') + (closed ? 'Z' : '');

// A standing device: its face looks toward the front, turned by yaw and leaning back by tilt.
function standing(base, w, h, r, yaw, tilt) {
  const a = yaw * DEG;
  const t = tilt * DEG;
  const u = [Math.cos(a), Math.sin(a), 0];
  const v = [-Math.sin(a) * Math.sin(t), Math.cos(a) * Math.sin(t), Math.cos(t)];
  const normal = [Math.sin(a) * Math.cos(t), -Math.cos(a) * Math.cos(t), Math.sin(t)];
  return { face: plate(add(base, scale(v, h / 2)), u, v, w, h, r), normal };
}
const flat = (x, y, z, w, h, r) => plate([x, y, z], [1, 0, 0], [0, 1, 0], w, h, r);

const SLAB = flat(0, 0, 0, 128, 72, 11);
const FLOOR = flat(0, 0, 0, 114, 58, 6);
const PAD = { phone: flat(-38, -8, 0, 30, 24, 5), monitor: flat(27, 5, 0, 58, 30, 5) };
const BAND = flat(-12.5, -6, 0, 21, 8, 0);
const PHONE = standing([-38, -7, 2.2], 17, 35, 2.7, 8, 13);
const PHONE_SCREEN = plate(PHONE.face.c, PHONE.face.u, PHONE.face.v, 15.4, 33.4, 2);
const DOCK = flat(-38, -4.6, 0, 13, 9, 3);
const MONITOR = standing([27, 6, 8.5], 52, 31, 2.1, -9, 6);
const MONITOR_SCREEN = plate(MONITOR.face.c, MONITOR.face.u, MONITOR.face.v, 49.8, 28.8, 1.3);
const NECK = standing([27.3, 7.4, 0.9], 5, 14, 0.6, -9, 6);
const FOOT = flat(27, 7, 0, 22, 13, 3.5);
const MAST = { x: -7, y: 20, top: 37 };
const MAST_FOOT = flat(MAST.x, MAST.y, 0, 7.4, 7.4, 3.7);
const PUCK = flat(MAST.x, MAST.y, MAST.top, 6.4, 6.4, 3.2);
const RING = flat(MAST.x, MAST.y, MAST.top + 1.3, 3.6, 3.6, 1.8);
const THICK = { slab: [0, 0, -5.5], phone: scale(PHONE.normal, -1.5), monitor: scale(MONITOR.normal, -1.8), dock: [0, 0, 2.4], foot: [0, 0, 0.9], mastFoot: [0, 0, 0.8], puck: [0, 0, 1.3] };

// Where the link leaves each device and where each call-out points.
const PORT = { phone: at(PHONE.face, 0.42, 1), monitor: at(MONITOR.face, -0.62, 1), relay: [MAST.x, MAST.y, MAST.top + 1.3] };
const TAG = { phone: at(PHONE.face, -0.25, 1), monitor: at(MONITOR.face, 0.3, 1), relay: [MAST.x, MAST.y, MAST.top + 1.6] };
function arc(from, to, rise) {
  const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, Math.max(from[2], to[2]) + rise];
  const points = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    points.push(add(add(scale(from, (1 - t) * (1 - t)), scale(mid, 2 * (1 - t) * t)), scale(to, t * t)));
  }
  return points;
}
const LINK = { a: arc(PORT.phone, PORT.relay, 9), b: arc(PORT.relay, PORT.monitor, 8) };

// The five state shapes of the shell, at 16 units, for the supervisor screen.
export const GLYPH = {
  clear: '<circle cx="8" cy="8" r="7" fill="#1E9E6A"/><path d="M4.7 8.2l2.3 2.2 4.3-4.7" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  spilling: '<path d="M8 1.6L14.4 8 8 14.4 1.6 8z" fill="#F26A1B" stroke="#F26A1B" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.4 8h5.2M8.4 5.8L10.6 8l-2.2 2.2" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  blocked: '<path d="M5.1 1h5.8L15 5.1v5.8L10.9 15H5.1L1 10.9V5.1z" fill="#E5352B"/><rect x="4.2" y="6.7" width="7.6" height="2.6" rx="1" fill="#FFFFFF"/>',
  uncertain: '<circle cx="8" cy="8" r="7" fill="#FFFFFF"/><circle cx="8" cy="8" r="6.4" fill="url(#s-hatch)" stroke="#8A93A0" stroke-width="1.2"/><path d="M6.1 6.3a2 2 0 113.1 1.6c-.7.5-1.2.9-1.2 1.7" fill="none" stroke="#14171C" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.9" r="0.95" fill="#14171C"/>',
};

// The little floor both screens show: a checkout with its counter and queue, and the passage beside it.
function miniPlan(parent, layout) {
  const group = node('g', { class: 's-plan' }, parent);
  const zones = {};
  for (const name of ['queue', 'passage']) {
    const z = layout[name];
    const zone = node('g', { class: 's-zone s-zone--' + name }, group);
    node('rect', { class: 's-zone__floor', x: z.x, y: z.y, width: z.w, height: z.h, rx: z.r }, zone);
    node('rect', { class: 's-zone__hatch', x: z.x, y: z.y, width: z.w, height: z.h, rx: z.r, fill: 'url(#s-hatch-red)' }, zone);
    if (z.counter) node('rect', { class: 's-counter', x: z.counter[0], y: z.counter[1], width: z.counter[2], height: z.counter[3], rx: z.counter[4] }, zone);
    for (const [x, y, turn] of z.chevrons || []) {
      node('path', { class: 's-chevron', d: 'M-5 -6L3 0L-5 6', transform: 'translate(' + x + ' ' + y + ') rotate(' + turn + ')' }, zone);
    }
    node('rect', { class: 's-zone__edge', x: z.x, y: z.y, width: z.w, height: z.h, rx: z.r }, zone);
    const pawns = z.slots.map(([x, y]) => {
      const slot = node('g', { transform: 'translate(' + x + ' ' + y + ')' }, zone);
      // A figure as the twin draws them: a rounded body, a round head, and a disc under the feet when it matters.
      const pawn = node('g', { class: 's-pawn' }, slot);
      const r = z.pawn;
      const w = round(r * 0.72);
      node('ellipse', { class: 's-pawn__disc', cy: round(r * 1.3), rx: round(r * 1.4), ry: round(r * 0.58) }, pawn);
      node('path', { class: 's-pawn__body', d: 'M' + -w + ' ' + round(r * 1.3) + 'V' + round(r * 0.45) + 'A' + w + ' ' + w + ' 0 0 1 ' + w + ' ' + round(r * 0.45) + 'V' + round(r * 1.3) + 'Z' }, pawn);
      node('circle', { class: 's-pawn__body', cy: round(-r * 0.95), r: round(r * 0.54) }, pawn);
      return pawn;
    });
    const number = node('text', { class: 's-num', x: z.num[0], y: z.num[1], 'text-anchor': 'end', 'font-size': z.num[2] }, zone);
    zones[name] = { zone, pawns, number };
  }
  return count => {
    for (const name of ['queue', 'passage']) {
      const value = count ? count[name] : null;
      const text = value === null || value === undefined ? DASH : String(value);
      if (zones[name].number.textContent !== text) zones[name].number.textContent = text;
      zones[name].pawns.forEach((pawn, i) => pawn.classList.toggle('is-on', i < (value || 0)));
    }
  };
}
const PHONE_PLAN = {
  queue: { x: 20, y: 34, w: 130, h: 158, r: 13, counter: [34, 46, 62, 15, 4], pawn: 7.6, num: [138, 86, 38],
    slots: [[46, 86], [72, 86], [46, 112], [72, 112], [46, 138], [72, 138], [46, 164], [72, 164]] },
  passage: { x: 20, y: 202, w: 130, h: 92, r: 13, pawn: 7.6, num: [138, 240, 38], chevrons: [[112, 276, 0], [124, 276, 0], [136, 276, 0]],
    slots: [[44, 226], [70, 226], [44, 258], [70, 258]] },
};
const MONITOR_PLAN = {
  queue: { x: 26, y: 60, w: 282, h: 224, r: 15, counter: [40, 80, 17, 116, 5], pawn: 13, num: [292, 268, 56],
    slots: [[94, 106], [94, 164], [140, 106], [140, 164], [186, 106], [186, 164], [232, 106], [232, 164]] },
  passage: { x: 320, y: 60, w: 174, h: 224, r: 15, pawn: 13, num: [478, 268, 56], chevrons: [[346, 264, -90], [346, 244, -90], [346, 224, -90]],
    slots: [[380, 106], [434, 106], [380, 164], [434, 164]] },
};

export function createScene(host, calls) {
  const svg = node('svg', { class: 't-scene__svg', 'aria-hidden': 'true', focusable: 'false' });
  host.prepend(svg);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const defs = node('defs', {}, svg);
  const soft = node('feGaussianBlur', {}, node('filter', { id: 's-soft', x: '-40%', y: '-40%', width: '180%', height: '180%' }, defs));
  const wide = node('feGaussianBlur', {}, node('filter', { id: 's-wide', x: '-40%', y: '-60%', width: '180%', height: '220%' }, defs));
  // Hatches: the uncertain grey over a stale screen, the same on paper for a device nobody has seen, and blocked red.
  for (const id of ['s-hatch', 's-ghost-fill', 's-hatch-red']) {
    const pattern = node('pattern', { id, class: id, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    node('rect', { class: 's-hatch__ground', width: 7, height: 7 }, pattern);
    node('rect', { class: 's-hatch__line', width: 2.4, height: 7 }, pattern);
  }

  const ground = node('g', { class: 's-ground' }, svg);
  const el = {
    slabShadow: node('path', { class: 's-shadow s-shadow--table', filter: 'url(#s-wide)' }, ground),
    slabSide: node('path', { class: 's-slab-side' }, ground),
    slabTop: node('path', { class: 's-slab-top' }, ground),
    floor: node('path', { class: 's-floor' }, ground),
    joints: node('path', { class: 's-joints' }, ground),
    band: node('path', { class: 's-band' }, ground),
    chevrons: node('path', { class: 's-floor-chevrons' }, ground),
    padPhone: node('path', { class: 's-pad', 'data-for': 'phone' }, ground),
    padMonitor: node('path', { class: 's-pad', 'data-for': 'monitor' }, ground),
  };
  const shadows = node('g', { class: 's-shadows' }, svg);
  el.shadePhone = node('path', { class: 's-shadow', 'data-for': 'phone', filter: 'url(#s-soft)' }, shadows);
  el.shadeMonitor = node('path', { class: 's-shadow', 'data-for': 'monitor', filter: 'url(#s-soft)' }, shadows);
  el.shadeRelay = node('path', { class: 's-shadow', 'data-for': 'relay', filter: 'url(#s-soft)' }, shadows);
  el.shadeStem = node('path', { class: 's-shadow-line', filter: 'url(#s-soft)' }, shadows);
  const objects = node('g', { class: 's-objects' }, svg);

  const phone = node('g', { class: 's-obj', 'data-obj': 'phone' }, objects);
  el.dockSide = node('path', { class: 's-white-side' }, phone);
  el.dockTop = node('path', { class: 's-white-top' }, phone);
  el.phoneGhost = node('path', { class: 's-ghost', fill: 'url(#s-ghost-fill)' }, phone);
  el.phoneSide = node('path', { class: 's-ink-side' }, phone);
  el.phoneBody = node('path', { class: 's-ink-face' }, phone);
  el.phoneScreen = node('path', { class: 's-screen' }, phone);
  el.phoneFace = node('g', { class: 's-face' }, phone);
  node('rect', { class: 's-notch', x: 64, y: 13, width: 42, height: 9, rx: 4.5 }, el.phoneFace);
  const drawPhone = miniPlan(el.phoneFace, PHONE_PLAN);
  const ticks = node('g', { class: 's-ticks' }, el.phoneFace);
  el.phoneVeil = node('rect', { class: 's-veil', x: 8, y: 8, width: 154, height: 334, rx: 20, fill: 'url(#s-hatch)' }, el.phoneFace);

  const relay = node('g', { class: 's-obj', 'data-obj': 'relay' }, objects);
  el.mastFootSide = node('path', { class: 's-white-side' }, relay);
  el.mastFootTop = node('path', { class: 's-white-top' }, relay);
  el.stem = node('path', { class: 's-stem' }, relay);
  el.puckSide = node('path', { class: 's-white-side' }, relay);
  el.puckTop = node('path', { class: 's-white-top' }, relay);
  el.ring = node('path', { class: 's-ring' }, relay);

  const monitor = node('g', { class: 's-obj', 'data-obj': 'monitor' }, objects);
  el.footSide = node('path', { class: 's-white-side' }, monitor);
  el.footTop = node('path', { class: 's-white-top' }, monitor);
  el.neck = node('path', { class: 's-neck' }, monitor);
  el.monitorGhost = node('path', { class: 's-ghost', fill: 'url(#s-ghost-fill)' }, monitor);
  el.monitorSide = node('path', { class: 's-ink-side' }, monitor);
  el.monitorBody = node('path', { class: 's-ink-face' }, monitor);
  el.monitorScreen = node('path', { class: 's-screen' }, monitor);
  el.monitorFace = node('g', { class: 's-face' }, monitor);
  const mark = node('g', { transform: 'translate(27 23)' }, el.monitorFace);
  node('rect', { class: 's-mark', width: 24, height: 24, rx: 7.5 }, mark);
  node('circle', { class: 's-mark__ring', cx: 12, cy: 12, r: 6.2 }, mark);
  node('rect', { class: 's-bar', x: 62, y: 29, width: 96, height: 12, rx: 6 }, el.monitorFace);
  const glyph = node('g', { class: 's-glyph', transform: 'translate(458 23) scale(1.6)' }, el.monitorFace);
  const drawMonitor = miniPlan(el.monitorFace, MONITOR_PLAN);
  el.monitorVeil = node('rect', { class: 's-veil', x: 11, y: 11, width: 498, height: 288, rx: 13, fill: 'url(#s-hatch)' }, el.monitorFace);

  const links = node('g', { class: 's-links' }, svg);
  el.linkA = node('path', { class: 's-link', 'data-seg': 'a', pathLength: 100 }, links);
  el.linkB = node('path', { class: 's-link', 'data-seg': 'b', pathLength: 100 }, links);
  // Moving marks and leaders live in their own layer, so a pulse repaints a few strokes and never the bench.
  const overlay = node('svg', { class: 't-scene__svg t-scene__fx', 'aria-hidden': 'true', focusable: 'false' });
  svg.after(overlay);
  const pulses = node('g', { class: 's-pulses' }, overlay);
  const leaders = node('g', { class: 's-leaders' }, overlay);
  const lead = {};
  for (const name of ['phone', 'relay', 'monitor']) {
    lead[name] = { line: node('path', { class: 's-leader' }, leaders), dot: node('circle', { class: 's-anchor', r: 3.5 }, leaders) };
  }

  const cam = { yaw: HOME.yaw, pitch: HOME.pitch, scale: 6, ox: 0, oy: 0 };
  const goal = { yaw: HOME.yaw, pitch: HOME.pitch };
  let free = null;
  let tween = null;
  let frame = 0;
  let state = {};
  const livePulses = new Set();

  let cy, sy, cp, sp;
  const project = p => {
    const xr = p[0] * cy - p[1] * sy;
    const yr = p[0] * sy + p[1] * cy;
    return [cam.ox + cam.scale * xr, cam.oy - cam.scale * (yr * sp + p[2] * cp)];
  };
  const depth = p => (p[0] * sy + p[1] * cy) * cp - p[2] * sp;
  const flatPath = (p, shift) => pathOf(outline(p, shift).map(project));
  const sweep = (p, thickness) => pathOf(hull(outline(p).concat(outline(p, thickness)).map(project)));
  const shadow = (points, spread) => pathOf(hull(points.map(p => project([p[0] + LIGHT[0] * p[2] + spread, p[1] + LIGHT[1] * p[2], 0]))));
  const matrix = (p, k) => {
    const o = project(add(p.c, add(scale(p.u, -p.w / 2), scale(p.v, p.h / 2))));
    const x = project(add(p.c, add(scale(p.u, -p.w / 2 + k), scale(p.v, p.h / 2))));
    const y = project(add(p.c, add(scale(p.u, -p.w / 2), scale(p.v, p.h / 2 - k))));
    return 'matrix(' + [x[0] - o[0], x[1] - o[1], y[0] - o[0], y[1] - o[1], o[0], o[1]].map(n => Math.round(n * 1000) / 1000).join(' ') + ')';
  };

  function draw() {
    frame = 0;
    cy = Math.cos(cam.yaw * DEG);
    sy = Math.sin(cam.yaw * DEG);
    cp = Math.cos(cam.pitch * DEG);
    sp = Math.sin(cam.pitch * DEG);
    const s = cam.scale;
    soft.setAttribute('stdDeviation', round(s * 0.55));
    wide.setAttribute('stdDeviation', round(s * 1.9));
    svg.style.setProperty('--u', round(s) + 'px');

    el.slabShadow.setAttribute('d', pathOf(outline(SLAB, [1.5, -2.5, -5.5]).map(project)));
    el.slabSide.setAttribute('d', sweep(SLAB, THICK.slab));
    el.slabTop.setAttribute('d', flatPath(SLAB));
    el.floor.setAttribute('d', flatPath(FLOOR));
    let joints = '';
    for (let x = -50; x <= 50; x += 10) joints += pathOf([project([x, -29, 0]), project([x, 29, 0])], false);
    for (let y = -20; y <= 20; y += 10) joints += pathOf([project([-57, y, 0]), project([57, y, 0])], false);
    el.joints.setAttribute('d', joints);
    el.band.setAttribute('d', flatPath(BAND));
    let chevrons = '';
    for (const x of [-18, -14.5, -11, -7.5]) chevrons += pathOf([project([x - 1, -7.6, 0]), project([x + 0.6, -6, 0]), project([x - 1, -4.4, 0])], false);
    el.chevrons.setAttribute('d', chevrons);
    el.padPhone.setAttribute('d', flatPath(PAD.phone));
    el.padMonitor.setAttribute('d', flatPath(PAD.monitor));

    el.shadePhone.setAttribute('d', shadow(outline(PHONE.face).concat(outline(DOCK)), 0.4));
    el.shadeMonitor.setAttribute('d', shadow(outline(MONITOR.face).concat(outline(FOOT)), 0.4));
    el.shadeRelay.setAttribute('d', shadow(outline(MAST_FOOT), 0.3) + shadow(outline(PUCK), 0));
    el.shadeStem.setAttribute('d', pathOf([project([MAST.x, MAST.y, 0]), project([MAST.x + LIGHT[0] * MAST.top, MAST.y + LIGHT[1] * MAST.top, 0])], false));

    el.dockSide.setAttribute('d', sweep(DOCK, THICK.dock));
    el.dockTop.setAttribute('d', flatPath(DOCK, THICK.dock));
    el.phoneGhost.setAttribute('d', flatPath(PHONE.face));
    el.phoneSide.setAttribute('d', sweep(PHONE.face, THICK.phone));
    el.phoneBody.setAttribute('d', flatPath(PHONE.face));
    el.phoneScreen.setAttribute('d', flatPath(PHONE_SCREEN));
    el.phoneFace.setAttribute('transform', matrix(PHONE.face, 0.1));

    el.mastFootSide.setAttribute('d', sweep(MAST_FOOT, THICK.mastFoot));
    el.mastFootTop.setAttribute('d', flatPath(MAST_FOOT, THICK.mastFoot));
    el.stem.setAttribute('d', pathOf([project([MAST.x, MAST.y, 0.8]), project([MAST.x, MAST.y, MAST.top])], false));
    el.puckSide.setAttribute('d', sweep(PUCK, THICK.puck));
    el.puckTop.setAttribute('d', flatPath(PUCK, THICK.puck));
    el.ring.setAttribute('d', flatPath(RING));

    el.footSide.setAttribute('d', sweep(FOOT, THICK.foot));
    el.footTop.setAttribute('d', flatPath(FOOT, THICK.foot));
    el.neck.setAttribute('d', sweep(NECK.face, scale(NECK.normal, -1)));
    el.monitorGhost.setAttribute('d', flatPath(MONITOR.face));
    el.monitorSide.setAttribute('d', sweep(MONITOR.face, THICK.monitor));
    el.monitorBody.setAttribute('d', flatPath(MONITOR.face));
    el.monitorScreen.setAttribute('d', flatPath(MONITOR_SCREEN));
    el.monitorFace.setAttribute('transform', matrix(MONITOR.face, 0.1));

    // Far things first.
    [[phone, PHONE.face.c], [relay, [MAST.x, MAST.y, 0]], [monitor, MONITOR.face.c]]
      .sort((a, b) => depth(b[1]) - depth(a[1])).forEach(([group]) => objects.appendChild(group));

    const a = pathOf(LINK.a.map(project), false);
    const b = pathOf(LINK.b.map(project), false);
    el.linkA.setAttribute('d', a);
    el.linkB.setAttribute('d', b);
    for (const pulse of livePulses) pulse.setAttribute('d', pulse.dataset.seg === 'a' ? a : b);

    place();
  }
  let tagging = 0;
  function place() {
    tagging = 0;
    // Call-outs sit above their anchors. On a narrow bench the relay's rides higher, and any two that still touch
    // are pushed apart; the leader follows.
    const width = host.clientWidth;
    const narrow = width < 620;
    const tags = ['phone', 'relay', 'monitor'].map(name => {
      const anchor = project(TAG[name]);
      return { name, anchor, x: anchor[0], y: anchor[1] - (name === 'relay' ? (narrow ? 62 : 30) : 34), half: calls[name].firstElementChild.offsetWidth / 2 };
    });
    const keep = tag => { tag.x = clamp(tag.x, [tag.half + 6, Math.max(tag.half + 6, width - tag.half - 6)]); };
    tags.forEach(keep);
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < tags.length; i++) {
        for (let j = i + 1; j < tags.length; j++) {
          const a = tags[i], b = tags[j];
          const overlap = a.half + b.half + 8 - Math.abs(a.x - b.x);
          if (overlap <= 0 || Math.abs(a.y - b.y) > 40) continue;
          const push = (a.x <= b.x ? -1 : 1) * overlap / 2;
          a.x += push;
          b.x -= push;
          keep(a);
          keep(b);
        }
      }
    }
    for (const tag of tags) {
      calls[tag.name].style.translate = round(tag.x) + 'px ' + round(tag.y) + 'px';
      lead[tag.name].line.setAttribute('d', pathOf([[tag.anchor[0], tag.anchor[1] - 3.5], [tag.x, tag.y]], false));
      lead[tag.name].dot.setAttribute('cx', round(tag.anchor[0]));
      lead[tag.name].dot.setAttribute('cy', round(tag.anchor[1]));
    }
  }
  // A change of state moves nothing on the bench; only the call-outs may have changed width.
  const retag = () => { if (!frame && !tagging) tagging = requestAnimationFrame(place); };
  const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };

  // Place the home view so the whole bench, call-outs included, sits centred in the free part of the page.
  const home = () => ((free ? free.w : host.clientWidth) < 620 ? HOME_NARROW : HOME);
  function target() {
    const box = free || { x: 0, y: 0, w: host.clientWidth, h: host.clientHeight };
    const yaw = home().yaw * DEG;
    const pitch = home().pitch * DEG;
    const flatten = p => [p[0] * Math.cos(yaw) - p[1] * Math.sin(yaw), -((p[0] * Math.sin(yaw) + p[1] * Math.cos(yaw)) * Math.sin(pitch) + p[2] * Math.cos(pitch))];
    // A narrow screen frames the devices and lets the base run off both sides, so the devices stay large enough to read.
    const narrow = box.w < 620;
    const devices = outline(PHONE.face).concat(outline(MONITOR.face), [[MAST.x, MAST.y, MAST.top + 2]]);
    const base = outline(SLAB).concat(outline(SLAB, THICK.slab));
    const xs = (narrow ? devices.concat(outline(PAD.phone), outline(PAD.monitor)) : devices.concat(base)).map(flatten).map(p => p[0]);
    const ys = devices.concat(base).map(flatten).map(p => p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    const padX = narrow ? 12 : 28;
    const padTop = narrow ? 104 : 84;
    const padBottom = narrow ? 14 : 22;
    const size = clamp(Math.min((box.w - padX * 2) / (right - left), (box.h - padTop - padBottom) / (bottom - top)), [1.2, 9.6]);
    return {
      scale: size,
      ox: box.x + box.w / 2 - (left + right) / 2 * size,
      oy: box.y + padTop + (box.h - padTop - padBottom) / 2 - (top + bottom) / 2 * size,
    };
  }
  function glide(to, duration) {
    cancelAnimationFrame(tween);
    if (still.matches || !duration) {
      Object.assign(cam, to);
      return draw();
    }
    const from = { ...cam };
    const started = performance.now();
    const step = now => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      for (const key in to) cam[key] = from[key] + (to[key] - from[key]) * eased;
      draw();
      if (t < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  }

  // Drag to look around. A touch drag turns the bench sideways only, so the page still scrolls.
  let drag = null;
  host.addEventListener('pointerdown', event => {
    if (event.button || event.target.closest('button, a')) return;
    drag = { x: event.clientX, y: event.clientY, yaw: cam.yaw, pitch: cam.pitch, touch: event.pointerType === 'touch' };
    cancelAnimationFrame(tween);
    host.setPointerCapture(event.pointerId);
    host.classList.add('is-turning');
  });
  host.addEventListener('pointermove', event => {
    if (!drag) return;
    goal.yaw = cam.yaw = clamp(drag.yaw - (event.clientX - drag.x) * 0.22, LIMIT.yaw);
    if (!drag.touch) goal.pitch = cam.pitch = clamp(drag.pitch + (event.clientY - drag.y) * 0.16, LIMIT.pitch);
    redraw();
  });
  const release = () => { drag = null; host.classList.remove('is-turning'); };
  host.addEventListener('pointerup', release);
  host.addEventListener('pointercancel', release);
  new ResizeObserver(() => { if (!drag) glide({ ...goal, ...target() }, 0); }).observe(host);

  function apply(next) {
    state = { ...state, ...next };
    host.dataset.phone = state.phone || 'ghost';
    host.dataset.monitor = state.monitor || 'ghost';
    host.dataset.relay = state.relay || 'ghost';
    host.dataset.linkA = state.linkA || 'none';
    host.dataset.linkB = state.linkB || 'none';
    host.dataset.self = state.self || 'none';
    host.dataset.level = state.level || 'idle';
    drawPhone(state.phone === 'live' ? state.phoneCounts || {} : null);
    drawMonitor(state.monitor === 'live' ? state.monitorCounts || {} : null);
    const shape = GLYPH[state.level] || '';
    if (glyph.dataset.level !== (state.level || '')) {
      glyph.dataset.level = state.level || '';
      glyph.innerHTML = shape;
    }
    const progress = state.progress;
    const total = progress ? progress.total : 0;
    if (ticks.childElementCount !== total) {
      ticks.replaceChildren();
      for (let i = 0; i < total; i++) node('rect', { class: 's-tick', x: round(20 + i * 130 / total), y: 306, width: round(130 / total - 2.4), height: 12, rx: 2.5 }, ticks);
    }
    Array.from(ticks.children).forEach((tick, i) => tick.classList.toggle('is-done', i < (progress ? progress.done : 0)));
    retag();
  }

  // One travelling mark per real sample or decision. Hops: 'a' phone to relay, 'b' relay to screen, '-b' back.
  function pulse(hops) {
    if (still.matches || document.hidden) return;
    hops.forEach((hop, i) => {
      const seg = hop.replace('-', '');
      const source = seg === 'a' ? el.linkA : el.linkB;
      const mark = node('path', { class: 's-pulse' + (hop.startsWith('-') ? ' s-pulse--back' : ''), 'data-seg': seg, pathLength: 100, d: source.getAttribute('d') || '' }, pulses);
      mark.style.animationDelay = i * 360 + 'ms';
      livePulses.add(mark);
      mark.addEventListener('animationend', () => { livePulses.delete(mark); mark.remove(); });
    });
    el.ring.animate([{ strokeWidth: '1px' }, { strokeWidth: '5px', offset: 0.4 }, { strokeWidth: '1px' }],
      { duration: 520, delay: hops[0] === 'a' ? 300 : 0, easing: 'ease-out' });
  }

  return {
    set: apply,
    pulse,
    fit(box, animate) {
      free = box;
      glide({ ...goal, ...target() }, animate ? 700 : 0);
    },
    orbit(yaw, pitch) {
      goal.yaw = clamp(goal.yaw + yaw, LIMIT.yaw);
      goal.pitch = clamp(goal.pitch + pitch, LIMIT.pitch);
      glide({ ...goal }, 260);
    },
    reset() {
      Object.assign(goal, home());
      glide({ ...goal, ...target() }, 700);
    },
    enter() {
      Object.assign(goal, home());
      if (still.matches) return glide({ ...goal, ...target() }, 0);
      Object.assign(cam, { yaw: goal.yaw - 9, pitch: goal.pitch + 13 });
      glide({ ...goal, ...target() }, 1200);
    },
  };
}
