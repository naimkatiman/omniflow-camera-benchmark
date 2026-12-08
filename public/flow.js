/*
 * Supervisor console: three scenario minutes of one checkout line, played on the scale model.
 * The model is the same single-line queue as before; this file adds its second-by-second record,
 * places a figure for every person in it, and keeps the cards in step with the playhead.
 */
import { createPlan, SLOTS, DOOR, EXIT, STAFF_DOOR, TILLS, ZONES, PINS, VIEWS, LIMITS } from './console-plan.js';

// A single waiting line feeds the staffed tills. Durations use the state
// during each second, before arrivals and service at the next second boundary.
export function runMinute(startWaiting, arrivals, lanes) {
  let waiting = startWaiting;
  let passageSeconds = 0;
  let entranceSeconds = 0;
  let served = 0;
  const steps = [];
  for (let second = 1; second <= 60; second++) {
    if (waiting > 5) passageSeconds++;
    if (waiting > 8) entranceSeconds++;
    const joined = Math.floor(second * arrivals / 60) - Math.floor((second - 1) * arrivals / 60);
    waiting += joined;
    let called = 0;
    if (second % 10 === 0) {
      called = Math.min(waiting, lanes);
      served += called;
      waiting -= called;
    }
    steps.push({ waiting, joined, called, passageSeconds, entranceSeconds });
  }
  return { waiting, arrivals, served, lanes, passageSeconds, entranceSeconds, steps };
}

export function simulateMinute(startWaiting, arrivals, lanes) {
  const { steps, ...summary } = runMinute(startWaiting, arrivals, lanes);
  return summary;
}

const START_WAITING = 3;
const NORMAL_ARRIVALS = 6;
const RUSH_ARRIVALS = 12;
const END = 180;

/** The three minutes with one or two lanes in the third, and everyone who stands in them. */
export function buildTrack(demand, responseLanes) {
  const spec = [[NORMAL_ARRIVALS, 1], [RUSH_ARRIVALS, 1], [demand, responseLanes]];
  const minutes = [];
  const series = [START_WAITING];
  const people = [];
  const queue = [];
  const join = (at) => {
    const id = people.length;
    people.push({ id, a: at, s: Infinity, till: 0, target: queue.length, tone: (id * 7 + 3) % 11, tall: 0.93 + ((id * 37) % 13) / 100 });
    queue.push(id);
  };
  for (let i = 0; i < START_WAITING; i++) join(-1);
  let waiting = START_WAITING;
  spec.forEach(([arrivals, lanes], m) => {
    const minute = runMinute(waiting, arrivals, lanes);
    minute.steps.forEach((step, i) => {
      const t = m * 60 + i + 1;
      for (let j = 0; j < step.joined; j++) join(t);
      for (let j = 0; j < step.called; j++) {
        const p = people[queue.shift()];
        p.s = t;
        p.till = j;
      }
      series.push(step.waiting);
    });
    waiting = minute.waiting;
    minutes.push(minute);
  });
  return { minutes, series, people, responseLanes };
}

/** What the readings say at a whole second of the scenario. */
export function readAt(track, t) {
  const e = Math.max(0, Math.min(END, Math.floor(t + 1e-6)));
  const chapter = e === 0 ? 0 : Math.min(2, Math.floor((e - 1) / 60));
  const k = e - chapter * 60;
  const step = k ? track.minutes[chapter].steps[k - 1] : null;
  const waiting = track.series[e];
  return {
    second: e,
    chapter,
    waiting,
    inQueue: Math.min(5, waiting),
    inPassage: Math.min(3, Math.max(0, waiting - 5)),
    atEntrance: Math.max(0, waiting - 8),
    passageSeconds: step ? step.passageSeconds : 0,
    entranceSeconds: step ? step.entranceSeconds : 0,
    lanes: chapter === 2 ? track.responseLanes : 1,
  };
}

/* The cast: where each person stands at a moment, as a pure function of the track and the time. */
const CALL = 3;
const SERVE = 6;
const LEAVE = 9;
const PACE = 1.9;
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const span = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

function along(points, k) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += span(points[i - 1], points[i]);
  let left = total * Math.min(1, Math.max(0, k));
  for (let i = 1; i < points.length; i++) {
    const d = span(points[i - 1], points[i]);
    if (left <= d || i === points.length - 1) return mix(points[i - 1], points[i], d ? Math.min(1, left / d) : 1);
    left -= d;
  }
  return points[points.length - 1];
}
const pathLength = (points) => points.reduce((sum, p, i) => (i ? sum + span(points[i - 1], p) : 0), 0);

function slotAt(index) {
  const i = Math.max(0, Math.min(SLOTS.length - 1, index));
  const lo = Math.floor(i), hi = Math.min(SLOTS.length - 1, lo + 1);
  return mix(SLOTS[lo], SLOTS[hi], i - lo);
}
/* From the door to a place in line: round the end of the belts for the queue zone, straight along the passage otherwise. */
const routeIn = (target) => (target <= 4 ? [DOOR, [10.4, 10.1], [11.4, 6.7]] : [DOOR]);
const routeOut = (spot) => [spot, [23.3, 5.6], [23.4, 10.3], EXIT];

