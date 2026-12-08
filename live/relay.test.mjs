import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { RelaySession } from './worker.mjs';

function fixture(t, { legacy = false } = {}) {
  let now = 1_800_000_000_000;
  t.mock.method(Date, 'now', () => now);
  const id = '0'.repeat(64);
  const initial = {
    publisher: 'test-publisher', viewer: 'test-viewer', expiresAt: now + 1_800_000,
    event: null, start: null, candidateAt: null, decision: null,
  };
  if (!legacy) initial.logRows = 0;
  const state = new Map([['session', initial]]);
  const credentials = { publisher: initial.publisher, viewer: initial.viewer };
  const kv = {
    get: key => structuredClone(state.get(key)),
    put: (key, value) => state.set(key, structuredClone(value)),
    list: ({ prefix }) => [...state].filter(([key]) => key.startsWith(prefix)).sort(([a], [b]) => a.localeCompare(b)),
  };
  const ctx = { id, storage: { kv, transactionSync: fn => fn(), setAlarm: async () => {} } };
  let session = new RelaySession(ctx);
  const env = { SESSIONS: { idFromString: value => value, newUniqueId: () => id, get: () => session },
    CREATE_LIMIT: { limit: async () => ({ success: true }) } };
  function request(path, role, body) {
    return worker.fetch(new Request('https://relay.test/api/sessions/' + id + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: 'Bearer ' + credentials[role] },
      body: JSON.stringify(body),
    }), env);
  }
  return {
    create: async () => {
      state.clear();
      const r = await worker.fetch(new Request('https://relay.test/api/sessions', { method: 'POST' }), env);
      assert.equal(r.status, 201);
      Object.assign(credentials, await r.json());
    },
    restart: () => { session = new RelaySession(ctx); },
    advance: ms => { now += ms; },
    sample: seq => ({ seq, observedAt: now, queueCount: 2, passageCount: 1,
      source: 'camera', network: 'unspecified', priorRttMs: null }),
    send: (event, role = 'publisher') => request('/events', role, event),
    view: (role = 'viewer') => request('', role),
    export: (role = 'viewer') => request('/export.csv', role),
    decide: (action, candidateAt, role = 'viewer') => request('/decision', role, { action, candidateAt }),
  };
}

test('publisher and viewer credentials are scoped to their own routes', async t => {
  const f = fixture(t);
  assert.equal((await f.send(f.sample(1), 'viewer')).status, 401);
  assert.equal((await f.view('publisher')).status, 401);
  assert.equal((await f.decide('confirm', Date.now(), 'publisher')).status, 401);
  assert.equal((await f.send(f.sample(1))).status, 200);
  assert.equal((await f.view()).status, 200);
  assert.equal((await (await f.view()).json()).serverNow, Date.now());
});

test('a duplicate preserves its receipt and cannot extend freshness', async t => {
  const f = fixture(t);
  const sample = f.sample(1);
  const receipt = await (await f.send(sample)).json();
  f.advance(9_999);
  assert.deepEqual(await (await f.send(sample)).json(), receipt);
  assert.equal((await f.send({ ...sample, passageCount: 5 })).status, 409);
  f.advance(1);
  assert.equal((await f.send(sample)).status, 409);
  assert.equal((await (await f.view()).json()).status, 'stale');
});

