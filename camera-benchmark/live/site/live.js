import { createScene, GLYPH } from './scene.js';
import { qrMatrix, qrPath } from './qr.js';
import { roundTripChart, sampleChart } from './charts.js';

const DASH = '–';
const SESSION_MS = 1800000;
const el = id => document.getElementById(id);
function write(id, value) {
  if (el(id).textContent !== value) el(id).textContent = value;
}
// A number and its unit; a dash and no unit when the value is unknown.
function reading(id, value) {
  write(id, value === null ? DASH : String(value));
  const unit = el(id).nextElementSibling;
  if (unit) unit.hidden = value === null;
}
// A confirmation fades after a few seconds; a problem stays until the next action replaces it.
const fading = {};
function note(id, text, stay = false) {
  write(id, text);
  clearTimeout(fading[id]);
  if (text && !stay) fading[id] = setTimeout(() => write(id, ''), 6000);
}
function say(text, problem = false) {
  note('message', text, problem);
  el('message').classList.toggle('is-problem', problem);
}
function link(id, role, secret) {
  const url = new URL('./', location.href);
  url.hash = new URLSearchParams({ id, [role]: secret }).toString();
  return url.href;
}
function readLocal(key) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
function saveLocal(key, value) {
  try { sessionStorage.setItem(key, value); } catch { /* The current tab can still run. */ }
}
const fragment = new URLSearchParams(location.hash.slice(1));
let sessionId = fragment.get('id');
let credential = fragment.get('publisher') || fragment.get('viewer');
const path = suffix => '/api/sessions/' + sessionId + suffix;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const clock = n => new Date(n).toLocaleTimeString();
const duration = ms => (Math.max(0, ms) / 1000).toFixed(1);
const minutes = ms => {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
};
const ended = error => [401, 403, 404, 410].includes(error.status);
function unavailable(error) {
  if (ended(error)) return 'Session unavailable. Create a fresh session and pair the devices again.';
  if (error.status === 409) return 'The service rejected a changed or late reading. Check the device clock and use one sender per session.';
  if (error.status === 429) return 'The service is busy. Wait briefly and try again.';
  return 'Service unreachable. Check connectivity before continuing.';
}
async function request(url, method = 'GET', data, secret, csv = false) {
  const headers = {};
  if (secret) headers.Authorization = 'Bearer ' + secret;
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), csv ? 30000 : 6000);
  const started = performance.now();
  try {
    const response = await fetch(url, {
      method, headers, body: data === undefined ? undefined : JSON.stringify(data),
      cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: abort.signal
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw Object.assign(new Error(detail.error || 'Request failed'), { status: response.status });
    }
    const body = csv ? await response.blob() : await response.json();
    return { body, serverDate: Date.parse(response.headers.get('Date')), rtt: Math.round(performance.now() - started) };
  } finally { clearTimeout(timer); }
}

