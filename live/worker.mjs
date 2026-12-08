const SESSION_MS = 30 * 60_000;
const STALE_MS = 10_000;
const MAX_GAP_MS = 8_000;
const HOLD_MS = 3_000;
const MAX_BODY = 2048;
const MAX_LOG_ROWS = 4096;
const csvHeader = 'kind,clipId,source,seq,mediaTimeMs,observedAt,receivedAt,queueCount,passageCount,candidateAt,action,decisionAt,elapsedMs';
const sources = ['camera', 'recording', 'benchmark-replay'];
const eventFields = ['seq', 'observedAt', 'queueCount', 'passageCount', 'source', 'network', 'priorRttMs'];
const clipFields = ['clipId', 'mediaTimeMs'];
const ingressHeader = 'X-Relay-Cloudflare-Ingress';

function ingressNetwork(cf) {
  const asn = Number.isSafeInteger(cf?.asn) && cf.asn > 0 ? cf.asn : null;
  const organisation = typeof cf?.asOrganization === 'string' ? cf.asOrganization.trim().slice(0, 160) || null : null;
  const colo = typeof cf?.colo === 'string' && /^[A-Z0-9]{3}$/.test(cf.colo) ? cf.colo : null;
  return asn || organisation || colo ? { asn, organisation, colo } : null;
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}

function error(status, message) {
  return json({ error: message }, status);
}

// Limit chunked requests too. No image, video or participant identifiers belong in this API.
async function readObject(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY) throw error(413, 'Body too large');
  if (!request.body) return {};
  const reader = request.body.getReader();
  const bytes = new Uint8Array(MAX_BODY);
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (size + value.length > MAX_BODY) {
      await reader.cancel();
      throw error(413, 'Body too large');
    }
    bytes.set(value, size);
    size += value.length;
  }
  if (!size) return {};
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* Invalid JSON is handled below. */ }
  throw error(400, 'Expected a JSON object');
}

function token() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
}

function validEvent(e) {
  const count = n => Number.isSafeInteger(n) && n >= 0 && n <= 100_000;
  const hasClip = clipFields.some(k => Object.hasOwn(e, k));
  if (hasClip && (e.source === 'camera' || typeof e.clipId !== 'string' || !/^[0-9a-f]{64}$/.test(e.clipId)
      || !Number.isSafeInteger(e.mediaTimeMs) || e.mediaTimeMs < 0)) return false;
  return Object.keys(e).length === eventFields.length + (hasClip ? 2 : 0) && eventFields.every(k => Object.hasOwn(e, k))
    && Number.isSafeInteger(e.seq) && e.seq >= 0 && Number.isSafeInteger(e.observedAt)
    && count(e.queueCount) && count(e.passageCount) && sources.includes(e.source)
    && ['unspecified', '5g-reported'].includes(e.network)
    && (e.priorRttMs === null || (Number.isFinite(e.priorRttMs) && e.priorRttMs >= 0 && e.priorRttMs <= 120_000));
}

function isStale(event, now) {
  return now - Math.min(event.observedAt, event.receivedAt) >= STALE_MS;
}

export class RelaySession {
  constructor(ctx) {
    this.ctx = ctx;
    this.kv = ctx.storage.kv;
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }

  async fetch(request) {
    let body;
    try {
      if (request.method === 'POST') body = await readObject(request);
    } catch (reason) {
      if (reason instanceof Response) return reason;
      return error(400, 'Incomplete request');
    }
    const path = new URL(request.url).pathname;
    const now = Date.now();
    if (path === '/api/sessions') {
      if (Object.keys(body).length) return error(400, 'Session creation takes no fields');
      const expiresAt = now + SESSION_MS;
      const publisher = token();
      const viewer = token();
      await this.ctx.storage.setAlarm(expiresAt);
      this.kv.put('session', { publisher, viewer, expiresAt, event: null, start: null, candidateAt: null, decision: null, logRows: 0 });
      return json({ id: this.ctx.id.toString(), publisher, viewer, expiresAt }, 201);
    }

    // All reads, comparisons and writes from here are synchronous within this object.
    const s = this.kv.get('session');
    if (!s) return error(404, 'Session unavailable');
    if (now >= s.expiresAt) return error(410, 'Session expired');
    const publishing = path.endsWith('/events');
    const secret = publishing ? s.publisher : s.viewer;
    if (request.headers.get('authorization') !== 'Bearer ' + secret) return error(401, 'Invalid session credential');
    if (path.endsWith('/export.csv')) return this.exportCsv(s);
    if (publishing) {
      const ingress = JSON.parse(decodeURIComponent(request.headers.get(ingressHeader)));
      return this.observe(s, body, now, ingress);
    }
    if (path.endsWith('/decision')) return this.decide(s, body, now);

    let status = 'waiting';
    if (s.event) {
      if (isStale(s.event, now)) status = 'stale';
      else if (s.candidateAt !== null) status = 'candidate';
      else if (s.start === null) status = 'clear';
    }
    return json({ status, serverNow: now, event: s.event, candidateAt: status === 'candidate' ? s.candidateAt : null,
      decision: s.decision, expiresAt: s.expiresAt });
  }

