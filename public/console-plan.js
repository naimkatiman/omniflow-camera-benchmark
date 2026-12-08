/*
 * The concourse as a scale model on a studio table, drawn in SVG from one orthographic camera.
 * Flat things lie in a group whose matrix is the camera, measured in centimetres. Standing things are
 * projected point by point and painted from far to near. No library and no WebGL: a few hundred shapes a frame.
 * World: x runs east, y runs south towards the viewer, z is up, all in metres.
 */

const CM = 100;
const LIGHT = [0.5, -0.32];

export const FLOOR = { w: 24, d: 14 };
export const BAND = { y0: 8.4, y1: 12.2 };
export const ZONES = {
  entrance: { x0: 0.3, x1: 7.9, y0: 8.6, y1: 12 },
  passage: { x0: 7.9, x1: 12.1, y0: 8.6, y1: 12 },
  checkout: { x0: 12, x1: 18.4, y0: 5.4, y1: 7.4 },
};
/* Where the line stands, head first: five in the queue zone, three across the passage, the rest at the entrance. */
export const SLOTS = [
  [17.6, 6.4], [16.4, 6.4], [15.2, 6.4], [14, 6.4], [12.8, 6.4],
  [11.2, 9.2], [10, 9.9], [8.7, 10.3],
  [6.8, 10.3], [5.6, 10.3], [4.4, 10.3], [3.2, 10.3], [2, 10.3],
  [1.6, 9.3], [2.8, 9.3], [4, 9.3], [5.2, 9.3], [6.4, 9.3],
  [6.8, 11.3], [5.6, 11.3], [4.4, 11.3], [3.2, 11.3], [2, 11.3], [0.9, 11.3],
];
export const DOOR = [-1.1, 10.3];
export const EXIT = [25.3, 10.3];
export const STAFF_DOOR = [22.9, 1];
export const TILLS = [
  { x0: 16.6, x1: 18.6, y0: 3.6, y1: 4.5, spot: [17.6, 5.1], staff: [17.6, 3], lamp: [18.95, 4.05] },
  { x0: 19.4, x1: 21.4, y0: 3.6, y1: 4.5, spot: [20.4, 5.1], staff: [20.4, 3], lamp: [21.75, 4.05] },
];
/* Where the overlays hang: a point on the model, and for a pill that sits on the floor, its centre. */
export const PINS = {
  checkout: { at: [12, 6.4, 0], pill: [9.6, 5.5, 0] },
  passage: { at: [10, 12, 0], edge: [10, 14.75, -0.45] },
  entrance: { at: [4, 12, 0], edge: [4, 14.75, -0.45] },
  lane2: { at: [20.4, 4.5, 0.95], pill: [21, 7, 0] },
};
export const VIEWS = {
  tilt: { yaw: 0.24, pitch: 0.96 },
  plan: { yaw: 0, pitch: Math.PI / 2 },
};
export const LIMITS = { yaw: 0.72, pitchMin: 0.5, pitchMax: Math.PI / 2 };

const SLAB = { pad: 0.75, radius: 1.1, drop: 0.45 };
const WALL = { t: 0.18, tall: 1.3, low: 0.32 };
const TONES = ['#14171C', '#2B313B', '#3F4753', '#5B6472', '#788290', '#C9CED6', '#6B1329', '#4A4034'];
const HEADS = ['#14171C', '#2B313B', '#3F4753', '#6B5A4A', '#4A4034', '#5B6472', '#14171C'];

const STALLS = [{ x0: 1.4, x1: 5.4 }, { x0: 6.6, x1: 10.6 }];
const GOODS = ['gold', 'stone', 'raya', 'maroon', 'stone', 'gold'];
const PLANTERS = [[12.5, 13.1], [19.5, 13.1], [22.8, 13.1]];
const BENCH = { x0: 15, x1: 17, y0: 12.95, y1: 13.4, z1: 0.42 };
const POSTS = { south: [12, 14.13, 16.27, 18.4], north: [12, 14.13, 16.27], ys: 7.4, yn: 5.4, h: 0.95 };
const SENSOR = { x: 11.5, y: 4.9, h: 2.6 };
const MAST = { x: 23.5, y: 0.6, h: 3.1 };
const BUNTING = { x0: 0.5, x1: 23.5, y: 0.09, h: 2.5, count: 9 };