test('only one decision wins on a fresh sustained spill; stale candidates cannot be confirmed', async t => {
  const f = fixture(t);
  await f.send(f.sample(1));
  f.advance(2_999);
  await f.send(f.sample(2));
  assert.equal((await (await f.view()).json()).candidateAt, null);
  f.advance(1);
  await f.send(f.sample(3));
  const { candidateAt, status } = await (await f.view()).json();
  assert.equal(status, 'candidate');
  assert.equal(candidateAt, Date.now());
  f.advance(200);
  const results = await Promise.all([f.decide('confirm', candidateAt), f.decide('dismiss', candidateAt)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  const winner = await results.find(r => r.ok).json();
  assert.equal(winner.elapsedMs, 200);
  assert.deepEqual(await (await f.decide(winner.action, candidateAt)).json(), winner);
  f.advance(9_800);
  const stale = await (await f.view()).json();
  assert.equal(stale.status, 'stale');
  assert.equal(stale.candidateAt, null);
  assert.equal((await f.decide(winner.action, candidateAt)).status, 409);
});

const header = 'kind,clipId,source,seq,mediaTimeMs,observedAt,receivedAt,queueCount,passageCount,candidateAt,action,decisionAt,elapsedMs';
const clipA = 'a'.repeat(64);
const clipB = 'b'.repeat(64);

test('viewer downloads all observations and decisions after a restart and after the alert clears', async t => {
  const f = fixture(t);
  await f.create();
  assert.equal((await f.export('publisher')).status, 401);
  const empty = await f.export();
  assert.equal(empty.status, 200);
  assert.match(empty.headers.get('content-type'), /^text\/csv/);
  assert.match(empty.headers.get('content-disposition'), /^attachment;/);
  assert.equal(empty.headers.get('cache-control'), 'no-store');
  assert.equal(await empty.text(), header + '\r\n');

  const sample = (seq, mediaTimeMs) => ({ ...f.sample(seq), source: 'recording', clipId: clipA, mediaTimeMs });
  const start = Date.now();
  await f.send(sample(1, 0));
  f.advance(3000);
  const candidate = Date.now();
  const e = sample(2, 3000);
  await f.send(e);
  assert.equal((await f.send(e)).status, 200);
  assert.equal((await f.send({ ...e, mediaTimeMs: 3500 })).status, 409);
  f.advance(500);
  await f.send(sample(3, 3500));
  f.advance(250);
  const at = Date.now();
  assert.equal((await f.decide('confirm', candidate)).status, 200);
  assert.equal((await f.decide('confirm', candidate)).status, 200);
  f.advance(250);
  await f.send({ ...sample(4, 4000), passageCount: 0 });
  f.restart();
  assert.equal((await (await f.view()).json()).candidateAt, null);
  const rows = (await (await f.export()).text()).trimEnd().split('\r\n');
  assert.deepEqual(rows, [header,
    ['observation', clipA, 'recording', 1, 0, start, start, 2, 1, '', '', '', ''].join(','),
    ['observation', clipA, 'recording', 2, 3000, candidate, candidate, 2, 1, candidate, '', '', ''].join(','),
    ['observation', clipA, 'recording', 3, 3500, start + 3500, start + 3500, 2, 1, candidate, '', '', ''].join(','),
    ['decision', clipA, 'recording', 3, 3500, start + 3500, start + 3500, 2, 1, candidate, 'confirm', at, 750].join(','),
    ['observation', clipA, 'recording', 4, 4000, start + 4000, start + 4000, 2, 0, '', '', '', ''].join(','),
  ]);
  f.advance(1_800_000);
  assert.equal((await f.export()).status, 410);
});

test('clip metadata must be paired and media evidence resets on a clip change or rewind', async t => {
  const f = fixture(t);
  const first = { ...f.sample(1), source: 'recording' };
  for (const data of [{ clipId: clipA }, { mediaTimeMs: 0 }, { clipId: 'a,b', mediaTimeMs: 0 },
    { clipId: clipA, mediaTimeMs: -1 }, { source: 'camera', clipId: clipA, mediaTimeMs: 0 }]) {
    assert.equal((await f.send({ ...first, ...data })).status, 400);
  }
  let seq = 0;
  for (const [clipId, mediaTimeMs, candidate] of [[clipA, 200, false], [clipA, 3200, true],
    [clipB, 6200, false], [clipB, 9200, true], [clipB, 400, false]]) {
    f.advance(3000);
    const e = { ...f.sample(++seq), source: 'benchmark-replay', clipId, mediaTimeMs };
    assert.equal((await f.send(e)).status, 200);
    assert.equal((await (await f.view()).json()).candidateAt !== null, candidate);
  }
  f.advance(1);
  assert.equal((await f.send({ ...f.sample(++seq), source: 'recording' })).status, 200);
});

test('legacy sessions continue serving events and refuse incomplete CSV exports', async t => {
  const f = fixture(t, { legacy: true });
  assert.equal((await f.send(f.sample(1))).status, 200);
  const r = await f.export();
  assert.equal(r.status, 409);
  assert.match((await r.json()).error, /predates export logging/);
});

test('the row limit rejects new mutations and retains the full accepted log', async t => {
  const f = fixture(t);
  for (let seq = 1; seq <= 4096; seq++) {
    f.advance(1);
    assert.equal((await f.send(f.sample(seq))).status, 200);
  }
  assert.equal((await f.send(f.sample(4096))).status, 200);
  const { candidateAt } = await (await f.view()).json();
  f.advance(1);
  assert.equal((await f.send(f.sample(4097))).status, 409);
  assert.equal((await f.decide('confirm', candidateAt)).status, 409);
  assert.equal((await (await f.view()).json()).event.seq, 4096);
  const r = await f.export();
  assert.equal(r.status, 200);
  const rows = (await r.text()).trimEnd().split('\r\n');
  assert.equal(rows.length, 4097);
  assert.match(rows.at(-1), /^observation,,camera,4096,,/);
});
