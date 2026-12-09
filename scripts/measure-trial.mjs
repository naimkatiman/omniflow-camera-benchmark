// Measures the mobile trial's live relay and writes the result for the Dashboard page (public/dashboard/trial.json).
//
//   node scripts/measure-trial.mjs --run "<who sent it>" --out <file>
//       replay the trial's saved camera counts to the live relay from this computer
//   node scripts/measure-trial.mjs --csv <trial csv> --label "<who sent it>" --out <file>
//       add a run from the CSV the trial page's sender downloads (a phone on mobile data)
//
// --run does what the trial page's sender does (omniflow-sites live/site/live.js, replay()): the page's own
// replay.json, one count message a second, each timed on one clock from send to acknowledgement. A second connection
// reads the session as the supervisor screen does and notes when the relay raises its alert.
// What it measures is the application round trip over the network this computer is on. It is not a radio
// measurement, and the label is what the operator declares, as on the trial page.
// A run with the same label replaces the earlier one. Nothing about the network operator is written.
//
//   node scripts/measure-trial.mjs --simulate 5g --out <file>
//       NOT a measurement: the same saved counts through the store twin's own model of that link
//       (src/sim/layout.ts LINK_PROFILES, src/sim/link.ts drawDelayS), one seeded draw a count. Written under
//       "simulated", apart from the measured runs, so the page can never show it as measured.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ORIGIN = 'https://omniflow.m-naim.workers.dev'
const REPLAY = `${ORIGIN}/trial/replay.json`
const NETWORKS = ['unspecified', '5g-reported']

function arg(name) {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : undefined
}
const out = arg('--out')
const runLabel = arg('--run')
const csvFile = arg('--csv')
const simulateLink = arg('--simulate')
const label = runLabel ?? arg('--label')
if (!out || (!simulateLink && (!label || (!runLabel && !csvFile)))) {
  console.error('usage: node scripts/measure-trial.mjs --run "<who sent it>" --out <file>\n       node scripts/measure-trial.mjs --csv <trial csv> --label "<who sent it>" --out <file>\n       node scripts/measure-trial.mjs --simulate <link id> --out <file>')
  process.exit(2)
}
/** The seed of the simulated draw: the run the dashboard charts. */
const SIM_SEED = 7

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const median = (values) => {
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}
const spreadOf = (times) => ({ median: median(times), min: Math.min(...times), max: Math.max(...times) })
const day = (ms) => new Date(ms).toISOString().slice(0, 10)

/** One request, timed as the trial page times it: from send until the answer's body is read, whole milliseconds. */
async function request(url, method = 'GET', data, secret) {
  const headers = {}
  if (secret) headers.Authorization = `Bearer ${secret}`
  if (data !== undefined) headers['Content-Type'] = 'application/json'
  const started = performance.now()
  const res = await fetch(url, { method, headers, body: data === undefined ? undefined : JSON.stringify(data), signal: AbortSignal.timeout(6000) })
  if (!res.ok) throw new Error(`${method} ${new URL(url).pathname.replace(/[0-9a-f]{64}/, '<session>')} answered ${res.status}`)
  const body = await res.json()
  return { body, rtt: Math.round(performance.now() - started) }
}

async function replayFrames() {
  const { body } = await request(REPLAY)
  if (!Array.isArray(body.frames) || !body.frames.length) throw new Error(`${REPLAY} has no frames`)
  return body
}

/** The relay's own alert rule (omniflow-sites live/worker.mjs observe()): a queue of two or more with someone in the passage. */
const spills = (f) => f.queueCount >= 2 && f.passageCount >= 1
/** How long the relay wants that to last before it raises its alert (the same file, HOLD_MS), seconds. */
const RELAY_HOLD_S = 3

async function measure() {
  const replay = await replayFrames()
  const { body: session } = await request(`${ORIGIN}/api/sessions`, 'POST', {})
  const at = `${ORIGIN}/api/sessions/${session.id}`

  // The supervisor's side: a second connection polling the session, noting the first alert it is shown.
  let seen = null
  let watching = true
  const watcher = (async () => {
    while (watching) {
      try {
        const { body } = await request(at, 'GET', undefined, session.viewer)
        if (seen === null && body.status === 'candidate' && Number.isFinite(body.candidateAt)) seen = body.candidateAt
      } catch { /* A missed poll is retried on the next turn. */ }
      await sleep(400)
    }
  })()

  const times = []
  let firstSpillAt = null
  let prior = null
  let seq = 0
  for (const frame of replay.frames) {
    const tick = performance.now()
    const event = {
      seq: ++seq, observedAt: Date.now(), queueCount: frame.queueCount, passageCount: frame.passageCount,
      source: 'benchmark-replay', network: 'unspecified', priorRttMs: prior,
      clipId: replay.clipId, mediaTimeMs: Math.round((frame.frame * 1000) / replay.fps),
    }
    try {
      const ack = await request(`${at}/events`, 'POST', event, session.publisher)
      prior = ack.rtt
      times.push(ack.rtt)
      if (spills(frame)) firstSpillAt ??= ack.body.receivedAt
      else if (seen === null) firstSpillAt = null
    } catch (e) {
      process.stderr.write(`\nsample ${seq}: ${e.message}\n`)
    }
    process.stderr.write(`\rsent ${seq}/${replay.frames.length}`)
    if (seq < replay.frames.length) await sleep(Math.max(0, 1000 - (performance.now() - tick)))
  }
  process.stderr.write('\n')
  await sleep(900)
  watching = false
  await watcher
  if (!times.length) throw new Error('no sample was acknowledged')
  return {
    label, measuredBy: 'scripts/measure-trial.mjs --run', date: day(Date.now()), network: 'unspecified',
    sent: replay.frames.length, acknowledged: times.length, rttMs: spreadOf(times),
    // Both times are the relay's clock: from the first sample of the spill it accepted to the alert it raised.
    alert: seen !== null && firstSpillAt !== null
      ? { shownToViewer: true, afterS: Math.round((seen - firstSpillAt) / 100) / 10, holdS: RELAY_HOLD_S }
      : { shownToViewer: false, afterS: null, holdS: RELAY_HOLD_S },
  }
}

