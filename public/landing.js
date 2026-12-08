import { simulateMinute } from './model.js';

const byId = id => document.getElementById(id);
const world = byId('world');
const fallback = byId('fallback');
const action = byId('action');
const reset = byId('reset');
const surge = simulateMinute(simulateMinute(3, 6, 1).waiting, 12, 1);
let stage = 1;
let lanes = 1;
let arrivals = 6;
let interrupted = false;
let scene;
const extras = byId('extras');
function addControlsStyle() {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./controls.css', import.meta.url);
  document.head.append(css);
}
addControlsStyle();
extras.innerHTML = `<details class="flow-tools"><summary>Scenario controls</summary><div class="flow-tools-body"><fieldset class="flow-demand"><legend>Next minute arrivals</legend><div class="flow-chips"><button type="button" data-demand="3">Quiet · 3</button><button type="button" data-demand="6">Steady · 6</button><button type="button" data-demand="12">Surge · 12</button></div></fieldset><output class="flow-hint" data-forecast></output></div></details>`;
const panel = extras.querySelector('.flow-tools-body');
extras.querySelectorAll('[data-demand]').forEach(button => button.addEventListener('click', () => {
  if (interrupted) return;
  arrivals = Number(button.dataset.demand);
  render();
}));
panel.insertAdjacentHTML('beforeend', `<figure class="flow-compare"><figcaption>60-second forecast · same arrivals</figcaption><div class="flow-arm" data-arm="1"><b>1 lane</b><span class="flow-track"><i></i></span><output></output></div><div class="flow-arm" data-arm="2"><b>2 lanes</b><span class="flow-track"><i></i></span><output></output></div></figure>`);
panel.insertAdjacentHTML('beforeend', `<div class="flow-link"><span>Simulated uplink</span><button type="button" data-link>Cut signal</button></div>`);
const linkButton = extras.querySelector('[data-link]');
linkButton.addEventListener('click', () => { interrupted = !interrupted; render(); });
panel.insertAdjacentHTML('beforeend', `<fieldset><legend>Inspect floor</legend><div class="flow-chips"><button type="button" data-view="overview">Overview</button><button type="button" data-view="checkout">Tills</button><button type="button" data-view="passage">Walkway</button><button type="button" data-view="entrance">Entrance</button></div><output class="flow-zone" data-zone></output></fieldset>`);
let view = 'overview';
function inspect(zone) {
  if (!['overview', 'checkout', 'passage', 'entrance'].includes(zone)) return;
  view = zone;
  scene?.setView?.(zone);
  render();
}
extras.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => inspect(button.dataset.view)));
const keepLane = document.createElement('button');
keepLane.type = 'button';
keepLane.className = 'flow-keep';
keepLane.textContent = 'Keep one lane';
action.after(keepLane);
keepLane.addEventListener('click', () => dispatch(1));
panel.insertAdjacentHTML('beforeend', `<div class="flow-time" hidden><label for="raya-time">Response replay</label><output id="raya-clock" for="raya-time">60 s</output><input id="raya-time" type="range" min="0" max="60" value="60" step="1" aria-label="Seconds after the staffing choice"><button type="button" data-play>Play minute</button></div>`);
const replayTools = extras.querySelector('.flow-time');
const timeInput = byId('raya-time');
const clock = byId('raya-clock');
const play = extras.querySelector('[data-play]');
let elapsed = 60;
let timer = null;
function pausePlayback() {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
}
function togglePlayback() {
  if (interrupted || stage !== 2) return;
  if (timer !== null) pausePlayback();
  else {
    if (elapsed === 60) elapsed = 0;
    timer = window.setInterval(() => {
      elapsed = Math.min(60, elapsed + 1);
      if (elapsed === 60) pausePlayback();
      render();
    }, 300);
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
document.addEventListener('visibilitychange', () => { if (document.hidden && timer !== null) { pausePlayback(); render(); } });
function updateTools() {
  if (interrupted || stage !== 2) pausePlayback();
  replayTools.hidden = stage !== 2;
  timeInput.disabled = interrupted;
  play.disabled = interrupted;
  timeInput.value = String(elapsed);
  clock.textContent = elapsed + ' s';
  play.textContent = timer !== null ? 'Pause' : elapsed === 60 ? 'Play minute' : 'Resume';
  timeInput.setAttribute('aria-valuetext', elapsed + ' seconds after the staffing choice');
  keepLane.hidden = stage !== 1;
  keepLane.disabled = interrupted;
  extras.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  const queue = current().waiting;
  const counts = { checkout: Math.min(5, queue), passage: Math.max(0, Math.min(3, queue - 5)), entrance: Math.max(0, queue - 8) };
  const names = {checkout:'Tills', passage:'Walkway', entrance:'Entrance'};
  extras.querySelector('[data-zone]').textContent = view === 'overview' ? '' : interrupted ? `${names[view]} · reading unknown` : `${names[view]} · ${counts[view]} waiting`;
  linkButton.textContent = interrupted ? 'Restore signal' : 'Cut signal';
  linkButton.setAttribute('aria-pressed', String(interrupted));
  extras.querySelectorAll('[data-arm]').forEach(row => {
    const estimate = simulateMinute(surge.waiting, arrivals, Number(row.dataset.arm));
    row.querySelector('i').style.width = interrupted ? '0%' : estimate.waiting / 16 * 100 + '%';
    row.querySelector('output').textContent = interrupted ? 'Unknown' : `${estimate.waiting} waiting · ${estimate.passageSeconds}s spill`;
  });
  extras.querySelectorAll('[data-demand]').forEach(button => {
    button.disabled = interrupted;
    button.setAttribute('aria-pressed', String(Number(button.dataset.demand) === arrivals));
  });
  extras.querySelector('[data-forecast]').textContent = interrupted ? 'Forecast paused' : `Two-lane forecast · ${simulateMinute(surge.waiting, arrivals, 2).waiting} waiting after 60 s`;
}


function floorPlan({waiting, interrupted, lanes}) {
  const points = [[305,171],[290,182],[274,194],[259,205],[242,219],[223,231],[205,244],[189,256],[171,270],[153,283],[134,296],[116,308],[98,321],[80,333],[63,345]];
  const front = '#c06f40';
  const back = '#e8ab78';
  function counter(x, y, open) {
    return `<g transform="translate(${x} ${y})"><path d="M0 0l36 18 51-32-36-17z" fill="${open ? '#70ccac' : back}"/><path d="M0 0v18l36 19V18z" fill="${open ? '#398675' : front}"/><path d="M36 18l51-32V4L36 37z" fill="${open ? '#285e56' : '#915038'}"/><path d="M31 2v-16l20-12v16z" fill="#233e3c"/></g>`;
  }
  const people = interrupted ? '' : points.slice(0, waiting).map(([x,y], i) => {
    const fill = ['#f0b66a','#83c6b6','#d4886f','#a2adce'][i%4];
    return `<g transform="translate(${x} ${y})"><ellipse cy="2" rx="8" ry="3.5" fill="#30473c" opacity=".36"/><path d="M-4-6v7m8-7v7" stroke="#374246" stroke-width="3"/><path d="M0-18v13" stroke="${fill}" stroke-width="9" stroke-linecap="round"/><circle cy="-23" r="4.8" fill="${['#c68e62','#a66e4f','#d7a478'][i%3]}"/></g>`;
  }).join('');
  const crop = { overview:'0 0 600 390', checkout:'238 70 280 182', passage:'112 134 306 199', entrance:'18 203 287 186' }[view];
  fallback.innerHTML = `<svg viewBox="${crop}" width="100%" height="100%" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><defs><pattern id="tiles" width="36" height="23" patternUnits="userSpaceOnUse"><path d="m0 0 36 23m0-23L0 23" stroke="#ddd4b5" stroke-width=".9" opacity=".5"/></pattern><linearGradient id="slab" x2="0" y2="1"><stop stop-color="#8f957f"/><stop offset="1" stop-color="#556a60"/></linearGradient></defs><path d="M36 226 274 72 561 202 326 359z" fill="#10231e" opacity=".3" transform="translate(0 14)"/><path d="M36 216 326 349 561 192v12L326 364 36 229z" fill="#59655b"/><path d="M36 216 274 62 561 192 326 349z" fill="url(#slab)"/><path d="M36 216 274 62 561 192 326 349z" fill="url(#tiles)"/><path d="M105 218 353 70m-216 164L385 85" stroke="#fdf0b6" stroke-width="2" opacity=".6"/><path d="m130 267 223-155" stroke="${interrupted?'#a9aaa0':waiting>5?'#f4ae60':'#90dbb9'}" stroke-width="25" opacity=".34"/><path d="m130 267 223-155" stroke="#fff0bf" stroke-dasharray="6 7" opacity=".75"/>${counter(302,150,true)}${counter(372,182,lanes===2)}${people}</svg>`;
}

function current() {
  return stage === 1 ? surge : simulateMinute(surge.waiting, arrivals, lanes, elapsed);
}

function render() {
  const result = current();
  const state = { stage, waiting: interrupted ? 0 : result.waiting, lanes: result.lanes, interrupted };
  document.body.dataset.stage = String(stage);
  document.body.dataset.stale = String(interrupted);
  byId('waiting').textContent = interrupted ? '—' : String(result.waiting);
  byId('lanes').textContent = String(result.lanes);
  byId('headline').textContent = interrupted ? 'Signal interrupted' : stage === 1 ? 'The queue is spilling.' : result.waiting > 5 ? 'The passage is still busy.' : 'The passage is clear.';
  byId('instruction').textContent = interrupted ? 'Restore the feed to check the queue.' : stage === 1 ? 'A second staffed lane is ready.' : `${result.served} served in ${elapsed} seconds.`;
  byId('status').textContent = interrupted ? 'Last reading stale' : stage === 1 ? 'Spill detected' : result.waiting > 5 ? 'Passage occupied' : 'Flow restored';
  action.textContent = stage === 1 ? 'Open lane 2' : 'Replay rush';
  action.setAttribute('aria-disabled', String(interrupted));
  updateTools();
  floorPlan(state);
  scene?.update(state);
}

function replay() {
  view = 'overview';
  scene?.setView?.(view);
  stage = 1;
  lanes = 1;
  interrupted = false;
  render();
}

function dispatch(count) {
  if (stage !== 1 || interrupted) return;
  elapsed = 60;
  stage = 2;
  lanes = count;
  render();
}

action.addEventListener('click', event => {
  event.preventDefault();
  if (interrupted) return;
  if (stage === 1) dispatch(2);
  else replay();
});
reset.addEventListener('click', event => { event.preventDefault(); replay(); });

document.body.dataset.render = 'fallback';
render();
async function loadWorld() {
  try {
    const { mountWorld } = await import('./world.js');
    scene = await mountWorld(world, {onSelect: inspect});
    if (!scene || typeof scene.update !== 'function') throw new Error('Scene unavailable');
    render();
    document.body.dataset.render = 'ready';
    fallback.hidden = true;
    world.querySelector('canvas')?.addEventListener('webglcontextlost', () => {
      scene = undefined;
      document.body.dataset.render = 'fallback';
      fallback.hidden = false;
      render();
    }, {once:true});
  } catch {
    scene?.dispose?.();
    scene = undefined;
    document.body.dataset.render = 'fallback';
    fallback.hidden = false;
  }
}
loadWorld();
