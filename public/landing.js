import { renderFloorPlan, glyph } from './plan.js';
import { simulateMinute, floorState, zoneReadings, STATE_WORD } from './model.js';

const byId = id => document.getElementById(id);
const DASH = '–';
const STORE = 'https://omniflow.m-naim.workers.dev/';
const page = document.body;
const world = byId('world');
const fallback = byId('fallback');
const decision = byId('decision');
const action = byId('action');
const enter = byId('enter');
const restore = byId('restore');
const replayButton = byId('replay');
const keepLane = document.querySelector('.flow-keep');
const linkButton = byId('link');
const rail = byId('rail');
// The story so far: an ordinary minute, then the rush minute that ends with nine people waiting.
const calm = simulateMinute(3, 6, 1);
const surge = simulateMinute(calm.waiting, 12, 1);
const history = [
  ...Array.from({length: 60}, (_, second) => simulateMinute(3, 6, 1, second).waiting),
  ...Array.from({length: 61}, (_, second) => simulateMinute(calm.waiting, 12, 1, second).waiting)
];
let stage = 1;
let lanes = 1;
let arrivals = 6;
let interrupted = false;
let scene;
let view = 'incident';
let elapsed = 60;
let timer = null;
let decidedAt = 0;
// While the rush is replayed, the second of the story on screen (0 to 120). Otherwise null: the floor shows now.
let past = null;
let rewind = null;

const clock = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');

// Next-minute arrivals: one radio group. Arrow keys move the choice, as in any radio group.
const demand = [...document.querySelectorAll('[data-demand]')];
function setArrivals(value) {
  if (interrupted) return;
  arrivals = value;
  render();
}
demand.forEach((button, index) => {
  button.addEventListener('click', () => setArrivals(Number(button.dataset.demand)));
  button.addEventListener('keydown', event => {
    const step = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[event.key];
    if (!step || interrupted) return;
    event.preventDefault();
    const next = demand[(index + step + demand.length) % demand.length];
    next.focus();
    setArrivals(Number(next.dataset.demand));
  });
});

// The simulated uplink. Cut, every reading on the page becomes unknown until it is restored.
function toggleLink() { interrupted = !interrupted; render(); }
linkButton.addEventListener('click', toggleLink);
restore.addEventListener('click', () => { if (interrupted) toggleLink(); (stage === 1 ? action : enter).focus({preventScroll: true}); });

// Floor views: the rail, the call-outs and a tap on the floor all land here.
function inspect(zone) {
  if (!['overview', 'checkout', 'passage', 'entrance'].includes(zone)) return;
  // Leaving a zone returns to the opening view: the whole floor on a wide screen, the queue on a phone.
  view = zone === 'overview' ? 'incident' : zone;
  scene?.setView?.(view);
  render();
}
rail.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
  const zone = button.dataset.view;
  inspect(zone !== 'overview' && view === zone ? 'overview' : zone);
}));

keepLane.addEventListener('click', () => dispatch(1));

// The response minute can be replayed or scrubbed once a choice is made.
const timeInput = byId('raya-time');
const bubble = byId('raya-clock');
const play = document.querySelector('[data-play]');
function pausePlayback() {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
}
// Before the choice, play shows how the floor got here: the ordinary minute, then the rush.
function stopRush() {
  if (rewind !== null) window.clearInterval(rewind);
  rewind = null;
  past = null;
}
function toggleRush() {
  if (interrupted || stage !== 1) return;
  if (rewind !== null) { stopRush(); render(); return; }
  past = 0;
  rewind = window.setInterval(() => {
    past += 1;
    if (past >= 120) stopRush();
    render();
  }, 90);
  render();
}
function togglePlayback() {
  if (stage === 1) { toggleRush(); return; }
  if (interrupted || stage !== 2) return;
  if (timer !== null) pausePlayback();
  else {
    if (elapsed === 60) elapsed = 0;
    timer = window.setInterval(() => {
      elapsed = Math.min(60, elapsed + 1);
      if (elapsed === 60) pausePlayback();
      render();
    }, 220);
  }
  render();
}
timeInput.addEventListener('input', () => {
  if (interrupted || stage !== 2) return;
  pausePlayback();
  elapsed = Number(timeInput.value);
  render();
});
play.addEventListener('click', togglePlayback);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || (timer === null && rewind === null)) return;
  pausePlayback();
  stopRush();
  render();
});