  exportCsv(s) {
    if (s.logRows === undefined) return error(409, 'This session predates export logging. Start a new session for a complete CSV.');
    const lines = [csvHeader];
    for (const [, row] of this.kv.list({ prefix: 'csv:' })) lines.push(row);
    if (lines.length !== s.logRows + 1) return error(409, 'A complete session log is unavailable.');
    return new Response(lines.join('\r\n') + '\r\n', { headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="omniflow-session.csv"',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    } });
  }

  save(s, decision = null) {
    if (s.logRows === undefined) {
      this.kv.put('session', s);
      return null;
    }
    if (s.logRows >= MAX_LOG_ROWS) return error(409, 'Session log full (4096 rows). Export this session and start a new one.');
    const e = s.event;
    // Every exported field is a validated number, enum, or lowercase SHA-256.
    const row = [decision ? 'decision' : 'observation', e.clipId, e.source, e.seq, e.mediaTimeMs,
      e.observedAt, e.receivedAt, e.queueCount, e.passageCount, s.candidateAt, decision?.action,
      decision?.at, decision?.elapsedMs].join(',');
    this.ctx.storage.transactionSync(() => {
      this.kv.put('csv:' + String(s.logRows++).padStart(4, '0'), row);
      this.kv.put('session', s);
    });
    return null;
  }

  observe(s, event, now, ingress) {
    if (!validEvent(event)) return error(400, 'Invalid aggregate event');
    if (event.observedAt <= now - STALE_MS || event.observedAt > now + 2000) return error(409, 'Observation outside the live window');
    const prev = s.event;
    if (prev && event.seq <= prev.seq) {
      if ([...eventFields, ...clipFields].every(k => event[k] === prev[k])) return json({ receivedAt: prev.receivedAt, ingress: prev.ingress });
      return error(409, 'Sequence already passed');
    }
    if (prev && event.observedAt <= prev.observedAt) return error(409, 'Observation time already passed');
    const continued = prev && !isStale(prev, now) && event.source === prev.source && event.clipId === prev.clipId
      && (event.mediaTimeMs === undefined || (event.mediaTimeMs > prev.mediaTimeMs && event.mediaTimeMs - prev.mediaTimeMs <= MAX_GAP_MS))
      && event.seq === prev.seq + 1
      && event.observedAt - prev.observedAt <= MAX_GAP_MS && now - prev.receivedAt <= MAX_GAP_MS;
    const spill = event.queueCount >= 2 && event.passageCount >= 1;
    if (!spill || !continued) {
      s.start = null;
      s.candidateAt = null;
      s.decision = null;
    }
    if (spill) {
      s.start ??= { observedAt: event.observedAt, receivedAt: now, mediaTimeMs: event.mediaTimeMs };
      if (event.observedAt - s.start.observedAt >= HOLD_MS && now - s.start.receivedAt >= HOLD_MS
          && (event.mediaTimeMs === undefined || event.mediaTimeMs - s.start.mediaTimeMs >= HOLD_MS)) {
        s.candidateAt ??= now;
      }
    }
    s.event = { ...event, receivedAt: now, ingress };
    return this.save(s) ?? json({ receivedAt: now, ingress });
  }

  decide(s, body, now) {
    if (Object.keys(body).length !== 2 || !['confirm', 'dismiss'].includes(body.action)
        || !Number.isSafeInteger(body.candidateAt)) return error(400, 'Invalid decision');
    if (s.candidateAt !== body.candidateAt || !s.event || isStale(s.event, now)) return error(409, 'Candidate expired or changed');
    if (s.decision) {
      if (s.decision.action === body.action) return json(s.decision);
      return error(409, 'Candidate already reviewed');
    }
    s.decision = { action: body.action, at: now, elapsedMs: now - s.candidateAt };
    return this.save(s, s.decision) ?? json(s.decision);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return error(403, 'Origin unavailable');
    let id;
    if (path === '/api/sessions') {
      if (request.method !== 'POST') return error(405, 'POST required');
      const { success } = await env.CREATE_LIMIT.limit({ key: 'create-session' });
      if (!success) return error(429, 'Too many session requests. Try again in a minute.');
      id = env.SESSIONS.newUniqueId();
    } else {
      const route = /^\/api\/sessions\/([0-9a-f]{64})(?:\/(events|decision|export\.csv))?$/.exec(path);
      if (!route) return error(404, 'Unknown route');
      const method = route[2] === 'events' || route[2] === 'decision' ? 'POST' : 'GET';
      if (request.method !== method) return error(405, 'Unsupported method');
      try { id = env.SESSIONS.idFromString(route[1]); } catch { return error(404, 'Invalid session'); }
      if (route[2] === 'events') {
        // Pin these three values at the public edge, before the private object sees the request.
        const headers = new Headers(request.headers);
        headers.set(ingressHeader, encodeURIComponent(JSON.stringify(ingressNetwork(request.cf))));
        request = new Request(request, { headers });
      }
    }
    return env.SESSIONS.get(id).fetch(request);
  }
};