/* Points whose projection must stay inside the frame: the slab, and the height of what stands on it. */
const ENVELOPE = [];
for (const x of [-SLAB.pad, FLOOR.w + SLAB.pad]) {
  for (const y of [-SLAB.pad, FLOOR.d + SLAB.pad]) ENVELOPE.push([x, y, -SLAB.drop], [x, y, 0]);
}
ENVELOPE.push([0, 0, 2.7], [FLOOR.w, 0, 3.2], [0, FLOOR.d, 1.7], [FLOOR.w, FLOOR.d, 1.7]);

const n1 = (v) => Math.round(v * 10) / 10;
const pts = (list) => list.map((p) => n1(p[0]) + ',' + n1(p[1])).join(' ');
const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** One orthographic camera fitted to a rectangle of the screen. */
export function makeCamera(view, rect) {
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
  const ux = (x, y) => x * cy - y * sy;
  const uy = (x, y, z) => (x * sy + y * cy) * sp - z * cp;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y, z] of ENVELOPE) {
    const a = ux(x, y), b = uy(x, y, z);
    if (a < x0) x0 = a;
    if (a > x1) x1 = a;
    if (b < y0) y0 = b;
    if (b > y1) y1 = b;
  }
  const s = Math.min(rect.w / (x1 - x0), rect.h / (y1 - y0)) * (view.zoom || 1);
  const focus = view.focus || 0;
  const mx = (x0 + x1) / 2 + (ux(view.tx || 0, view.ty || 0) - (x0 + x1) / 2) * focus;
  const my = (y0 + y1) / 2 + (uy(view.tx || 0, view.ty || 0, 0) - (y0 + y1) / 2) * focus;
  const ox = rect.x + rect.w / 2 - s * mx, oy = rect.y + rect.h / 2 - s * my;
  return {
    s, sp, cp, sy, cy,
    pt: (x, y, z = 0) => [ox + s * ux(x, y), oy + s * uy(x, y, z)],
    depth: (x, y, z = 0) => (x * sy + y * cy) * cp + z * sp,
    matrix: (z = 0) => `matrix(${s * cy / CM} ${s * sp * sy / CM} ${-s * sy / CM} ${s * sp * cy / CM} ${ox} ${oy - s * cp * z})`,
  };
}