/* How many are still ahead of this person, easing down as each one is called forward. */
function ahead(track, p, t) {
  let n = 0;
  for (let j = 0; j < p.id; j++) {
    const s = track.people[j].s;
    n += t <= s - CALL ? 1 : t >= s ? 0 : 1 - ease((t - (s - CALL)) / CALL);
  }
  return n;
}

export function castAt(track, t, limit) {
  const out = [];
  for (const p of track.people) {
    if (p.a > limit) continue;
    const here = (pos, kind) => out.push({ x: pos[0], y: pos[1], kind, tone: p.tone, tall: p.tall });
    const spot = TILLS[p.till].spot;
    if (t >= p.s) {
      const since = t - p.s;
      if (since < SERVE) here(spot, 'served');
      else if (since < SERVE + LEAVE) here(along(routeOut(spot), ease((since - SERVE) / LEAVE)), 'walk');
      continue;
    }
    const index = ahead(track, p, t);
    if (t >= p.a && t > p.s - CALL) {
      here(mix(slotAt(index), spot, ease((t - (p.s - CALL)) / CALL)), 'walk');
      continue;
    }
    if (t >= p.a) {
      here(slotAt(index), index < 4.5 ? 'wait' : 'spill');
      continue;
    }
    // Still walking in. Nobody sets off before the minute they arrive in has begun.
    const place = slotAt(index);
    const route = routeIn(p.target).concat([place]);
    const minuteStart = Math.floor((p.a - 1) / 60) * 60;
    const start = Math.max(p.a - Math.max(3, pathLength(route) / PACE), minuteStart);
    if (t >= start) here(along(route, ease((t - start) / (p.a - start))), 'walk');
  }
  return out;
}

/* Everything below needs a page. */
const names = ['Ordinary flow', 'Checkout rush', 'Staffed response'];
const DASH = '–';
const RATE = 10;
const field = (id) => document.getElementById(id);
const clock = (seconds) => '12:' + String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
const mmss = (seconds) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');

const GLYPH = {
  clear: '<circle cx="8" cy="8" r="7" fill="#1E9E6A"/><path d="M4.7 8.2l2.3 2.2 4.3-4.7" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  building: '<path d="M8 2.2l6.2 10.9H1.8z" fill="#F2A900" stroke="#F2A900" stroke-width="2" stroke-linejoin="round"/><path d="M8 6v3.4" stroke="#14171C" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11.6" r="0.95" fill="#14171C"/>',
  spilling: '<path d="M8 1.6L14.4 8 8 14.4 1.6 8z" fill="#F26A1B" stroke="#F26A1B" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.4 8h5.2M8.4 5.8L10.6 8l-2.2 2.2" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  blocked: '<path d="M5.1 1h5.8L15 5.1v5.8L10.9 15H5.1L1 10.9V5.1z" fill="#E5352B"/><rect x="4.2" y="6.7" width="7.6" height="2.6" rx="1" fill="#FFFFFF"/>',
  uncertain: '<circle cx="8" cy="8" r="7" fill="#FFFFFF"/><circle cx="8" cy="8" r="6.4" fill="url(#of-hatch)" stroke="#8A93A0" stroke-width="1.2"/><path d="M6.1 6.3a2 2 0 113.1 1.6c-.7.5-1.2.9-1.2 1.7" fill="none" stroke="#14171C" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.9" r="0.95" fill="#14171C"/>',
  action: '<circle cx="8" cy="8" r="7" fill="#2F5BEA"/><path d="M4.6 8h6.8M8 4.6v6.8" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/>',
};
const WORD = { clear: 'Clear', building: 'Building', spilling: 'Spilling', blocked: 'Blocked', uncertain: 'Uncertain' };
const glyph = (kind, size = 16) => `<svg class="of-glyph" width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${GLYPH[kind]}</svg>`;

function zonesOf(r) {
  return {
    checkout: r.waiting > 5 ? 'spilling' : r.waiting === 5 ? 'building' : 'clear',
    passage: r.inPassage ? 'blocked' : 'clear',
    entrance: r.atEntrance ? 'blocked' : 'clear',
  };
}

