import { renderFloorPlan } from './plan.js';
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
let view = 'incident';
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
  extras.querySelector('[data-zone]').textContent = (view === 'overview' || view === 'incident') ? '' : interrupted ? `${names[view]} · reading unknown` : `${names[view]} · ${counts[view]} waiting`;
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