// The minute chart: what happened is a solid line, what a choice would do is dashed.
const chart = byId('chart-svg');
const head = byId('chart-head');
const mark = byId('chart-mark');
let TOP = 16;
function steps(values, from) {
  let d = '';
  values.forEach((value, index) => {
    const x = from + index, y = TOP - value;
    d += index === 0 ? `M${x} ${y}` : `H${x}` + (value !== values[index - 1] ? `V${y}` : '');
  });
  return d;
}
function bands(values, from) {
  let out = '', open = null;
  values.forEach((value, index) => {
    const over = value > 5 && index < values.length - 1;
    if (over && open === null) open = index;
    if (!over && open !== null) { out += `<rect class="tl__band" x="${from + open}" y="0" width="${index - open}" height="${TOP}"/>`; open = null; }
  });
  return out;
}
function drawChart() {
  const arm = count => Array.from({length: 61}, (_, second) => simulateMinute(surge.waiting, arrivals, count, second).waiting);
  const arms = [arm(1), arm(2)];
  const chosen = stage === 2 ? arms[lanes - 1] : null;
  const seen = chosen ? [...history, ...chosen.slice(1, elapsed + 1)] : past === null ? history : history.slice(0, past + 1);
  const end = seen.length - 1;
  // The scale follows the tallest line, so the chart uses its height.
  TOP = Math.max(10, ...history, ...arms[0], ...arms[1]) + 1;
  chart.setAttribute('viewBox', '0 0 180 ' + TOP);
  let ahead = '';
  if (!chosen) {
    ahead = `<path class="tl__ahead" d="${steps(arms[0], 120)}"/><path class="tl__ahead is-system" d="${steps(arms[1], 120)}"/>`;
    if (past !== null) ahead = `<path class="tl__later" d="${steps(history.slice(past), past)}"/>` + ahead;
  }
  else {
    ahead = `<path class="tl__ahead" d="${steps(arms[lanes === 2 ? 0 : 1], 120)}"/>`;
    if (elapsed < 60) ahead += `<path class="tl__ahead${lanes === 2 ? ' is-system' : ''}" d="${steps(chosen.slice(elapsed), 120 + elapsed)}"/>`;
  }
  chart.innerHTML = `${bands(seen, 0)}<path class="tl__area" d="${steps(seen, 0)}V${TOP}H0Z"/><line class="tl__limit" x1="0" x2="180" y1="${TOP - 5}" y2="${TOP - 5}"/>${ahead}<path class="tl__seen" d="${steps(seen, 0)}"/>`;
  head.style.left = (end / 180 * 100) + '%';
  mark.hidden = stage !== 2;
  mark.style.left = (120 / 180 * 100) + '%';
  mark.innerHTML = lanes === 2
    ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1l5 5-5 5-5-5z" fill="#2F5BEA" stroke="#FFFFFF" stroke-width="1.5" stroke-linejoin="round"/></svg>'
    : '<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="#FFFFFF" stroke="#14171C" stroke-width="2"/></svg>';
}

function updateTools(result) {
  if (interrupted || stage !== 2) pausePlayback();
  if (interrupted || stage !== 1) stopRush();
  const playing = timer !== null || rewind !== null;
  timeInput.hidden = stage !== 2;
  bubble.hidden = stage !== 2 && past === null;
  head.classList.toggle('is-fixed', stage !== 2);
  timeInput.disabled = interrupted;
  play.disabled = interrupted;
  timeInput.value = String(elapsed);
  bubble.textContent = stage === 2 ? elapsed + ' s' : past === null ? '' : '\u2212' + clock(120 - past);
  const playLabel = playing ? 'Pause' : stage === 1 ? 'Play the rush' : elapsed === 60 ? 'Play minute' : 'Resume';
  play.setAttribute('aria-label', playLabel);
  play.dataset.tip = playLabel;
  play.classList.toggle('is-playing', playing);
  timeInput.setAttribute('aria-valuetext', elapsed + ' seconds after the staffing choice');
  drawChart();

  // The rail: which view is held, and the state of each zone as a shape on its disc.
  const zones = zoneReadings(result.waiting);
  rail.querySelectorAll('[data-view]').forEach(button => {
    const zone = button.dataset.view;
    button.setAttribute('aria-pressed', String(zone === view || (zone === 'overview' && view === 'incident')));
    const dot = button.querySelector('[data-dot]');
    if (dot) {
      const kind = interrupted ? 'uncertain' : zones[zone].state;
      dot.innerHTML = kind === 'clear' ? '' : glyph(kind);
    }
  });

  // The link chip takes the word the zones carry while the signal is cut.
  linkButton.setAttribute('aria-pressed', String(interrupted));
  linkButton.setAttribute('aria-label', interrupted ? 'Simulated 5G uplink, link lost. Restore signal' : 'Simulated 5G uplink. Cut signal');
  linkButton.dataset.tip = interrupted ? 'Restore signal' : 'Cut signal';
  byId('link-word').textContent = interrupted ? STATE_WORD.uncertain : '5G';

  // One forecast row for each staffing choice, on the same arrivals.
  document.querySelectorAll('[data-arm]').forEach(row => {
    const count = Number(row.dataset.arm);
    const estimate = simulateMinute(surge.waiting, arrivals, count);
    row.classList.toggle('is-selected', stage === 2 && count === lanes && !interrupted);
    row.querySelector('.opt__bar').style.width = interrupted ? '0%' : estimate.passageSeconds / 60 * 100 + '%';
    row.querySelector('.opt__value').textContent = interrupted ? DASH : clock(estimate.passageSeconds);
    row.querySelector('.opt__left output').textContent = interrupted ? DASH : String(estimate.waiting);
    row.setAttribute('aria-label', interrupted ? `${count === 1 ? '1 lane' : '2 lanes'}: forecast unknown` : `${count === 1 ? '1 lane' : '2 lanes'}: walkway blocked ${estimate.passageSeconds} of the next 60 seconds, ${estimate.waiting} waiting after`);
    row.setAttribute('role', 'group');
  });
  demand.forEach(button => {
    const checked = Number(button.dataset.demand) === arrivals;
    button.disabled = interrupted;
    button.setAttribute('aria-checked', String(checked));
    button.tabIndex = checked ? 0 : -1;
  });
}

