import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { RelaySession } from './worker.mjs';

function fixture(t) {
  let now = 1_800_000_000_000;
  t.mock.method(Date, 'now', () => now);
  const id = '0'.repeat(64);
  const state = new Map([['session', {
    publisher: 'test-publisher', viewer: 'test-viewer', expiresAt: now + 1_800_000,
    event: null, start: null, candidateAt: null, decision: null,
  }]]);
  const kv = {
    get: key => structuredClone(state.get(key)),
    put: (key, value) => state.set(key, structuredClone(value)),
  };
  const session = new RelaySession({ id, storage: { kv } });
  const env = { SESSIONS: { idFromString: value => value, get: () => session } };
  function request(path, role, body) {
    return worker.fetch(new Request('https://relay.test/api/sessions/' + id + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: 'Bearer test-' + role },
      body: JSON.stringify(body),
    }), env);
  }
  return {
    advance: ms => { now += ms; },
    sample: seq => ({ seq, observedAt: now, queueCount: 2, passageCount: 1,
      source: 'camera', network: 'unspecified', priorRttMs: null }),
    send: (event, role = 'publisher') => request('/events', role, event),
    view: (role = 'viewer') => request('', role),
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