/** A run from the sender's CSV of the trial page: frame, seq, source, sentAt, receivedAt, rttMs, ..., network, ... */
async function fromCsv(file) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim())
  const head = lines[0].split(',')
  const col = (name) => {
    const i = head.indexOf(name)
    if (i < 0) throw new Error(`${file}: no "${name}" column; this is not the sender's trial CSV`)
    return i
  }
  const [iRtt, iNet, iSent] = [col('rttMs'), col('network'), col('sentAt')]
  const rows = lines.slice(1).map((l) => l.split(','))
  const times = rows.map((r) => Number(r[iRtt]))
  if (!rows.length || times.some((t) => !Number.isFinite(t) || t < 0)) throw new Error(`${file}: no rows, or a round trip that is not a number`)
  const nets = [...new Set(rows.map((r) => r[iNet]))]
  if (nets.length !== 1 || !NETWORKS.includes(nets[0])) throw new Error(`${file}: expected one network declaration of ${NETWORKS.join(' or ')}, found ${nets.join(', ')}`)
  let planned = null
  try {
    planned = (await replayFrames()).frames.length
  } catch { /* Offline: the count sent stays unknown. */ }
  return {
    label, measuredBy: 'the trial page, sender CSV', date: day(Number(rows[0][iSent])), network: nets[0],
    sent: planned, acknowledged: rows.length, rttMs: spreadOf(times), alert: null,
  }
}

/**
 * Not a measurement: the trial's saved counts through the twin engine's model of one link. For each count the engine's
 * own two draws, in its order (src/sim/link.ts transmit()): lost or not, then the one-way delay.
 */
async function simulate(linkId) {
  const replay = await replayFrames()
  const { createServer } = await import('vite')
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const layout = await server.ssrLoadModule('/src/sim/layout.ts')
    const setup = await server.ssrLoadModule('/src/sim/setup.ts')
    const link = await server.ssrLoadModule('/src/sim/link.ts')
    const rng = await server.ssrLoadModule('/src/sim/rng.ts')
    const p = layout.LINK_PROFILES[linkId]
    if (!p) throw new Error(`no link profile "${linkId}"; the engine has ${Object.keys(layout.LINK_PROFILES).join(', ')}`)
    const w = setup.createWorld({ seed: SIM_SEED, policy: 'omniflow', link: linkId })
    const delays = []
    for (let i = 0; i < replay.frames.length; i++) {
      const lost = rng.rand(w.rng, rng.STREAM.link) * 100 < p.lossPct
      const delayMs = link.drawDelayS(w) * 1000
      if (!lost) delays.push(delayMs)
    }
    if (!delays.length) throw new Error('every count was lost in the model')
    const one = (v) => Math.round(v * 10) / 10
    return {
      label: `Simulated ${p.label}`, simulatedBy: `scripts/measure-trial.mjs --simulate ${linkId}`, date: day(Date.now()), link: linkId, seed: SIM_SEED,
      model: { rttMs: p.rttMs, jitterMs: p.jitterMs, lossPct: p.lossPct, provenance: p.provenance },
      sent: replay.frames.length, delivered: delays.length,
      oneWayMs: { median: one(median(delays)), min: one(Math.min(...delays)), max: one(Math.max(...delays)) },
    }
  } finally {
    await server.close()
  }
}

const file = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {}
const run = simulateLink ? null : runLabel ? await measure() : await fromCsv(csvFile)
const sim = simulateLink ? await simulate(simulateLink) : null
const runs = run ? [...(file.runs ?? []).filter((r) => r.label !== run.label), run] : file.runs ?? []
const simulated = sim ? [...(file.simulated ?? []).filter((r) => r.link !== sim.link), sim] : file.simulated ?? []
const data = {
  about: 'Measured by scripts/measure-trial.mjs on the live relay of the mobile trial: the saved camera counts, one message a second, each timed from send to acknowledgement. An application round trip over the declared network, not a radio measurement.',
  relay: `${ORIGIN}/trial/`,
  runs,
  ...(simulated.length ? {
    simulatedAbout: 'Not measurements. The same saved counts through the store twin engine\'s own model of the link (src/sim/layout.ts LINK_PROFILES): one seeded draw of loss and one-way delay a count. No phone and no mobile network took part.',
    simulated,
  } : {}),
}
writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`)
if (run) {
  const a = run.alert
  console.log(`wrote ${out}: ${run.label}, ${run.date}: ${run.acknowledged} of ${run.sent ?? '?'} acknowledged, round trip median ${run.rttMs.median} ms (${run.rttMs.min} to ${run.rttMs.max}), network ${run.network}, alert ${a ? (a.shownToViewer ? `shown to the viewer after ${a.afterS} s` : 'not shown') : 'not in a sender CSV'}`)
} else {
  console.log(`wrote ${out}: ${sim.label} (simulated, seed ${sim.seed}): ${sim.delivered} of ${sim.sent} delivered, one-way delay median ${sim.oneWayMs.median} ms (${sim.oneWayMs.min} to ${sim.oneWayMs.max}); model ${sim.model.rttMs} ms round trip, ${sim.model.jitterMs} ms jitter, ${sim.model.lossPct}% loss (${sim.model.provenance})`)
}