// The bench: what each device and each half of the link is known to be doing, drawn from the values below only.
const scene = createScene(el('scene'), { phone: el('call-phone'), relay: el('call-relay'), monitor: el('call-monitor') });
function bench(state, edge) {
  scene.set(state);
  for (const name of ['phone', 'relay', 'monitor']) el('call-' + name).dataset.state = state[name];
  el('self-phone').hidden = state.self !== 'phone';
  el('self-monitor').hidden = state.self !== 'monitor';
  write('relay-edge', edge || '');
  el('relay-edge').hidden = !edge;
  const words = { ghost: 'not observed', live: 'live', stale: 'not answering' };
  el('scene').setAttribute('aria-label', 'Sender phone ' + words[state.phone] + ', relay ' + (edge || words[state.relay])
    + ', supervisor screen ' + words[state.monitor]);
}
function layout(animate) {
  if (getComputedStyle(el('scene')).position !== 'fixed') return scene.fit(null, animate);
  const margin = parseFloat(getComputedStyle(el('main')).paddingLeft);
  const rail = el('rail').getBoundingClientRect();
  const top = Math.max(document.querySelector('.of-topbar').getBoundingClientRect().bottom, rail.height ? rail.bottom : 0);
  const bottom = el('dock').hidden ? innerHeight - margin : el('dock').getBoundingClientRect().top;
  const side = el('side').getBoundingClientRect().left + parseFloat(getComputedStyle(el('side')).paddingLeft);
  scene.fit({ x: margin, y: top, w: side - margin * 2, h: bottom - top }, animate);
}
function show(view) {
  document.body.dataset.view = view;
  el('setup').hidden = true;
  el('restart').hidden = false;
  el('dock').hidden = false;
  el(view === 'sender' ? 'sender' : 'viewer').hidden = false;
  el(view === 'sender' ? 'sender-tiles' : 'viewer-tiles').hidden = false;
  el(view === 'sender' ? 'download' : 'export-log').hidden = false;
  el('score').hidden = view === 'sender';
  layout(true);
}
function measured() {
  if (!el('readings').hidden) return;
  el('readings').hidden = el('measured').hidden = false;
  layout(true);
}
// The network a sample entered Cloudflare through, as separate pills: organisation, AS number, edge.
function pills(host, labels) {
  const key = labels.map(l => l.text).join('|');
  if (host.dataset.key === key) return;
  host.dataset.key = key;
  host.replaceChildren(...labels.map(label => {
    const pill = document.createElement('span');
    pill.className = 'of-pill ' + (label.unknown ? 'of-pill--uncertain' : 'of-pill--line');
    pill.appendChild(document.createElement('span')).textContent = label.text;
    return pill;
  }));
}
function ingressPills(ingress) {
  const parts = ingress ? [ingress.organisation, ingress.asn ? 'AS' + ingress.asn : '', ingress.colo ? 'edge ' + ingress.colo : ''].filter(Boolean) : [];
  return parts.length ? parts.map(text => ({ text })) : [{ text: 'Ingress unavailable', unknown: true }];
}
function ingressLabel(ingress) {
  if (!ingress) return 'Ingress unavailable';
  const details = [ingress.organisation, ingress.asn ? 'AS' + ingress.asn : '', ingress.colo ? 'edge ' + ingress.colo : ''].filter(Boolean);
  return details.length ? 'Cloudflare ingress: ' + details.join(', ') : 'Ingress unavailable';
}

async function createTrial() {
  el('create').disabled = true;
  say('Creating the session…');
  try {
    const { body } = await request('/api/sessions', 'POST', {});
    sessionId = body.id;
    credential = body.viewer;
    const sender = link(sessionId, 'publisher', body.publisher);
    saveLocal('trial-pair', JSON.stringify({ id: sessionId, sender, expiresAt: body.expiresAt }));
    history.replaceState(null, '', link(sessionId, 'viewer', credential));
    say('');
    supervisor(sender);
  } catch (error) {
    say(unavailable(error), true);
    el('create').disabled = false;
  }
}
function copyField(field) {
  navigator.clipboard.writeText(el(field).value).then(
    () => note('copy-status', 'Private link copied.'),
    () => revealField(field)
  );
}
function expand(button, panel, open) {
  el(panel).hidden = !open;
  el(button).setAttribute('aria-expanded', String(open));
}
function revealField(field) {
  expand('pair-toggle', 'pair-body', true);
  expand('links-toggle', 'credentials', true);
  el(field).focus();
  el(field).select();
  note('copy-status', 'Copy the selected private link.', true);
}
function pairing(sender) {
  el('pair').hidden = false;
  el('viewer-url').value = link(sessionId, 'viewer', credential);
  if (sender) {
    el('sender-url').value = sender;
    el('cli').value = "--pair-url '" + sender + "'";
    el('sender-fields').hidden = false;
    el('copy-sender').hidden = false;
    // The same private link as a code, so the phone can open it without anything being typed or sent.
    const code = qrPath(qrMatrix(sender));
    el('qr-code').setAttribute('viewBox', '0 0 ' + code.size + ' ' + code.size);
    el('qr-modules').setAttribute('d', code.d);
    el('qr').hidden = false;
  }
  for (const role of ['sender', 'viewer']) {
    el('copy-' + role).onclick = () => navigator.clipboard ? copyField(role + '-url') : revealField(role + '-url');
  }
  el('pair-toggle').onclick = () => expand('pair-toggle', 'pair-body', el('pair-body').hidden);
  el('links-toggle').onclick = () => expand('links-toggle', 'credentials', el('credentials').hidden);
}