function boot() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const floating = window.matchMedia('(min-width: 900px) and (min-height: 640px)');
  const stageEl = field('map');
  const plans = [createPlan(field('plan-a'), 'pa'), createPlan(field('plan-b'), 'pb')];
  const leaders = field('leaders');
  const badges = { checkout: field('badge-checkout'), passage: field('badge-passage'), entrance: field('badge-entrance') };
  const callout = field('lane-callout');
  const captions = [field('caption-a'), field('caption-b')];
  const rail = [...document.querySelectorAll('[data-focus]')];
  const options = [1, 2].map((n) => document.querySelector(`[data-option="${n}"]`));
  const scrub = field('scrub');
  const memo = new Map();

  const state = { stage: 0, t: 60, seen: 60, tc: END, playing: false, playTo: 60, interrupted: false, compare: false, focus: null, drag: null };
  let tracks = [buildTrack(Number(field('demand').value), 1), buildTrack(Number(field('demand').value), 2)];
  let view = { ...VIEWS.tilt, zoom: 1, focus: 0, tx: 12, ty: 7 };
  let tween = null;
  let raf = 0;
  let last = 0;
  let chartKey = '';

  /* Small helpers that only touch the page when something changed. */
  const write = (el, text) => { if (memo.get(el) !== text) { memo.set(el, text); el.textContent = text; } };
  const html = (el, markup) => { if (memo.get(el) !== markup) { memo.set(el, markup); el.innerHTML = markup; } };
  const attr = (el, name, value) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };
  const flag = (el, name, on) => { if (el.hasAttribute(name) !== on) el.toggleAttribute(name, on); };

  const forecast = () => state.compare && state.stage === 1;
  const limit = () => (forecast() ? END : (state.stage + 1) * 60);
  const lower = () => (forecast() ? 120 : 0);
  const now = () => (forecast() ? state.tc : state.t);
  const actual = () => tracks[state.stage === 2 ? 1 : 0];

  function frameFor(track, t, ghost) {
    const r = readAt(track, t);
    const people = castAt(track, t, limit());
    if (ghost) for (const p of people) p.ghost = true;
    const spill = people.filter((p) => p.kind === 'spill');
    const open2 = track.responseLanes === 2 && t >= 120 && limit() > 120;
    const staff = [{ x: TILLS[0].staff[0], y: TILLS[0].staff[1], tone: 0, tall: 1 }];
    if (open2) {
      const at = mix(STAFF_DOOR, TILLS[1].staff, ease((t - 120) / 5));
      staff.push({ x: at[0], y: at[1], tone: 0, tall: 0.97 });
    }
    return {
      people,
      staff,
      lanes: ['on', open2 ? (t < 125 ? 'opening' : 'on') : 'off'],
      zones: zonesOf(r),
      hatch: r.inPassage && spill.length ? { x0: Math.max(ZONES.entrance.x0, Math.min(...spill.map((p) => p.x)) - 0.9), x1: ZONES.passage.x1 } : null,
      uncertain: state.interrupted,
      selected: state.focus,
    };
  }

  /* Where the model may sit: the part of the stage no card covers. */
  function rects() {
    const box = stageEl.getBoundingClientRect();
    let area;
    if (floating.matches) {
      const edge = (id) => field(id).getBoundingClientRect();
      const gap = 14;
      const left = edge('rail').right + gap, right = edge('side').left - gap;
      const top = document.querySelector('.of-topbar').getBoundingClientRect().bottom + 8, bottom = edge('dock').top - gap;
      area = { x: left, y: top + 16, w: right - left, h: bottom - top - 16 - (state.compare ? 8 : 40) };
    } else {
      area = { x: 10, y: 14, w: box.width - 20, h: box.height - 28 - (state.compare ? 0 : 44) };
    }
    if (!state.compare) return [area];
    if (floating.matches) {
      const w = area.w / 2;
      return [{ x: area.x, y: area.y + 44, w, h: area.h - 44 }, { x: area.x + w, y: area.y + 44, w, h: area.h - 44 }];
    }
    const h = (area.h - 12) / 2;
    return [{ x: area.x, y: area.y + 34, w: area.w, h: h - 34 }, { x: area.x, y: area.y + h + 12 + 34, w: area.w, h: h - 34 }];
  }

  function place(el, x, y) {
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`;
  }

  function paintStage() {
    const t = now();
    const zone = rects();
    const box = stageEl.getBoundingClientRect();
    const wide = floating.matches;
    let lines = '';
    const lead = (from, to, cls = '') => {
      lines += `<line class="cx-lead ${cls}" x1="${from[0].toFixed(1)}" y1="${from[1].toFixed(1)}" x2="${to[0].toFixed(1)}" y2="${to[1].toFixed(1)}"/><circle class="cx-pin ${cls}" cx="${from[0].toFixed(1)}" cy="${from[1].toFixed(1)}" r="4"/>`;
    };
    // Overlays stay inside the part of the stage that is free of cards.
    const free = wide ? { x0: zone[0].x, x1: zone[zone.length - 1].x + zone[zone.length - 1].w, y0: zone[0].y - 30, y1: box.height } : { x0: 0, x1: box.width, y0: 0, y1: box.height };
    const keep = (p, mx, my) => [Math.min(free.x1 - mx, Math.max(free.x0 + mx, p[0])), Math.min(free.y1 - my, Math.max(free.y0 + my, p[1]))];

    if (state.compare) {
      const taken = state.stage === 2;
      plans[0].draw(view, zone[0], frameFor(tracks[0], t, true));
      plans[1].draw(view, zone[1], frameFor(tracks[1], t, !taken));
      zone.forEach((z, i) => {
        const b = plans[i].bounds();
        captions[i].style.transform = `translate(${Math.round((b.x0 + b.x1) / 2)}px, ${Math.round(Math.max(z.y - 44, b.y0 - 46))}px) translate(-50%, 0)`;
      });
    } else {
      plans[0].draw(view, zone[0], frameFor(actual(), t, false));
    }
    const plan = plans[state.compare ? 1 : 0];

    if (!state.compare) {
      const r = readAt(actual(), t);
      const zones = zonesOf(r);
      const floor = plan.anchor(PINS.checkout.pill);
      const spots = {
        checkout: wide ? floor : [plan.anchor(PINS.checkout.at)[0] - 30, plan.anchor(PINS.checkout.at)[1] - 34],
        passage: [plan.anchor(PINS.passage.edge)[0], plan.anchor(PINS.passage.edge)[1] + (wide ? 40 : 30)],
        entrance: [plan.anchor(PINS.entrance.edge)[0], plan.anchor(PINS.entrance.edge)[1] + (wide ? 40 : 30)],
      };
      for (const id of Object.keys(badges)) {
        const kind = state.interrupted ? 'uncertain' : zones[id];
        const at = keep(spots[id], wide ? 70 : 30, 30);
        place(badges[id], at[0], at[1]);
        lead(plan.anchor(PINS[id].at), at, 'is-' + kind);
      }
    }
    const till = plan.anchor(PINS.lane2.at);
    const under = plan.bounds();
    const pill = !wide ? [under.x1 - 70, under.y1 + 2] : state.compare ? [till[0] + 10, till[1] + 62] : plan.anchor(PINS.lane2.pill);
    const at = keep(pill, wide ? 84 : 76, 24);
    place(callout, at[0], at[1]);
    lead(till, at, state.stage === 1 && !state.interrupted ? 'is-system' : '');
    html(leaders, lines);
  }

  function paintBadge(el, count, capacity, kind) {
    const uncertain = kind === 'uncertain';
    attr(el, 'class', 'cx-badge is-' + kind);
    html(el.querySelector('.cx-ring__glyph'), glyph(kind, 18));
    const arc = el.querySelector('.cx-ring__arc');
    const length = 2 * Math.PI * 17;
    const fill = capacity ? Math.min(1, count / capacity) : count ? 1 : 0;
    attr(arc, 'stroke-dasharray', uncertain ? `0 ${length}` : `${(length * fill).toFixed(1)} ${length.toFixed(1)}`);
    el.querySelector('.cx-ring__track').style.stroke = uncertain ? 'url(#of-hatch)' : '';
    write(el.querySelector('.cx-badge__n'), uncertain ? DASH : String(count));
    write(el.querySelector('.cx-badge__word'), WORD[kind]);
  }

  function paintOption(el, minute, mode) {
    // mode: 'idle' before the rush, 'paused' with no reading, 'forecast', 'chosen'
    const known = mode === 'forecast' || mode === 'chosen';
    attr(el, 'data-mode', mode);
    const set = (name, text) => write(el.querySelector(`[data-f="${name}"]`), text);
    set('waiting', known ? String(minute.waiting) : DASH);
    set('passage', known ? mmss(minute.passageSeconds) : DASH);
    set('entrance', known ? mmss(minute.entranceSeconds) : DASH);
    el.querySelector('[data-f="passage-bar"]').style.width = (known ? minute.passageSeconds / 60 * 100 : 0) + '%';
    el.querySelector('[data-f="entrance-bar"]').style.width = (known ? minute.entranceSeconds / 60 * 100 : 0) + '%';
    const lanes = minute.lanes === 1 ? 'One lane' : 'Two lanes';
    attr(el, 'aria-label', known
      ? `${lanes}: ${minute.waiting} waiting, ${minute.passageSeconds} s of passage obstruction, ${minute.entranceSeconds} s of entrance obstruction`
      : `${lanes}: no figures yet`);
  }

  function paintChart() {
    const host = field('chart');
    const w = host.clientWidth, h = host.clientHeight;
    // Only what has been watched is drawn solid: the record grows with the playhead.
    const shown = Math.floor(state.seen + 1e-6);
    const key = [w, h, state.stage, shown, field('demand').value, state.compare, state.interrupted].join('|');
    if (key === chartKey || !w) return;
    chartKey = key;
    const top = Math.max(11, ...actual().series.slice(0, (state.stage + 1) * 60 + 1), ...(state.stage ? tracks[0].series.concat(tracks[1].series) : [])) + 1;
    const x = (t) => (t / END * w).toFixed(1);
    const y = (n) => (h - n / top * h).toFixed(1);
    const steps = (series, from, to) => {
      let d = `M${x(from)} ${y(series[from])}`;
      for (let e = from + 1; e <= to; e++) d += `H${x(e)}V${y(series[e])}`;
      return d;
    };
    const main = actual().series;
    const line = steps(main, 0, shown);
    const area = `${line}V${h}H0Z`;
    let out = `<defs>
      <clipPath id="cl-low"><rect x="0" y="${y(5)}" width="${w}" height="${h}"/></clipPath>
      <clipPath id="cl-mid"><rect x="0" y="${y(8)}" width="${w}" height="${(y(5) - y(8)).toFixed(1)}"/></clipPath>
      <clipPath id="cl-top"><rect x="0" y="0" width="${w}" height="${y(8)}"/></clipPath></defs>`;
    out += `<path class="ch-area" d="${area}" clip-path="url(#cl-low)"/><path class="ch-area ch-area--spill" d="${area}" clip-path="url(#cl-mid)"/><path class="ch-area ch-area--block" d="${area}" clip-path="url(#cl-top)"/>`;
    out += `<path class="ch-rule" d="M0 ${y(5)}H${w}M0 ${y(8)}H${w}"/><path class="ch-minute" d="M${x(60)} 0V${h}M${x(120)} 0V${h}"/>`;
    if (state.stage >= 1 && shown >= 120 && !state.interrupted) {
      // The minute nobody has lived yet, or the one that was not chosen: dashed, because it is a prediction.
      if (state.stage === 1) out += `<path class="ch-ahead ch-ahead--system" d="${steps(tracks[1].series, 120, END)}"/>`;
      out += `<path class="ch-ahead" d="${steps(tracks[0].series, 120, END)}"/>`;
    }
    out += `<path class="ch-line" d="${line}"/>`;
    // On a tall scale the two thresholds sit too close for two labels, so only the upper one is named.
    if (Number(y(5)) - Number(y(8)) >= 10) out += `<text class="ch-tick" x="3" y="${(Number(y(5)) - 3).toFixed(1)}">5</text>`;
    out += `<text class="ch-tick" x="3" y="${(Number(y(8)) - 3).toFixed(1)}">8</text>`;
    html(field('chart-svg'), out);
    attr(field('chart-svg'), 'viewBox', `0 0 ${w} ${h}`);

    // Markers: when the line first left its zone, first reached the entrance, and when lane 2 opened.
    const spill = main.findIndex((n, e) => e <= shown && n > 5);
    const block = main.findIndex((n, e) => e <= shown && n > 8);
    const marks = [];
    if (spill > 0) marks.push([spill, 'spilling']);
    if (block > 0) marks.push([block, 'blocked']);
    if (state.stage === 2) marks.push([120, 'action']);
    html(field('marks'), marks.map(([e, kind]) => `<span class="cx-mark" style="left:${(e / END * 100).toFixed(2)}%">${glyph(kind, 12)}</span>`).join(''));
  }

  function paintCards() {
    const t = now();
    // The cards describe what has happened. Only the clock and the playhead follow a forecast being previewed.
    if (!forecast()) state.seen = Math.max(state.seen, state.t);
    const r = readAt(actual(), state.t);
    const shown = Math.floor(t + 1e-6);
    const off = state.interrupted;
    const zones = zonesOf(r);
    const atEnd = t >= limit() - 1e-6;
    // Lane 2 counts as open from the moment it is confirmed, at 12:02:00.
    const lanes = state.stage === 2 && state.t >= 120 ? 2 : r.lanes;

    // Timeline
    write(field('flow-time'), clock(shown));
    attr(field('observe'), 'aria-pressed', String(state.stage === 0));
    attr(field('rush'), 'aria-pressed', String(state.stage === 1));
    attr(field('respond'), 'aria-pressed', String(state.stage === 2));
    attr(field('chapter-response'), 'data-on', String(state.stage === 2));
    attr(field('rush'), 'data-next', String(state.stage === 0 && !off));
    field('observe').disabled = off;
    field('rush').disabled = off;
    field('demand').disabled = off;
    field('play').disabled = off;
    scrub.disabled = off;
    attr(field('play'), 'data-icon', state.playing ? 'pause' : atEnd ? 'replay' : 'play');
    attr(field('play'), 'aria-label', state.playing ? 'Pause' : atEnd ? 'Replay this minute' : 'Play');
    attr(field('play'), 'data-tip', state.playing ? 'Pause' : atEnd ? 'Replay this minute' : 'Play');
    scrub.min = String(lower());
    scrub.max = String(limit());
    if (document.activeElement !== scrub || state.playing) scrub.value = String(shown);
    attr(scrub, 'aria-valuetext', clock(shown) + ' MYT, ' + names[shown ? Math.min(2, Math.floor((shown - 1) / 60)) : 0]);
    field('playhead').style.left = (t / END * 100).toFixed(3) + '%';
    field('played').style.width = (state.seen / END * 100).toFixed(3) + '%';
    attr(field('chart'), 'data-off', String(off));

    // Readings
    write(field('queue-count'), off ? DASH : String(r.waiting));
    write(field('passage-time'), off ? DASH : mmss(r.passageSeconds));
    write(field('lanes-count'), String(lanes));
    attr(field('queue-count'), 'aria-label', off ? 'Unknown' : String(r.waiting));
    attr(field('passage-time'), 'aria-label', off ? 'Unknown' : r.passageSeconds + ' seconds');
    flag(field('tiles'), 'hidden', state.compare);
    attr(field('dock'), 'data-compare', String(state.compare));

    // The plan's overlays
    paintBadge(badges.checkout, r.inQueue, 5, off ? 'uncertain' : zones.checkout);
    paintBadge(badges.passage, r.inPassage, 3, off ? 'uncertain' : zones.passage);
    paintBadge(badges.entrance, r.atEntrance, 0, off ? 'uncertain' : zones.entrance);
    attr(badges.checkout, 'aria-label', off ? 'Queue zone: unknown' : `Queue zone: ${r.inQueue} of 5, ${WORD[zones.checkout]}`);
    attr(badges.passage, 'aria-label', off ? 'Passage: unknown' : `Passage: ${r.inPassage} of 3, ${WORD[zones.passage]}`);
    attr(badges.entrance, 'aria-label', off ? 'Entrance: unknown' : `Entrance: ${r.atEntrance}, ${WORD[zones.entrance]}`);
    for (const id of Object.keys(badges)) {
      flag(badges[id], 'hidden', state.compare);
      attr(badges[id], 'aria-pressed', String(state.focus === id));
    }
    rail.forEach((button) => {
      const id = button.dataset.focus;
      const kind = off ? 'uncertain' : zones[id];
      attr(button, 'aria-pressed', String(state.focus === id));
      html(button.querySelector('.cx-rail__dot'), glyph(kind, 16));
      attr(button, 'aria-label', `${button.dataset.place}: ${WORD[kind]}`);
    });
    const tilted = view.pitch < LIMITS.pitchMax - 0.02 || Math.abs(view.yaw) > 0.02;
    attr(field('view-toggle'), 'aria-pressed', String(!tilted && !tween));
    attr(stageEl, 'data-state', off ? 'unknown' : r.inPassage ? 'spill' : 'clear');
    attr(stageEl, 'data-second', lanes === 2 ? 'open' : 'closed');
    attr(stageEl, 'data-compare', String(state.compare));
    attr(field('plan-a'), 'aria-label', off
      ? 'Floor plan. Readings unknown while the uplink is interrupted.'
      : `Floor plan at ${clock(r.second)} MYT. ${r.waiting} waiting, ${r.inPassage} in the passage, ${r.atEntrance} at the entrance, ${lanes} open ${lanes === 1 ? 'lane' : 'lanes'}.`);

    // The lane decision
    const deciding = state.stage === 1;
    flag(field('respond'), 'hidden', !deciding);
    field('respond').disabled = off || !deciding;
    flag(field('lane-pill'), 'hidden', deciding);
    const open = state.stage === 2 && t >= 120;
    attr(field('lane-pill'), 'data-open', String(open));
    write(field('lane-word'), open ? 'Lane 2 open' : 'Lane 2 closed');

    // Supervisor card
    const spilled = r.waiting > 5;
    let title = r.waiting > 8 ? 'Line reaches the entrance' : spilled ? (r.chapter === 2 ? 'People still in the passage' : 'Line spills into the passage') : r.chapter === 2 ? 'Passage is clear' : 'Line fits inside checkout';
    let hint = 'Monitor the next minute';
    if (r.chapter === 1 && spilled) hint = 'Check with floor staff before opening lane 2';
    if (r.chapter === 2) hint = spilled ? 'Keep a floor lead at the approach' : 'Check again before releasing cashier 2';
    let kind = spilled ? 'blocked' : 'clear';
    if (off) { title = 'Edge feed is stale'; hint = 'Ask the floor team to check in person'; kind = 'uncertain'; }
    write(field('advisory-title'), title);
    write(field('advisory-hint'), hint);
    attr(field('advisory-disc'), 'data-kind', kind);
    html(field('advisory-dot'), glyph(kind, 14));
    attr(field('decide'), 'data-kind', kind);
    write(field('demand-value'), field('demand').value);

    // One lane or two
    const one = tracks[0].minutes[2], two = tracks[1].minutes[2];
    const mode = off ? 'paused' : state.stage === 0 ? 'idle' : 'forecast';
    paintOption(options[0], one, mode);
    paintOption(options[1], two, mode === 'forecast' && state.stage === 2 ? 'chosen' : mode);
    write(field('compare-note'), off ? 'Paused' : state.stage === 0 ? 'After the rush' : state.stage === 1 ? 'Forecast' : '');
    field('compare-toggle').disabled = off || state.stage === 0;
    attr(field('compare-toggle'), 'aria-pressed', String(state.compare));
    captions.forEach((caption, i) => {
      flag(caption, 'hidden', !state.compare);
      if (!state.compare) return;
      const c = readAt(tracks[i], t);
      const taken = i === 1 && state.stage === 2;
      write(caption.querySelector('[data-f="kind"]'), taken ? 'Chosen' : state.stage === 2 ? 'Not taken' : 'Forecast');
      attr(caption.querySelector('[data-f="kind"]'), 'class', taken ? 'of-pill of-pill--system' : 'of-pill of-pill--sim');
      write(caption.querySelector('[data-f="waiting"]'), off ? DASH : String(c.waiting));
      write(caption.querySelector('[data-f="passage"]'), off ? DASH : mmss(c.passageSeconds));
      write(caption.querySelector('[data-f="entrance"]'), off ? DASH : mmss(c.entranceSeconds));
    });

    // 5G link
    const seen = Math.max(0, r.second - (off ? 10 : 0));
    write(field('last-seen'), clock(seen));
    write(field('link-word'), off ? 'Updates missing for 10 s' : 'Current sample received');
    html(field('link-glyph'), glyph(off ? 'uncertain' : 'clear', 14));
    attr(field('link-status'), 'class', 'of-state ' + (off ? 'is-uncertain' : 'is-clear'));
    attr(field('link-toggle'), 'aria-checked', String(!off));
    attr(field('link-toggle'), 'data-tip', off ? 'Restore updates' : 'Interrupt uplink');
    attr(field('link-toggle'), 'aria-label', off ? 'Uplink interrupted. Restore updates' : 'Uplink live. Interrupt uplink');
    attr(field('link-card'), 'data-down', String(off));

    // Shift log
    const rows = [];
    for (let index = 0; index <= state.stage; index++) {
      const minute = actual().minutes[index];
      const done = state.seen >= (index + 1) * 60 - 1e-6;
      // A minute still under way shows its running totals.
      const upTo = minute.steps.slice(0, Math.max(0, Math.floor(state.seen + 1e-6) - index * 60));
      const row = done ? minute : { arrivals: upTo.reduce((n, step) => n + step.joined, 0), served: upTo.reduce((n, step) => n + step.called, 0), waiting: upTo.length ? upTo[upTo.length - 1].waiting : actual().series[index * 60] };
      const time = clock((index + 1) * 60);
      const missing = off && index === state.stage;
      const detail = missing ? 'Final observation missing.' : `${row.arrivals} joined, ${row.served} called to a till, ${row.waiting} waiting.`;
      rows.push(`<li><button type="button" class="cx-log__row" data-jump="${(index + 1) * 60}" aria-label="${time} MYT. ${names[index]}. ${detail}"${off ? ' disabled' : ''}>
        <span class="cx-log__time">${time.slice(0, 5)}</span><span class="cx-log__name">${names[index]}</span>${missing
          ? '<span class="of-pill of-pill--uncertain cx-log__miss">Observation missing</span>'
          : `<span class="cx-log__n">+${row.arrivals}</span><span class="cx-log__n">${row.served}</span><span class="cx-log__n cx-log__n--strong">${row.waiting}</span>`}</button></li>`);
    }
    html(field('history'), rows.join(''));
    paintChart();
  }

  function paint() {
    paintCards();
    paintStage();
  }

  /* One loop drives the playhead and the camera, and sleeps when neither moves. */
  function tick(time) {
    const dt = Math.min(0.1, (time - last) / 1000);
    last = time;
    if (state.playing) {
      const key = forecast() ? 'tc' : 't';
      state[key] = Math.min(state.playTo, state[key] + dt * RATE);
      if (state[key] >= state.playTo) state.playing = false;
    }
    if (tween) {
      const k = Math.min(1, (time - tween.start) / tween.ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      for (const name of Object.keys(tween.to)) view[name] = tween.from[name] + (tween.to[name] - tween.from[name]) * e;
      if (k >= 1) tween = null;
    }
    paint();
    raf = state.playing || tween ? requestAnimationFrame(tick) : 0;
  }
  function wake() {
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }

  function play(from, to) {
    const key = forecast() ? 'tc' : 't';
    if (reduced.matches) { state[key] = to; state.playing = false; paint(); return; }
    state[key] = from;
    state.playTo = to;
    state.playing = true;
    wake();
  }
  function glide(to, ms = 900) {
    if (reduced.matches) { Object.assign(view, to); tween = null; paint(); return; }
    tween = { from: { ...view }, to, start: performance.now(), ms };
    wake();
  }
  function setFocus(id) {
    state.focus = state.focus === id ? null : id;
    if (!state.focus) { glide({ zoom: 1, focus: 0 }); return; }
    const z = ZONES[state.focus];
    glide({ zoom: floating.matches ? 1.9 : 2.3, focus: 1, tx: (z.x0 + z.x1) / 2, ty: (z.y0 + z.y1) / 2 - 0.6 });
  }
  function setStage(stage) {
    state.stage = stage;
    if (stage < 2) state.compare = false;
    state.tc = END;
    state.t = stage * 60;
    state.seen = stage * 60;
    play(stage * 60, (stage + 1) * 60);
    paint();
  }
  function retrack() {
    const demand = Number(field('demand').value);
    tracks = [buildTrack(demand, 1), buildTrack(demand, 2)];
  }

  field('observe').addEventListener('click', () => setStage(0));
  field('rush').addEventListener('click', () => setStage(1));
  field('respond').addEventListener('click', () => {
    setStage(2);
    field('play').focus({ preventScroll: true });
  });
  field('play').addEventListener('click', () => {
    if (state.playing) { state.playing = false; paint(); return; }
    const t = now(), end = limit();
    if (t < end - 1e-6) play(t, end);
    else play(forecast() ? 120 : state.stage * 60, end);
  });
  scrub.addEventListener('input', () => {
    state.playing = false;
    state[forecast() ? 'tc' : 't'] = Number(scrub.value);
    paint();
  });
  /* The chart is the scrubber: a press or a drag anywhere on it moves the playhead. */
  const chart = field('chart');
  const seek = (event) => {
    const box = chart.getBoundingClientRect();
    const t = Math.round((event.clientX - box.left) / box.width * END);
    state.playing = false;
    state[forecast() ? 'tc' : 't'] = Math.min(limit(), Math.max(lower(), t));
    paint();
  };
  chart.addEventListener('pointerdown', (event) => {
    if (state.interrupted || event.button) return;
    chart.setPointerCapture(event.pointerId);
    chart.dataset.dragging = 'true';
    seek(event);
  });
  chart.addEventListener('pointermove', (event) => { if (chart.dataset.dragging === 'true') seek(event); });
  const release = () => { chart.dataset.dragging = 'false'; };
  chart.addEventListener('pointerup', release);
  chart.addEventListener('pointercancel', release);

  field('demand').addEventListener('input', () => { retrack(); paint(); });
  field('link-toggle').addEventListener('click', () => {
    state.interrupted = !state.interrupted;
    state.playing = false;
    paint();
  });
  field('compare-toggle').addEventListener('click', () => {
    state.compare = !state.compare;
    state.focus = null;
    Object.assign(view, { zoom: 1, focus: 0 });
    tween = null;
    if (state.compare && state.stage === 1) play(120, END);
    else { state.playing = false; state.tc = END; }
    paint();
  });
  field('history').addEventListener('click', (event) => {
    const row = event.target.closest('[data-jump]');
    if (!row || state.interrupted) return;
    state.playing = false;
    if (state.compare && state.stage === 1) state.compare = false;
    state.t = Number(row.dataset.jump);
    paint();
  });
  for (const button of rail) button.addEventListener('click', () => setFocus(button.dataset.focus));
  for (const id of Object.keys(badges)) badges[id].addEventListener('click', () => setFocus(id));
  field('view-toggle').addEventListener('click', () => {
    const flat = field('view-toggle').getAttribute('aria-pressed') === 'true';
    glide({ ...(flat ? VIEWS.tilt : VIEWS.plan) });
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || document.querySelector(':popover-open')) return;
    if (state.focus) setFocus(state.focus);
    else if (state.compare) field('compare-toggle').click();
  });

  /* Drag the model to turn and tilt it. A press that does not travel is a click on a zone. */
  stageEl.addEventListener('pointerdown', (event) => {
    if (event.button || !event.target.closest('.cx-plan')) return;
    state.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: view.yaw, pitch: view.pitch, moved: false, zone: plans[0].zoneAt(event) };
  });
  window.addEventListener('pointermove', (event) => {
    const d = state.drag;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x, dy = event.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved && event.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) { state.drag = null; return; }
    d.moved = true;
    stageEl.dataset.turning = 'true';
    tween = null;
    view.yaw = Math.min(LIMITS.yaw, Math.max(-LIMITS.yaw, d.yaw + dx * 0.004));
    view.pitch = Math.min(LIMITS.pitchMax, Math.max(LIMITS.pitchMin, d.pitch + dy * 0.004));
    paint();
  });
  const drop = (event) => {
    const d = state.drag;
    if (!d || d.id !== event.pointerId) return;
    state.drag = null;
    stageEl.dataset.turning = 'false';
    if (!d.moved && d.zone && event.type === 'pointerup') setFocus(d.zone);
  };
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', drop);
  stageEl.addEventListener('dblclick', (event) => {
    if (!event.target.closest('.cx-plan')) return;
    state.focus = null;
    glide({ ...VIEWS.tilt, zoom: 1, focus: 0 });
  });

  new ResizeObserver(() => { chartKey = ''; paint(); }).observe(stageEl);
  new ResizeObserver(() => { chartKey = ''; paint(); }).observe(field('chart'));
  floating.addEventListener('change', paint);
  document.fonts.ready.then(paint);
  document.documentElement.dataset.ready = 'true';
  paint();
}

if (typeof document !== 'undefined') boot();