function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) { while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

function roundedRect(x0, y0, x1, y1, r) {
  const out = [];
  const corners = [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= 6; i++) { const a = (start + 15 * i) * Math.PI / 180; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  }
  return out;
}
const SLAB_OUTLINE = roundedRect(-SLAB.pad, -SLAB.pad, FLOOR.w + SLAB.pad, FLOOR.d + SLAB.pad, SLAB.radius);

/* A box: the south face, the side face the camera can see, then the top. */
function box(cam, b, kind = '') {
  const z0 = b.z0 || 0, z1 = b.z1;
  const P = (x, y, z) => cam.pt(x, y, z);
  let out = '';
  if (cam.cp > 0.015) {
    out += `<polygon class="f-s" points="${pts([P(b.x0, b.y1, z0), P(b.x1, b.y1, z0), P(b.x1, b.y1, z1), P(b.x0, b.y1, z1)])}"/>`;
    if (cam.sy > 0.004) out += `<polygon class="f-e" points="${pts([P(b.x1, b.y0, z0), P(b.x1, b.y1, z0), P(b.x1, b.y1, z1), P(b.x1, b.y0, z1)])}"/>`;
    else if (cam.sy < -0.004) out += `<polygon class="f-w" points="${pts([P(b.x0, b.y0, z0), P(b.x0, b.y1, z0), P(b.x0, b.y1, z1), P(b.x0, b.y0, z1)])}"/>`;
  }
  out += `<polygon class="f-t" points="${pts([P(b.x0, b.y0, z1), P(b.x1, b.y0, z1), P(b.x1, b.y1, z1), P(b.x0, b.y1, z1)])}"/>`;
  return `<g class="m ${kind}">${out}</g>`;
}
const boxDepth = (cam, b) => cam.depth((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.z0 || 0);

/* A wall is a box with the ink line inlaid along its top. */
function wall(cam, b) {
  const along = b.x1 - b.x0 > b.y1 - b.y0;
  const a = along ? cam.pt(b.x0 + 0.05, (b.y0 + b.y1) / 2, b.z1) : cam.pt((b.x0 + b.x1) / 2, b.y0 + 0.05, b.z1);
  const c = along ? cam.pt(b.x1 - 0.05, (b.y0 + b.y1) / 2, b.z1) : cam.pt((b.x0 + b.x1) / 2, b.y1 - 0.05, b.z1);
  return box(cam, b) + `<line class="m-cap" x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(c[0])}" y2="${n1(c[1])}"/>`;
}

function stick(cam, x, y, h, cls) {
  const a = cam.pt(x, y, 0), b = cam.pt(x, y, h);
  return `<line class="${cls}" x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(b[0])}" y2="${n1(b[1])}"/>`;
}

/* A pawn: rounded body, sphere head, no face. Seen from straight above it is three circles. */
function pawn(cam, p) {
  const s = cam.s, k = Math.max(cam.sp, 0.02), tall = p.tall || 1;
  const [x, yb] = cam.pt(p.x, p.y, 0.05);
  const ys = cam.pt(p.x, p.y, 1.2 * tall)[1];
  const yh = cam.pt(p.x, p.y, 1.5 * tall)[1];
  const rb = 0.255 * s, rt = 0.205 * s, rh = 0.168 * s;
  const body = `M${n1(x - rb)} ${n1(yb)}A${n1(rb)} ${n1(rb * k)} 0 0 0 ${n1(x + rb)} ${n1(yb)}L${n1(x + rt)} ${n1(ys)}A${n1(rt)} ${n1(rt * k)} 0 0 0 ${n1(x - rt)} ${n1(ys)}Z`;
  const cls = p.kind === 'staff' ? 'pawn pawn--staff' : p.ghost ? 'pawn pawn--ghost' : 'pawn';
  const fill = p.kind === 'staff' || p.ghost ? '' : ` fill="${TONES[p.tone % TONES.length]}"`;
  const head = p.kind === 'staff' || p.ghost ? '' : ` fill="${HEADS[p.tone % HEADS.length]}"`;
  let out = `<path class="pawn__body"${fill} d="${body}"/><ellipse class="pawn__top"${fill} cx="${n1(x)}" cy="${n1(ys)}" rx="${n1(rt)}" ry="${n1(rt * k)}"/>`;
  if (p.kind === 'staff') {
    const yc = cam.pt(p.x, p.y, 1.08 * tall)[1], rc = 0.215 * s;
    out += `<path class="pawn__collar" d="M${n1(x - rc)} ${n1(yc)}A${n1(rc)} ${n1(rc * k)} 0 0 0 ${n1(x + rc)} ${n1(yc)}"/>`;
  }
  out += `<circle class="pawn__head"${head} cx="${n1(x)}" cy="${n1(yh)}" r="${n1(rh)}"/>`;
  return `<g class="${cls}">${out}</g>`;
}

function planter(cam, x, y) {
  const b = { x0: x - 0.4, x1: x + 0.4, y0: y - 0.4, y1: y + 0.4, z1: 0.5 };
  const c = cam.pt(x, y, 1.05);
  return box(cam, b) + `<circle class="m-leaf" cx="${n1(c[0])}" cy="${n1(c[1])}" r="${n1(0.56 * cam.s)}"/><circle class="m-leaf m-leaf--lit" cx="${n1(c[0] - 0.14 * cam.s)}" cy="${n1(c[1] - 0.16 * cam.s)}" r="${n1(0.3 * cam.s)}"/>`;
}

function counter(cam, till, index, state) {
  const b = { ...till, z1: 0.95 };
  const reg = { x0: till.x0 + 0.25, x1: till.x0 + 0.75, y0: till.y0 + 0.12, y1: till.y0 + 0.5, z0: 0.95, z1: 1.2 };
  const cx = (till.x0 + till.x1) / 2 * CM + 30, cy = (till.y0 + till.y1) / 2 * CM + 2;
  const open = state !== 'off';
  const numeral = `<g transform="${cam.matrix(0.95)}"><text class="p-num" x="${cx}" y="${cy}">${index + 1}</text></g>`;
  const a = cam.pt(till.lamp[0], till.lamp[1], 0), top = cam.pt(till.lamp[0], till.lamp[1], 2.15);
  const lamp = `<line class="m-pole" x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(top[0])}" y2="${n1(top[1])}"/>` +
    (state === 'on' ? `<circle class="m-halo" cx="${n1(top[0])}" cy="${n1(top[1])}" r="${n1(0.34 * cam.s)}"/>` : '') +
    `<circle class="m-lamp m-lamp--${state}" cx="${n1(top[0])}" cy="${n1(top[1])}" r="${n1(Math.max(3.2, 0.16 * cam.s))}"/>`;
  return {
    body: box(cam, b, open ? 'k-counter' : 'k-counter k-closed') + numeral + box(cam, reg, open ? 'k-ink' : 'k-faint'),
    lamp,
  };
}

function bunting(cam) {
  const { x0, x1, y, h, count } = BUNTING;
  let line = '', flags = '';
  const span = x1 - x0, sag = 0.34;
  for (let i = 0; i <= 44; i++) {
    const k = i / 44, seg = (k * count) % 1;
    const p = cam.pt(x0 + span * k, y, h - sag * 4 * seg * (1 - seg));
    line += (i ? 'L' : 'M') + n1(p[0]) + ' ' + n1(p[1]);
  }
  for (let i = 0; i < count; i++) {
    const x = x0 + span * (i + 0.5) / count, z = h - sag - 0.3;
    const d = [cam.pt(x - 0.27, y, z), cam.pt(x, y, z + 0.33), cam.pt(x + 0.27, y, z), cam.pt(x, y, z - 0.33)];
    const tail = cam.pt(x, y, z - 0.6);
    flags += `<polygon class="m-ketupat m-ketupat--${i % 2 ? 'gold' : 'raya'}" points="${pts(d)}"/><line class="m-string" x1="${n1(d[3][0])}" y1="${n1(d[3][1])}" x2="${n1(tail[0])}" y2="${n1(tail[1])}"/>`;
  }
  return stick(cam, x0, y, h, 'm-pole m-pole--thin') + stick(cam, x1, y, h, 'm-pole m-pole--thin') + `<path class="m-string" d="${line}"/>` + flags;
}

function mast(cam, uncertain) {
  const top = cam.pt(MAST.x, MAST.y, MAST.h);
  const r = Math.max(5, 0.2 * cam.s);
  const arc = (m) => `M${n1(top[0] - m * 0.72)} ${n1(top[1] - m * 0.72)}A${n1(m)} ${n1(m)} 0 0 1 ${n1(top[0] + m * 0.72)} ${n1(top[1] - m * 0.72)}`;
  return stick(cam, MAST.x, MAST.y, MAST.h, 'm-pole') +
    `<path class="m-wave${uncertain ? ' is-lost' : ''}" d="${arc(r * 1.9)}${arc(r * 3.1)}"/>` +
    `<circle class="m-node${uncertain ? ' is-lost' : ''}" cx="${n1(top[0])}" cy="${n1(top[1])}" r="${n1(r * 0.72)}"/>`;
}

function sensor(cam) {
  const tip = cam.pt(SENSOR.x, SENSOR.y, SENSOR.h);
  const r = Math.max(3.6, 0.19 * cam.s);
  return stick(cam, SENSOR.x, SENSOR.y, SENSOR.h, 'm-pole m-pole--thin') +
    `<ellipse class="m-puck" cx="${n1(tip[0])}" cy="${n1(tip[1])}" rx="${n1(r)}" ry="${n1(r * (0.55 + 0.45 * cam.sp))}"/><circle class="m-lens" cx="${n1(tip[0] + r * 0.2)}" cy="${n1(tip[1] + r * 0.25)}" r="${n1(r * 0.34)}"/>`;
}

/* Everything that never moves on the floor, in centimetres. */
function floorArt(uid) {
  const W = FLOOR.w * CM, D = FLOOR.d * CM, y0 = BAND.y0 * CM, y1 = BAND.y1 * CM;
  let joints = '';
  for (let x = 120; x < W; x += 120) joints += `M${x} 0V${D}`;
  for (let y = 120; y < D; y += 120) joints += `M0 ${y}H${W}`;
  let chevrons = '';
  for (let x = 150; x < W; x += 240) chevrons += `M${x - 13} ${1030 - 26}L${x + 13} 1030L${x - 13} ${1030 + 26}`;
  const trail = SLOTS.slice(4, 13).map(([x, y], i) => (i ? 'L' : 'M') + x * CM + ' ' + y * CM).join('');
  const zones = Object.entries(ZONES).map(([id, z]) => `<rect class="z" data-zone="${id}" x="${z.x0 * CM}" y="${z.y0 * CM}" width="${(z.x1 - z.x0) * CM}" height="${(z.y1 - z.y0) * CM}" rx="6"/>`).join('');
  return `
    <rect class="p-floor" width="${W}" height="${D}"/>
    <path class="p-joint" d="${joints}"/>
    <rect class="p-band" y="${y0}" width="${W}" height="${y1 - y0}"/>
    <path class="p-bandedge" d="M0 ${y0}H${W}M0 ${y1}H${W}"/>
    <path class="p-chevron" d="${chevrons}"/>
    <path class="p-trail" d="${trail}"/>
    <rect class="p-gold" x="-10" y="${y0}" width="30" height="${y1 - y0}"/>
    <rect class="p-gold" x="${W - 20}" y="${y0}" width="30" height="${y1 - y0}"/>
    <rect data-part="hatch" class="p-hatch" fill="url(#${uid}-spill)" y="${ZONES.passage.y0 * CM}" height="${(ZONES.passage.y1 - ZONES.passage.y0) * CM}" rx="6" visibility="hidden"/>
    <g data-part="zones">${zones}</g>
    <rect data-part="select" class="p-select" rx="16" visibility="hidden"/>
    <g data-part="floortext" class="p-text">
      <text x="64" y="1172">Entrance</text>
      <text x="1340" y="1186">Through-route</text>
      <text x="1905" y="150" text-anchor="middle">Checkout</text>
      <text class="p-text--slab" x="24" y="1452">Raya concourse</text>
    </g>
    <g data-part="shadows" class="p-shadows" filter="url(#${uid}-soft)"></g>
    <g data-part="discs"></g>`;
}

function shadowOf(b) {
  const h = b.z1, dx = h * LIGHT[0] * CM, dy = h * LIGHT[1] * CM;
  const base = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => [x * CM, y * CM]);
  return `<polygon points="${pts(hull(base.concat(base.map(([x, y]) => [x + dx, y + dy]))))}"/>`;
}

/** Mounts the model in an svg element. Returns draw, anchor and the zone click hook. */
export function createPlan(svg, uid) {
  svg.innerHTML = `
    <defs>
      <pattern id="${uid}-spill" patternUnits="userSpaceOnUse" width="40" height="40" patternTransform="rotate(45)">
        <rect class="h-base" width="40" height="40"/><rect class="h-stripe" width="17" height="40"/>
      </pattern>
      <pattern id="${uid}-unknown" patternUnits="userSpaceOnUse" width="22" height="22" patternTransform="rotate(45)">
        <rect class="u-base" width="22" height="22"/><rect class="u-stripe" width="5" height="22"/>
      </pattern>
      <filter id="${uid}-soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="7"/></filter>
      <filter id="${uid}-table" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="16"/></filter>
    </defs>
    <g data-part="table"></g>
    <g data-part="ground">${floorArt(uid)}</g>
    <g data-part="solids"></g>`;
  const part = (name) => svg.querySelector(`[data-part="${name}"]`);
  const el = { table: part('table'), ground: part('ground'), solids: part('solids'), hatch: part('hatch'), select: part('select'), shadows: part('shadows'), discs: part('discs'), text: part('floortext') };
  const zoneEls = Object.fromEntries([...svg.querySelectorAll('.z')].map((z) => [z.dataset.zone, z]));
  const unknown = `url(#${uid}-unknown)`;
  let cam = null;
  let bounds = { x0: 0, y0: 0, x1: 0, y1: 0 };

  const staticBoxes = [];
  for (const s of STALLS) {
    staticBoxes.push({ b: { x0: s.x0, x1: s.x1, y0: 0.22, y1: 0.62, z1: 1.85 } }, { b: { x0: s.x0, x1: s.x1, y0: 1.45, y1: 2.3, z1: 0.92 } });
    GOODS.forEach((g, i) => {
      const x = s.x0 + 0.3 + i * 0.6;
      staticBoxes.push({ b: { x0: x, x1: x + 0.42, y0: 1.62, y1: 2.08, z0: 0.92, z1: 1.06 + (i % 3) * 0.07 }, kind: 'k-' + GOODS[(i + (s.x0 > 5 ? 2 : 0)) % GOODS.length] });
    });
  }
  staticBoxes.push({ b: BENCH });
  const shadowBoxes = staticBoxes.filter((s) => !s.b.z0).map((s) => s.b).concat(
    TILLS.map((t) => ({ ...t, z1: 0.95 })),
    PLANTERS.map(([x, y]) => ({ x0: x - 0.45, x1: x + 0.45, y0: y - 0.45, y1: y + 0.45, z1: 1.3 })),
  );
  /* Contact darkening where the far walls meet the floor, then the cast shadows. */
  const staticShadows = `<rect x="0" y="${WALL.t * CM}" width="${FLOOR.w * CM}" height="26"/><rect x="${WALL.t * CM}" y="0" width="22" height="${BAND.y0 * CM}"/>` + shadowBoxes.map(shadowOf).join('');

  function draw(view, rect, frame) {
    cam = makeCamera(view, rect);
    const { s } = cam;

    // The table: a soft shadow, the slab's skirt, its top.
    const top = SLAB_OUTLINE.map(([x, y]) => cam.pt(x, y, 0));
    const skirt = hull(top.concat(SLAB_OUTLINE.map(([x, y]) => cam.pt(x, y, -SLAB.drop))));
    const cast = skirt.map(([x, y]) => [x + s * 0.28, y + s * 0.42]);
    bounds = { x0: Math.min(...skirt.map((p) => p[0])), x1: Math.max(...skirt.map((p) => p[0])), y0: Math.min(...skirt.map((p) => p[1])), y1: Math.max(...skirt.map((p) => p[1])) };
    el.table.innerHTML = `<polygon class="p-cast" filter="url(#${uid}-table)" points="${pts(cast)}"/><polygon class="p-skirt" points="${pts(skirt)}"/><polygon class="p-slab" points="${pts(top)}"/>`;

    // The floor and what is painted on it.
    el.ground.setAttribute('transform', cam.matrix(0));
    el.text.setAttribute('visibility', s < 19 ? 'hidden' : 'visible');
    for (const [id, z] of Object.entries(zoneEls)) {
      const state = frame.uncertain ? 'uncertain' : frame.zones[id];
      z.setAttribute('class', `z z-${state}`);
      z.style.fill = frame.uncertain ? unknown : '';
    }
    const chosen = ZONES[frame.selected];
    if (chosen) {
      el.select.setAttribute('x', chosen.x0 * CM - 14);
      el.select.setAttribute('y', chosen.y0 * CM - 14);
      el.select.setAttribute('width', (chosen.x1 - chosen.x0) * CM + 28);
      el.select.setAttribute('height', (chosen.y1 - chosen.y0) * CM + 28);
    }
    el.select.setAttribute('visibility', chosen ? 'visible' : 'hidden');
    if (frame.hatch && !frame.uncertain) {
      el.hatch.setAttribute('x', n1(frame.hatch.x0 * CM));
      el.hatch.setAttribute('width', n1((frame.hatch.x1 - frame.hatch.x0) * CM));
      el.hatch.setAttribute('visibility', 'visible');
    } else el.hatch.setAttribute('visibility', 'hidden');

    const people = frame.uncertain ? [] : frame.people;
    let discs = '', shadows = staticShadows;
    for (const p of people) {
      if (p.kind === 'wait' || p.kind === 'spill') discs += `<circle class="d-${p.kind}${p.ghost ? ' is-ghost' : ''}" cx="${n1(p.x * CM)}" cy="${n1(p.y * CM)}" r="46"/>`;
    }
    for (const p of people.concat(frame.staff)) {
      const x = p.x * CM, y = p.y * CM;
      shadows += `<line x1="${n1(x)}" y1="${n1(y)}" x2="${n1(x + 1.35 * LIGHT[0] * CM)}" y2="${n1(y + 1.35 * LIGHT[1] * CM)}"/><circle cx="${n1(x)}" cy="${n1(y)}" r="30"/>`;
    }
    el.discs.innerHTML = discs;
    el.shadows.innerHTML = shadows;

    // Standing things, far to near.
    const k = smooth(-0.1, 0.1, cam.sy);
    const westH = WALL.low + (WALL.tall - WALL.low) * k, eastH = WALL.low + (WALL.tall - WALL.low) * (1 - k);
    const side = (x0, h) => [{ x0, x1: x0 + WALL.t, y0: 0, y1: BAND.y0, z1: h }, { x0, x1: x0 + WALL.t, y0: BAND.y1, y1: FLOOR.d, z1: h }];
    const west = side(0, westH), east = side(FLOOR.w - WALL.t, eastH);
    const far = k >= 0.5 ? west : east, near = k >= 0.5 ? east : west;
    let back = wall(cam, { x0: 0, x1: FLOOR.w, y0: 0, y1: WALL.t, z1: WALL.tall }) + far.map((b) => wall(cam, b)).join('');
    back += bunting(cam);

    const items = [];
    const add = (depth, markup) => items.push([depth, markup]);
    for (const sb of staticBoxes) add(boxDepth(cam, sb.b), box(cam, sb.b, sb.kind || ''));
    for (const [x, y] of PLANTERS) add(cam.depth(x, y), planter(cam, x, y));
    TILLS.forEach((till, i) => {
      const c = counter(cam, till, i, frame.lanes[i]);
      add(boxDepth(cam, till), c.body);
      add(cam.depth(till.lamp[0], till.lamp[1]), c.lamp);
    });
    for (const [line, y] of [[POSTS.north, POSTS.yn], [POSTS.south, POSTS.ys]]) {
      line.forEach((x, i) => {
        const base = cam.pt(x, y, 0);
        add(cam.depth(x, y), `<ellipse class="m-foot" cx="${n1(base[0])}" cy="${n1(base[1])}" rx="${n1(0.16 * s)}" ry="${n1(0.16 * s * cam.sp)}"/>` + stick(cam, x, y, POSTS.h, 'm-post'));
        if (i) {
          const a = cam.pt(line[i - 1], y, POSTS.h - 0.06), b = cam.pt(x, y, POSTS.h - 0.06);
          add(cam.depth((line[i - 1] + x) / 2, y) + 0.01, `<line class="m-belt" x1="${n1(a[0])}" y1="${n1(a[1])}" x2="${n1(b[0])}" y2="${n1(b[1])}"/>`);
        }
      });
    }
    add(cam.depth(SENSOR.x, SENSOR.y), sensor(cam));
    add(cam.depth(MAST.x, MAST.y), mast(cam, frame.uncertain));
    for (const p of frame.staff) add(cam.depth(p.x, p.y) + 0.02, pawn(cam, { ...p, kind: 'staff' }));
    for (const p of people) add(cam.depth(p.x, p.y) + 0.02, pawn(cam, p));
    items.sort((a, b) => a[0] - b[0]);

    const front = near.map((b) => wall(cam, b)).join('') + wall(cam, { x0: 0, x1: FLOOR.w, y0: FLOOR.d - WALL.t, y1: FLOOR.d, z1: WALL.low });
    el.solids.innerHTML = back + items.map((i) => i[1]).join('') + front;
  }

  return {
    draw,
    /** Screen position of a world point with the camera of the last draw. */
    anchor: (p) => (cam ? cam.pt(p[0], p[1], p[2] || 0) : [0, 0]),
    scale: () => (cam ? cam.s : 0),
    /** Screen box of the slab at the last draw. */
    bounds: () => bounds,
    /** The zone under a pointer event, if any. */
    zoneAt: (event) => { const z = event.target.closest ? event.target.closest('.z') : null; return z ? z.dataset.zone : null; },
  };
}