const recorded = [];
function exportRun() {
  const columns = ['frame','seq','source','sentAt','receivedAt','rttMs','queueCount','passageCount','network','asn','organisation','colo'];
  function cell(value) {
    let text = String(value ?? '');
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  const lines = [columns.join(','), ...recorded.map(r => columns.map(k => cell(r[k])).join(','))];
  saveCsv(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }), 'omniflow-trial');
}
function saveCsv(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name + '-' + Date.now() + '.csv';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
let planned = 0;
const drawRoundTrips = roundTripChart(el('plot'));
function summarize() {
  const times = recorded.map(r => r.rttMs);
  write('acked', String(times.length));
  write('acked-of', planned ? ' /' + planned : '');
  el('download').disabled = !times.length;
  let median = null;
  if (times.length) {
    const sorted = times.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }
  drawRoundTrips(planned, times, median);
  const summary = median === null ? '' : 'Median HTTP round trip: ' + median + ' ms across ' + times.length + ' acknowledged samples.';
  el('plot').setAttribute('aria-label', summary || 'No samples acknowledged yet');
  if (el('summary').dataset.key === summary) return;
  el('summary').dataset.key = summary;
  el('summary').replaceChildren();
  if (median === null) return;
  el('summary').append('Median ');
  const value = el('summary').appendChild(document.createElement('span'));
  value.className = 'of-strong';
  value.textContent = median + ' ms';
}

let running = false;
let sending = false;
const savedSequence = Number(readLocal('trial-seq-' + sessionId));
let sequence = Number.isSafeInteger(savedSequence) && savedSequence > 0 ? savedSequence : Date.now();
const network = () => el('network').dataset.value;
function lockNetwork(locked) {
  for (const option of el('network').children) option.disabled = locked;
}
const senderBench = { phone: 'live', relay: 'ghost', monitor: 'ghost', linkA: 'none', linkB: 'none', self: 'phone', level: 'idle', phoneCounts: {}, progress: null };
function drawSender(change, edge) {
  Object.assign(senderBench, change);
  bench(senderBench, edge === undefined ? el('relay-edge').textContent : edge);
}
async function replay() {
  if (sending) return;
  sending = running = true;
  el('replay').disabled = true;
  lockNetwork(true);
  el('stop').disabled = false;
  let expired = false;
  let priorRtt = null;
  recorded.length = 0;
  summarize();
  reading('frame', null);
  reading('sender-rtt', null);
  reading('receipt', null);
  write('sender-state', 'Loading the sampled camera counts…');
  try {
    const { body } = await request('./replay.json');
    planned = body.frames.length;
    summarize();
    drawSender({ phoneCounts: {}, progress: { done: 0, total: planned } });
    for (const frame of body.frames) {
      if (!running) break;
      const tick = performance.now();
      const data = { seq: ++sequence, observedAt: Date.now(), queueCount: frame.queueCount, passageCount: frame.passageCount,
        source: 'benchmark-replay', network: network(), priorRttMs: priorRtt,
        clipId: body.clipId, mediaTimeMs: Math.round(frame.frame * 1000 / body.fps) };
      // Reserve the number before sending. A lost acknowledgement can never reuse it for a different observation.
      saveLocal('trial-seq-' + sessionId, String(sequence));
      const ack = await request(path('/events'), 'POST', data, credential);
      priorRtt = ack.rtt;
      recorded.push({ frame: frame.frame, seq: data.seq, source: data.source, sentAt: data.observedAt, receivedAt: ack.body.receivedAt,
        rttMs: ack.rtt, queueCount: data.queueCount, passageCount: data.passageCount, network: data.network,
        asn: ack.body.ingress?.asn, organisation: ack.body.ingress?.organisation, colo: ack.body.ingress?.colo });
      reading('frame', frame.frame);
      reading('sender-rtt', ack.rtt);
      reading('receipt', clock(ack.body.receivedAt));
      write('sender-state', 'Sample acknowledged.');
      pills(el('origin'), ingressPills(ack.body.ingress));
      el('origin').setAttribute('aria-label', ingressLabel(ack.body.ingress));
      summarize();
      measured();
      drawSender({ relay: 'live', linkA: 'live', phoneCounts: { queue: data.queueCount, passage: data.passageCount },
        progress: { done: recorded.length, total: planned } }, ack.body.ingress?.colo || '');
      scene.pulse(['a']);
      if (running && recorded.length < body.frames.length) await sleep(Math.max(0, 1000 - (performance.now() - tick)));
    }
    write('sender-state', running ? 'Replay complete.' : 'Replay stopped.');
  } catch (error) {
    expired = ended(error);
    write('sender-state', unavailable(error) + ' Replay stopped.');
    drawSender({ relay: 'stale', linkA: 'stale' }, '');
  } finally {
    sending = running = false;
    el('stop').disabled = true;
    el('replay').disabled = expired;
    lockNetwork(false);
  }
}
function senderView() {
  show('sender');
  drawSender({});
  el('replay').onclick = replay;
  el('download').onclick = exportRun;
  el('stop').onclick = () => {
    running = false;
    el('stop').disabled = true;
    write('sender-state', 'Stopping after any outstanding request.');
  };
  const options = Array.from(el('network').children);
  const choose = option => {
    if (option.disabled) return;
    el('network').dataset.value = option.dataset.network;
    for (const other of options) {
      other.setAttribute('aria-checked', String(other === option));
      other.tabIndex = other === option ? 0 : -1;
    }
    option.focus();
  };
  el('network').onclick = event => { const option = event.target.closest('[role="radio"]'); if (option) choose(option); };
  el('network').onkeydown = event => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    choose(options[(options.indexOf(document.activeElement) + step + options.length) % options.length]);
  };
  // How many samples the replay holds, so the empty slots can be drawn before the first one is sent.
  request('./replay.json').then(({ body }) => {
    if (sending || !Array.isArray(body.frames)) return;
    planned = body.frames.length;
    summarize();
    drawSender({ progress: { done: recorded.length, total: planned } });
  }, () => { /* The replay reports a missing file itself. */ });
}

