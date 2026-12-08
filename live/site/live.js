'use strict';

const el = id => document.getElementById(id);
function write(id, value) {
  if (el(id).textContent !== value) el(id).textContent = value;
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
const duration = ms => (Math.max(0, ms) / 1000).toFixed(1) + ' s';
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

async function createTrial() {
  el('create').disabled = true;
  write('message', 'Creating the session…');
  try {
    const { body } = await request('/api/sessions', 'POST', {});
    sessionId = body.id;
    credential = body.viewer;
    const sender = link(sessionId, 'publisher', body.publisher);
    saveLocal('trial-pair', JSON.stringify({ id: sessionId, sender, expiresAt: body.expiresAt }));
    history.replaceState(null, '', link(sessionId, 'viewer', credential));
    write('message', '');
    supervisor(sender);
  } catch (error) {
    write('message', unavailable(error));
    el('create').disabled = false;
  }
}
function copyField(field) {
  navigator.clipboard.writeText(el(field).value).then(
    () => write('copy-status', 'Private link copied.'),
    () => revealField(field)
  );
}
function revealField(field) {
  el('credentials').open = true;
  el(field).focus();
  el(field).select();
  write('copy-status', 'Copy the selected private link.');
}
function pairing(sender) {
  el('pair').hidden = false;
  el('viewer-url').value = link(sessionId, 'viewer', credential);
  if (sender) {
    el('sender-url').value = sender;
    el('cli').value = "--pair-url '" + sender + "'";
    el('sender-fields').hidden = false;
    el('copy-sender').hidden = false;
  }
  for (const role of ['sender', 'viewer']) {
    el('copy-' + role).onclick = () => navigator.clipboard ? copyField(role + '-url') : revealField(role + '-url');
  }
}

function ingressLabel(ingress) {
  if (!ingress) return 'Ingress unavailable';
  const details = [ingress.organisation, ingress.asn ? 'AS' + ingress.asn : '', ingress.colo ? 'edge ' + ingress.colo : ''].filter(Boolean);
  return details.length ? 'Cloudflare ingress: ' + details.join(' · ') : 'Ingress unavailable';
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
function summarize() {
  const times = recorded.map(r => r.rttMs).sort((a, b) => a - b);
  write('acked', String(times.length));
  el('download').disabled = !times.length;
  if (!times.length) return write('summary', '');
  const mid = Math.floor(times.length / 2);
  const median = times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2;
  write('summary', 'Median HTTP round trip: ' + median + ' ms across ' + times.length + ' acknowledged samples.');
}

let running = false;
let sending = false;
const savedSequence = Number(readLocal('trial-seq-' + sessionId));
let sequence = Number.isSafeInteger(savedSequence) && savedSequence > 0 ? savedSequence : Date.now();
async function replay() {
  if (sending) return;
  sending = running = true;
  el('replay').disabled = true;
  el('network').disabled = true;
  el('stop').disabled = false;
  let expired = false;
  let priorRtt = null;
  recorded.length = 0;
  summarize();
  ['frame','sender-rtt','receipt'].forEach(id => write(id, 'Unknown'));
  write('sender-state', 'Loading the sampled camera counts…');
  try {
    const { body } = await request('./replay.json');
    for (const frame of body.frames) {
      if (!running) break;
      const tick = performance.now();
      const data = { seq: ++sequence, observedAt: Date.now(), queueCount: frame.queueCount, passageCount: frame.passageCount,
        source: 'benchmark-replay', network: el('network').value, priorRttMs: priorRtt,
        clipId: body.clipId, mediaTimeMs: Math.round(frame.frame * 1000 / body.fps) };
      // Reserve the number before sending. A lost acknowledgement can never reuse it for a different observation.
      saveLocal('trial-seq-' + sessionId, String(sequence));
      const ack = await request(path('/events'), 'POST', data, credential);
      priorRtt = ack.rtt;
      recorded.push({ frame: frame.frame, seq: data.seq, source: data.source, sentAt: data.observedAt, receivedAt: ack.body.receivedAt,
        rttMs: ack.rtt, queueCount: data.queueCount, passageCount: data.passageCount, network: data.network,
        asn: ack.body.ingress?.asn, organisation: ack.body.ingress?.organisation, colo: ack.body.ingress?.colo });
      write('frame', String(frame.frame));
      write('sender-rtt', ack.rtt + ' ms');
      write('receipt', clock(ack.body.receivedAt));
      write('sender-state', 'Sample acknowledged. ' + ingressLabel(ack.body.ingress) + '.');
      summarize();
      if (running && recorded.length < body.frames.length) await sleep(Math.max(0, 1000 - (performance.now() - tick)));
    }
    write('sender-state', (running ? 'Replay complete. ' : 'Replay stopped. ') + ingressLabel(recorded.length ? recorded.at(-1) : null) + '.');
  } catch (error) {
    expired = ended(error);
    write('sender-state', unavailable(error) + ' Replay stopped.');
  } finally {
    sending = running = false;
    el('stop').disabled = true;
    el('replay').disabled = expired;
    el('network').disabled = false;
  }
}
function senderView() {
  el('setup').hidden = true;
  el('restart').hidden = false;
  el('sender').hidden = false;
  el('replay').onclick = replay;
  el('download').onclick = exportRun;
  el('stop').onclick = () => {
    running = false;
    el('stop').disabled = true;
    write('sender-state', 'Stopping after any outstanding request.');
  };
}

let snapshot = null;
let serverAtRead = 0;
let receivedLocally = 0;
let lastDecision = null;
let readTask = null;
let acting = false;
let closed = false;
let nextPoll;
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
  write('queue', fresh ? String(e.queueCount) : 'Unknown');
  write('passage', fresh ? String(e.passageCount) : 'Unknown');
  write('age', e && current !== null ? duration(current - e.receivedAt) : 'Unknown');
  write('viewer-rtt', fresh && e.priorRttMs != null ? Math.round(e.priorRttMs) + ' ms' : 'Unknown');
  const labels = { camera: 'Device-reported camera', recording: 'Device-reported recording', 'benchmark-replay': 'Lisbon benchmark replay' };
  write('origin', e ? (labels[e.source] || 'Source unknown') + ' · ' + (e.network === '5g-reported' ? 'Operator reports 5G' : 'Radio unspecified') + ' · ' + ingressLabel(e.ingress) : '');
  if (snapshot && current !== null) write('lifetime', 'Session age: ' + Math.floor(Math.max(0, current - (snapshot.expiresAt - 1800000)) / 1000) + ' s. Expires at ' + clock(snapshot.expiresAt) + '.');
  let health = 'Feed unavailable. Current occupancy is unknown.';
  if (closed) health = 'Session unavailable. Create a new session to continue.';
  else if (snapshot && !e) health = 'Waiting for the first sample.';
  else if (fresh) health = { candidate: 'Candidate obstruction. Check the floor.', clear: 'No sustained obstruction detected.', waiting: 'Checking whether the overlap persists.' }[snapshot.status] || health;
  else if (e) health = 'Reading is stale. Current occupancy is unknown.';
  write('health', health);
  if (lastDecision) write('decision', 'Last recorded decision: ' + (lastDecision.action === 'confirm' ? 'confirmed' : 'dismissed') + ' at ' + clock(lastDecision.at) + ', ' + duration(lastDecision.elapsedMs) + ' after the service raised the alert.');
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
    write('lifetime', '');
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
      write('message', 'The alert changed. Check the latest sample before acting.');
      return;
    }
    const { body } = await request(path('/decision'), 'POST', { action, candidateAt }, credential);
    lastDecision = body;
    write('message', 'Response recorded by the service.');
  } catch (error) {
    write('message', error.status === 409 ? 'The alert changed before the service accepted the response.' : unavailable(error));
  } finally {
    snapshot = null;
    acting = false;
    drawViewer();
    poll();
  }
}
function supervisor(sender) {
  el('setup').hidden = true;
  el('restart').hidden = false;
  el('viewer').hidden = false;
  pairing(sender);
  el('confirm').onclick = () => decide('confirm');
  el('dismiss').onclick = () => decide('dismiss');
  el('export-log').onclick = async () => {
    el('export-log').disabled = true;
    try {
      const result = await request(path('/export.csv'), 'GET', undefined, credential, true);
      saveCsv(result.body, 'omniflow-supervisor');
      write('export-status', 'Downloaded the observations and decisions recorded so far.');
    } catch (error) {
      write('export-status', error.status === 409 ? error.message : unavailable(error));
    } finally {
      el('export-log').disabled = closed;
    }
  };
  window.addEventListener('offline', () => { snapshot = null; drawViewer(); });
  window.addEventListener('online', poll);
  setInterval(drawViewer, 500);
  poll();
}

window.addEventListener('hashchange', () => location.reload());
el('create').onclick = createTrial;
if (location.hash.length > 1) {
  const hex = /^[0-9a-f]{64}$/;
  if (!hex.test(sessionId || '') || !hex.test(credential || '') || (fragment.has('viewer') === fragment.has('publisher'))) {
    write('message', 'Invalid pairing link. Use the complete link shared by the supervisor or create a new session.');
  } else if (fragment.has('publisher')) {
    senderView();
  } else {
    let saved;
    try { saved = JSON.parse(readLocal('trial-pair')); } catch { /* No saved pairing links. */ }
    supervisor(saved?.id === sessionId && saved.expiresAt > Date.now() ? saved.sender : null);
  }
}