function current() {
  if (stage === 2) return simulateMinute(surge.waiting, arrivals, lanes, elapsed);
  if (past === null) return surge;
  return past <= 60 ? simulateMinute(3, 6, 1, past) : simulateMinute(calm.waiting, 12, 1, past - 60);
}

function render() {
  const result = current();
  const state = { stage, waiting: interrupted ? 0 : result.waiting, lanes: result.lanes, interrupted };
  const kind = interrupted ? 'uncertain' : floorState(result.waiting);
  page.dataset.stage = String(stage);
  page.dataset.stale = String(interrupted);
  byId('waiting').textContent = interrupted ? DASH : String(result.waiting);
  byId('lanes').textContent = String(result.lanes);
  const blockedSoFar = stage === 2 ? surge.passageSeconds + result.passageSeconds : past === null ? surge.passageSeconds : past <= 60 ? result.passageSeconds : calm.passageSeconds + result.passageSeconds;
  byId('blocked').textContent = interrupted ? DASH : clock(blockedSoFar);
  byId('headline').textContent = interrupted ? 'Signal interrupted' : stage === 1 ? (result.waiting > 5 ? 'The queue is spilling.' : 'The checkout line') : result.waiting > 5 ? 'The passage is still busy.' : 'The passage is clear.';
  decision.className = 'decision of-card is-' + kind;
  byId('status-glyph').innerHTML = glyph(kind);
  byId('status').textContent = STATE_WORD[kind];
  // One primary at a time: the staffing choice, then the way into the store. Cut, the way back to a reading.
  action.hidden = stage !== 1 || interrupted;
  keepLane.hidden = stage !== 1 || interrupted;
  enter.hidden = stage !== 2;
  restore.hidden = !interrupted;
  restore.className = 'of-btn ' + (stage === 1 ? 'of-btn--primary' : 'of-btn--secondary');
  byId('after').hidden = stage !== 2;
  updateTools(interrupted ? {waiting: 0} : result);
  renderFloorPlan(fallback, state, view === 'incident' ? 'overview' : view);
  scene?.update(state);
}

function replay() {
  view = 'incident';
  scene?.setView?.(view);
  stage = 1;
  lanes = 1;
  interrupted = false;
  render();
}

function dispatch(count) {
  if (stage !== 1 || interrupted) return;
  stopRush();
  const held = document.activeElement === action || document.activeElement === keepLane;
  elapsed = 60;
  stage = 2;
  lanes = count;
  decidedAt = performance.now();
  render();
  // The primary changes under the reader's finger, so focus follows it.
  if (held) enter.focus({preventScroll: true});
}

action.addEventListener('click', () => dispatch(2));
// A held or doubled key press that made the choice must not also leave the page.
enter.addEventListener('click', event => { if (performance.now() - decidedAt < 500) event.preventDefault(); });
replayButton.addEventListener('click', () => {
  const held = document.activeElement === replayButton;
  replay();
  if (held) action.focus({preventScroll: true});
});
enter.href = STORE;

render();
async function loadWorld() {
  try {
    const { mountWorld } = await import('./world.js');
    scene = await mountWorld(world, {onSelect: inspect, frame: byId('frame')});
    if (!scene || typeof scene.update !== 'function') throw new Error('Scene unavailable');
    render();
    page.dataset.render = 'ready';
    scene.arrive?.();
    world.querySelector('canvas')?.addEventListener('webglcontextlost', () => {
      scene = undefined;
      page.dataset.render = 'fallback';
      render();
    }, {once:true});
  } catch {
    scene?.dispose?.();
    scene = undefined;
    page.dataset.render = 'fallback';
  }
}
loadWorld();