let snapshot = null;
let serverAtRead = 0;
let receivedLocally = 0;
let lastDecision = null;
let readTask = null;
let acting = false;
let closed = false;
let nextPoll;
let answered = false;
let seenSeq = null;
let seenCandidate = null;
let seenDecision = null;
let chartKey = '';
const seen = [];
const glyphs = { ...GLYPH, uncertain: GLYPH.uncertain.replace('s-hatch', 'of-hatch'),
  idle: '<circle cx="8" cy="8" r="6.2" fill="none" stroke="#9AA2AE" stroke-width="1.5" stroke-dasharray="2.6 2.27"/>' };
const drawSamples = sampleChart(el('plot'), glyphs, matchMedia('(max-width: 899px)').matches ? 16 : 32);
const serverNow = () => serverAtRead + (performance.now() - receivedLocally);
function freshEvent() {
  const e = snapshot?.event;
  return e && navigator.onLine && snapshot.status !== 'stale' && Number.isFinite(serverAtRead) && serverNow() < snapshot.expiresAt
    && serverNow() - Math.min(e.receivedAt, e.observedAt) < 10_000;
}
function canAct() {
  return !closed && navigator.onLine && freshEvent() && snapshot.status === 'candidate' && Number.isFinite(snapshot.candidateAt) && !snapshot.decision;
}
function drawViewer() {
  const fresh = freshEvent();
  const e = snapshot?.event;
  const current = snapshot && Number.isFinite(serverAtRead) ? serverNow() : null;
  el('confirm').disabled = el('dismiss').disabled = acting || !canAct();
  reading('queue', fresh ? e.queueCount : null);
  reading('passage', fresh ? e.passageCount : null);
  reading('age', e && current !== null ? duration(current - e.receivedAt) : null);
  reading('viewer-rtt', fresh && e.priorRttMs != null ? Math.round(e.priorRttMs) : null);
  const labels = { camera: 'Device-reported camera', recording: 'Device-reported recording', 'benchmark-replay': 'Lisbon benchmark replay' };
  if (e) {
    pills(el('origin'), [{ text: labels[e.source] || 'Source unknown' }, { text: e.network === '5g-reported' ? 'Operator reports 5G' : 'Radio unspecified' }, ...ingressPills(e.ingress)]);
    el('origin').setAttribute('aria-label', ingressLabel(e.ingress));
  }
  el('clock').hidden = !(snapshot && current !== null);
  if (snapshot && current !== null) {
    const age = minutes(current - (snapshot.expiresAt - SESSION_MS));
    if (el('lifetime').dataset.key !== age) {
      el('lifetime').dataset.key = age;
      const total = document.createElement('span');
      total.className = 'of-faint';
      total.textContent = ' / ' + minutes(SESSION_MS);
      el('lifetime').replaceChildren(age, total);
      el('clock').dataset.tip = 'Expires at ' + clock(snapshot.expiresAt);
      el('clock').setAttribute('aria-label', 'Session age ' + age + ' of ' + minutes(SESSION_MS) + '. Expires at ' + clock(snapshot.expiresAt) + '.');
    }
  }
  let health = 'Feed unavailable. Current occupancy is unknown.';
  let level = 'uncertain';
  let word = 'Uncertain';
  if (closed) health = 'Session unavailable. Create a new session to continue.';
  else if (snapshot && !e) [health, level, word] = ['Waiting for the first sample.', 'idle', 'Waiting'];
  else if (fresh) {
    [health, level, word] = { candidate: ['Candidate obstruction. Check the floor.', 'blocked', 'Blocked'],
      clear: ['No sustained obstruction detected.', 'clear', 'Clear'],
      waiting: ['Checking whether the overlap persists.', 'spilling', 'Spilling'] }[snapshot.status] || [health, level, word];
  } else if (e) health = 'Reading is stale. Current occupancy is unknown.';
  write('health', health);
  write('state-word', word);
  if (el('viewer').dataset.level !== level) {
    el('viewer').dataset.level = level;
    el('viewer').classList.remove('is-clear', 'is-spilling', 'is-blocked', 'is-uncertain');
    if (level !== 'idle') el('viewer').classList.add('is-' + level);
    el('state-glyph').innerHTML = glyphs[level];
  }
  const waiting = canAct() || (acting && snapshot?.status === 'candidate');
  el('alert-timer').hidden = !waiting;
  if (waiting) write('alert-elapsed', minutes(current - snapshot.candidateAt).replace(/^0/, ''));
  if (lastDecision && seenDecision !== lastDecision.at) {
    seenDecision = lastDecision.at;
    const verdict = document.createElement('span');
    verdict.className = 'of-strong';
    verdict.textContent = lastDecision.action === 'confirm' ? 'Confirmed' : 'Dismissed';
    el('decision').replaceChildren(verdict, clock(lastDecision.at) + ', ' + duration(lastDecision.elapsedMs) + ' s after the alert');
    el('decision').setAttribute('aria-label', 'Last recorded decision: ' + (lastDecision.action === 'confirm' ? 'confirmed' : 'dismissed') + ' at '
      + clock(lastDecision.at) + ', ' + duration(lastDecision.elapsedMs) + ' s after the service raised the alert.');
    if (seen.length) seen.at(-1).decision = lastDecision.action;
  }

  // What this tab has watched arrive, one entry per sample, for the strip under the bench.
  if (fresh && e.seq !== seenSeq) {
    seenSeq = e.seq;
    seen.push({ queue: e.queueCount, passage: e.passageCount, level });
    if (seen.length > 240) seen.shift();
    scene.pulse(['a', 'b']);
    measured();
    if (!answered) {
      answered = true;
      expand('pair-toggle', 'pair-body', false);
    }
  }
  if (fresh && seen.length) {
    seen.at(-1).level = level;
    if (snapshot.candidateAt && snapshot.candidateAt !== seenCandidate) {
      seenCandidate = snapshot.candidateAt;
      seen.at(-1).alert = true;
    }
  }
  const key = seen.length + '|' + seenSeq + '|' + level + '|' + seenCandidate + '|' + seenDecision;
  if (key !== chartKey && seen.length) {
    chartKey = key;
    drawSamples(seen);
    el('plot').classList.add('t-plot--pair');
    el('plot').setAttribute('aria-label', seen.length + ' samples seen. Latest: checkout ' + seen.at(-1).queue + ', passage ' + seen.at(-1).passage + '.');
  }
  bench({
    self: 'monitor', monitor: 'live',
    phone: !e ? 'ghost' : fresh ? 'live' : 'stale',
    relay: snapshot ? 'live' : 'stale',
    linkA: !e ? 'none' : fresh ? 'live' : 'stale',
    linkB: snapshot ? 'live' : 'stale',
    level: fresh || !e ? level : 'uncertain',
    phoneCounts: fresh ? { queue: e.queueCount, passage: e.passageCount } : {},
    monitorCounts: fresh ? { queue: e.queueCount, passage: e.passageCount } : {},
  }, fresh ? e.ingress?.colo || '' : '');
}
async function readViewer() {
  try {
    const result = await request(path(''), 'GET', undefined, credential);
    snapshot = result.body;
    receivedLocally = performance.now();
    // HTTP Date is rounded to seconds. Use an upper bound for age so a delayed tab cannot dispatch a stale action.
    serverAtRead = Number.isFinite(snapshot.serverNow) ? snapshot.serverNow + result.rtt : result.serverDate + 999 + result.rtt;
    if (snapshot.decision) lastDecision = snapshot.decision;
  } catch (error) {
    closed = ended(error);
    snapshot = null;
  }
  drawViewer();
}
function poll() {
  clearTimeout(nextPoll);
  if (closed || acting || readTask) return;
  readTask = readViewer().finally(() => {
    readTask = null;
    if (!closed && !acting) nextPoll = setTimeout(poll, 1000);
  });
}
async function decide(action) {
  if (acting || !canAct()) return;
  const candidateAt = snapshot.candidateAt;
  acting = true;
  clearTimeout(nextPoll);
  drawViewer();
  try {
    await (readTask || readViewer());
    if (!canAct() || snapshot.candidateAt !== candidateAt) {
      say('The alert changed. Check the latest sample before acting.', true);
      return;
    }
    const { body } = await request(path('/decision'), 'POST', { action, candidateAt }, credential);
    lastDecision = body;
    say('Response recorded by the service.');
    scene.pulse(['-b']);
  } catch (error) {
    say(error.status === 409 ? 'The alert changed before the service accepted the response.' : unavailable(error), true);
  } finally {
    snapshot = null;
    acting = false;
    drawViewer();
    poll();
  }
}
function supervisor(sender) {
  show('supervisor');
  pairing(sender);
  el('confirm').onclick = () => decide('confirm');
  el('dismiss').onclick = () => decide('dismiss');
  el('export-log').onclick = async () => {
    el('export-log').disabled = true;
    try {
      const result = await request(path('/export.csv'), 'GET', undefined, credential, true);
      saveCsv(result.body, 'omniflow-supervisor');
      note('export-status', 'Downloaded the observations and decisions recorded so far.');
    } catch (error) {
      note('export-status', error.status === 409 ? error.message : unavailable(error), true);
    } finally {
      el('export-log').disabled = closed;
    }
  };
  window.addEventListener('offline', () => { snapshot = null; drawViewer(); });
  window.addEventListener('online', poll);
  setInterval(drawViewer, 500);
  bench({ self: 'monitor', monitor: 'live', phone: 'ghost', relay: 'ghost', linkA: 'none', linkB: 'none', level: 'idle' });
  drawSamples(seen);
  el('plot').classList.add('t-plot--pair');
  layout(true);
  poll();
}

// Turning the bench from the keyboard: arrows while the view button has focus, Enter or a click to reset.
el('view').onclick = () => scene.reset();
el('view').onkeydown = event => {
  const turn = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[event.key];
  if (!turn) return;
  event.preventDefault();
  scene.orbit(...turn);
};
addEventListener('resize', () => layout(false));
document.fonts?.ready.then(() => layout(false));

window.addEventListener('hashchange', () => location.reload());
el('create').onclick = createTrial;
bench({ phone: 'ghost', relay: 'ghost', monitor: 'ghost', linkA: 'none', linkB: 'none', level: 'idle' });
layout(false);
scene.enter();
if (location.hash.length > 1) {
  const hex = /^[0-9a-f]{64}$/;
  if (!hex.test(sessionId || '') || !hex.test(credential || '') || (fragment.has('viewer') === fragment.has('publisher'))) {
    say('Invalid pairing link. Use the complete link shared by the supervisor or create a new session.', true);
  } else if (fragment.has('publisher')) {
    senderView();
  } else {
    let saved;
    try { saved = JSON.parse(readLocal('trial-pair')); } catch { /* No saved pairing links. */ }
    supervisor(saved?.id === sessionId && saved.expiresAt > Date.now() ? saved.sender : null);
  }
}
