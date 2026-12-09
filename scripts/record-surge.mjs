// Records the store twin's own runs for the Dashboard page (public/dashboard/surge.json).
//
//   node scripts/record-surge.mjs --out <file>     record and write
//   node scripts/record-surge.mjs --check <file>   record again in memory; exit 1 at the first path that differs
//   Both print two summary lines: the run and its 30-run tally, then the link, outage and camera figures.
//
// The engine runs unchanged: Vite loads src/sim/index.ts (TypeScript) in its server-side module loader, the same
// way the twin's tests run it. Seed 7 both arms (the twin's default run) and seeds 101 to 130 both arms (the twin's
// 30-run comparison), so every number on the dashboard is a number the twin shows for the same run. The words for
// alerts, actions and places come from the twin's own src/ui/lib/copy.ts. No timestamp: the same engine gives the
// same bytes.
//
// Round 3 adds three blocks. `links`: the OmniFlow arm of seed 7 again on every link profile the engine has, read at
// every fixed step for the age of the oldest count; the 5G run must equal the main run. `outage`: the 5G run once
// more with the twin's own "drop link" outage, started where the dashboard's button opens the twin. `camera`: copied
// from public/analysis/results.json, the output of the camera test in scripts/retail_analysis/.
//
// Round 6 adds `cameraError`: the OmniFlow arm of all 31 seeds again with the simulated cameras counting as wrongly
// as the camera test measured in each of its zones, and at half and double.
//
// The rubric round adds `ledger` (alert to decision to action to check, across the 30 runs' alerts, read from the
// scale-1 camera-error runs, which are the main runs), `space` (zone peaks, the checkout line and the funnel of the
// charted run, read at the samples it already takes), `links.outageSweep` (the outage held 10, 30, 60 and 120 s) and
// `forecast` on each charted action whose receipt holds both predicted lines.
//
// The top-level `forecast` scores those forecasts: the OmniFlow arm of the 30 runs again, read at every fixed step,
// each taken action's last predicted sample against the same measure of the same run at that moment.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
// The twin's own run and its 30-run comparison (src/state/store.ts: DEFAULT_SEED, MONTE_CARLO_SEEDS).
const SEED = 7
const SEEDS = Array.from({ length: 30 }, (_, i) => 101 + i)
const MEASURES = ['walkwayBlockedS', 'avgPayWaitS', 'avgFitWaitS', 'served']
const LESS_IS_BETTER = { walkwayBlockedS: true, avgPayWaitS: true, avgFitWaitS: true, served: false }
// The dashboard's button opens the twin this many seconds before the walkway alert (dashboard.js reads `openAtS`).
const OPEN_BEFORE_S = 30
// The twin's "drop link" button (src/ui/panels/LinkPanel.tsx DROP_S); checked against that file below.
const OUTAGE_S = 10
const CAMERA_FILE = 'public/analysis/results.json'
const CAMERA_CODE = 'scripts/retail_analysis/camera.py'

const [mode, file] = process.argv.slice(2)
if (!['--out', '--check'].includes(mode) || !file) {
  console.error('usage: node scripts/record-surge.mjs --out <file> | --check <file>')
  process.exit(2)
}

/** Three decimals, unless that would change what m:ss or a whole number shows. */
function tidy(v) {
  if (!Number.isFinite(v) || Number.isInteger(v)) return v
  const r = Math.round(v * 1000) / 1000
  return Math.round(r) === Math.round(v) ? r : v
}
const tidyAll = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tidy(v)]))

function same(a, b, path = '$') {
  if (Object.is(a, b)) return null
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return path
  if (Array.isArray(a) !== Array.isArray(b)) return path
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const k of keys) {
    const d = same(a[k], b[k], Array.isArray(a) ? `${path}[${k}]` : `${path}.${k}`)
    if (d) return d
  }
  return null
}

/**
 * One arm of one seed, sampled every 10 simulated seconds: the engine's own `snapshot().metrics` for each of the
 * four measures, so far. The engine's series carry queue lengths, not these running figures. At the same samples,
 * the most people each zone held (its true count), the longest checkout line and the most people standing in the
 * walkway.
 */
function recordArm(sim, seed, policy, everyS, zoneIds) {
  const run = sim.createSim({ seed, policy })
  const start = run.snapshot()
  const soFar = new Map()
  const peaks = { zones: Object.fromEntries(zoneIds.map((z) => [z, 0])), queue: 0, inWalkway: 0 }
  for (let t = 0; t <= run.config.durationS; t += everyS) {
    run.runTo(t)
    const s = run.snapshot()
    const m = s.metrics
    soFar.set(t, Object.fromEntries(MEASURES.map((k) => [k, m[k]])))
    for (const z of zoneIds) peaks.zones[z] = Math.max(peaks.zones[z], s.zones[z].trueCount)
    peaks.queue = Math.max(peaks.queue, s.checkout.queue)
    peaks.inWalkway = Math.max(peaks.inWalkway, s.checkout.spill)
  }
  return { config: run.config, start, end: run.snapshot(), soFar, peaks }
}

function armOut(rec, twinArm) {
  const series = Object.fromEntries(MEASURES.map((k) => [k, twinArm.series.t.map((t) => {
    const v = rec.soFar.get(t)?.[k]
    if (v === undefined) throw new Error(`no ${k} reading at ${t} s`)
    return tidy(v)
  })]))
  const metrics = tidyAll(twinArm.metrics)
  // The chart ends at the figure's own number: the last sample of each series is the run's final metric.
  for (const k of MEASURES) {
    if (series[k][series[k].length - 1] !== metrics[k]) throw new Error(`${k}: last sample ${series[k][series[k].length - 1]} differs from the final metric ${metrics[k]}`)
  }
  return { metrics, staffHours: twinArm.staffHours, series }
}

const median = (values) => {
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}
/** The slowest tenth starts here: the 90th percentile by nearest rank. */
const p90 = (values) => [...values].sort((a, b) => a - b)[Math.ceil(0.9 * values.length) - 1]

/**
 * The OmniFlow arm of one seed on one link profile, read at every fixed step (the engine's DT_S): the age of the
 * oldest count the supervisor sees (`snapshot().link.ageS`) moves in steps of DT_S, so a coarser reading would miss
 * its worst. With `outage`, the uplink is dropped for `outage.forS` seconds from `outage.fromS`, and the back-fill
 * is timed from the step the link is back to the step the engine stops back-filling.
 */
function recordLink(sim, dtS, seed, link, walkwayRule, outage = null) {
  const run = sim.createSim({ seed, policy: 'omniflow', link })
  const ages = []
  let upS = null
  let backfillS = null
  let wasDown = false
  const withheldIds = new Set()
  const floorChecks = new Set()
  const steps = Math.round(run.config.durationS / dtS)
  for (let k = 1; k <= steps; k++) {
    const t = k * dtS
    if (outage && run.timeS === outage.fromS) run.dropLink(outage.forS)
    run.runTo(t)
    const now = run.snapshot()
    // The end of the run forgets this: the engine clears `withheld` once fresh counts are back. By id, not by rule:
    // an early checkout alert becomes the walkway alert in place (src/sim/rules.ts), and may be withheld before it does.
    for (const i of now.incidents) if (i.withheld) withheldIds.add(i.id)
    // Every time someone was sent to look at the checkout (the one action a withheld alert offers), by alert and
    // decision time: the same alert can ask again and again, and each look keeps a member of staff from the queue.
    for (const i of now.incidents) if (i.stage === 'pay' && i.chosen === 'verify_on_floor' && i.decidedAtS != null) floorChecks.add(`${i.id}@${i.decidedAtS}`)
    const l = now.link
    ages.push(l.ageS)
    if (l.down) wasDown = true
    else if (wasDown && upS === null) upS = t
    if (upS !== null && backfillS === null && !l.backfilling) backfillS = t - upS
  }
  if (outage && !wasDown) throw new Error(`${link}: the outage at ${outage.fromS} s never took the link down`)
  if (outage && backfillS === null) throw new Error(`${link}: the back-fill after the outage never finished`)
  const end = run.snapshot()
  const walk = end.incidents.find((i) => i.rule === walkwayRule) ?? null
  return {
    end,
    withheldEver: walk ? withheldIds.has(walk.id) : false,
    floorChecks: floorChecks.size,
    out: {
      metrics: Object.fromEntries(MEASURES.map((k) => [k, tidy(end.metrics[k])])),
      ageS: { typical: tidy(median(ages)), worst: tidy(Math.max(...ages)) },
      walkwayAlert: walk && { raisedS: tidy(walk.raisedAtS), actionedS: tidy(walk.actionedAtS), action: walk.chosen, withheld: walk.withheld },
      messagesSent: end.link.messagesSent,
      messagesLost: end.link.messagesLost,
      bytesSent: end.link.bytesSent,
      bytesVideoEquivalent: tidy(end.link.bytesVideoEquivalent),
      ...(outage ? { backfillS: tidy(backfillS) } : {}),
    },
  }
}

/**
 * Every forecast the OmniFlow arm of one seed made, read at every fixed step. A forecast is the receipt frozen when
 * an alert is decided (src/sim/outcome.ts receiptAt): its last predicted sample is the rule's own measure in the
 * roll-out with the chosen action (src/sim/rollout.ts storeMetric), at the end of the roll-out that scored it, which
 * started at the scoring's atS and ran OPTIMISER.horizonS. The same measure is read from this run at that moment.
 * Reads the engine's state and never writes it, so the run is the main run (checked by the caller).
 */
function forecastRecords(sim, rules, copy, dtS, everyS, seed) {
  const run = sim.createSim({ seed, policy: 'omniflow' })
  const w = run.world
  const seen = new Set()
  const recs = []
  const steps = Math.round(run.config.durationS / dtS)
  for (let k = 1; k <= steps; k++) {
    run.runTo(k * dtS)
    for (const inc of w.control.incidents) {
      const p = inc.pub
      if (p.decidedAtS === null || p.receipt === null || p.chosen === null) continue
      const key = `${p.id}@${p.decidedAtS}`
      if (seen.has(key)) continue
      seen.add(key)
      const none = inc.score?.options.find((o) => o.id === 'no_action')
      if (!none) throw new Error(`forecast: seed ${seed} ${p.id} has a receipt but no scoring`)
      const r = p.receipt
      recs.push({
        inc, ruleKey: inc.rule, stage: p.stage, alert: copy.incidentTitle(p), decidedS: p.decidedAtS, chosen: p.chosen,
        recommended: p.options.find((o) => o.recommended)?.id ?? null,
        horizonS: (none.curve.length - 1) * everyS, endS: inc.score.atS + (none.curve.length - 1) * everyS,
        spanS: (Math.max(2, r.predicted.length, r.noAction.length) - 1) * everyS,
        predicted: r.predicted[r.predicted.length - 1], actionedS: null, realised: null,
      })
    }
    for (const rec of recs) {
      const p = rec.inc.pub
      if (rec.actionedS === null && p.decidedAtS === rec.decidedS && p.actionedAtS !== null && p.actionedAtS >= rec.decidedS) rec.actionedS = p.actionedAtS
      if (rec.realised === null && w.timeS >= rec.endS - 1e-9) rec.realised = rules.storeMetric(w, rec.ruleKey)
    }
  }
  return { end: run.snapshot(), recs: recs.map(({ inc, ...rec }) => ({ id: inc.pub.id, ...rec })) }
}

/** The camera test's own result, copied: the page shows only what this file says. */
function readCamera() {
  let results
  try {
    results = JSON.parse(readFileSync(new URL(`../${CAMERA_FILE}`, import.meta.url), 'utf8'))
  } catch (e) {
    throw new Error(`camera: cannot read ${CAMERA_FILE}: ${e.message}`)
  }
  const c = results.camera
  if (!c) throw new Error(`camera: ${CAMERA_FILE} has no "camera" key`)
  // The detector and tracker classes the test ran, by name, from the test's own code.
  const code = readFileSync(new URL(`../${CAMERA_CODE}`, import.meta.url), 'utf8')
  const detector = code.match(/^\s*from rfdetr import (\w+)/m)?.[1]
  const tracker = code.match(/^\s*from trackers import (\w+)/m)?.[1]
  if (!detector || !tracker) throw new Error(`camera: no detector or tracker import found in ${CAMERA_CODE}`)
  const zone = (z) => ({
    exactFrames: z.exact_frames, meanError: tidy(z.mae),
    labelledPersonFrames: z.labelled_person_frames, predictedPersonFrames: z.predicted_person_frames,
  })
  for (const k of ['clip', 'credit', 'frames', 'fps', 'labelled_crossings', 'predicted_crossings', 'matched_crossings', 'identity_caveat', 'occupancy', 'versions']) {
    if (c[k] === undefined) throw new Error(`camera: ${CAMERA_FILE} camera.${k} is missing`)
  }
  return {
    source: CAMERA_FILE,
    code: CAMERA_CODE,
    clip: c.clip,
    credit: c.credit,
    sourceUrl: c.source_url,
    frames: c.frames,
    fps: c.fps,
    labelledCrossings: c.labelled_crossings,
    predictedCrossings: c.predicted_crossings,
    matchedCrossings: c.matched_crossings,
    matchToleranceFrames: c.match_tolerance_frames,
    zones: { left: zone(c.occupancy.left), right: zone(c.occupancy.right) },
    caveat: c.identity_caveat,
    detector: { name: detector, package: 'rfdetr', version: c.versions.rfdetr },
    tracker: { name: tracker, package: 'trackers', version: c.versions.trackers },
  }
}

async function record() {
  const camera = readCamera()
  const server = await createServer({
    root: ROOT, configFile: false, logLevel: 'error', appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const sim = await server.ssrLoadModule('/src/sim/index.ts')
    const layout = await server.ssrLoadModule('/src/sim/layout.ts')
    const params = await server.ssrLoadModule('/src/sim/params.ts')
    const copy = await server.ssrLoadModule('/src/ui/lib/copy.ts')
    const rules = await server.ssrLoadModule('/src/sim/rules.ts')
    const control = await server.ssrLoadModule('/src/sim/controlState.ts')

    // Seed 7: the twin's comparison, and the same two runs again sampled along the way. Both must agree to the bit.
    const twin = sim.runComparison(SEED)
    const base = recordArm(sim, SEED, 'baseline', params.SERIES.everyS, layout.ZONE_ORDER)
    const omni = recordArm(sim, SEED, 'omniflow', params.SERIES.everyS, layout.ZONE_ORDER)
    for (const [name, rec, arm] of [['baseline', base, twin.baseline], ['omniflow', omni, twin.omniflow]]) {
      const d = same(rec.end.metrics, arm.metrics, `${name}.metrics`) ?? same(rec.end.series, arm.series, `${name}.series`)
      if (d) throw new Error(`sampled run differs from runComparison at ${d}`)
      const last = rec.soFar.get(rec.end.durationS)
      for (const k of MEASURES) {
        if (last?.[k] !== arm.metrics[k]) throw new Error(`${name}: ${k} last sample ${last?.[k]} differs from the final metric ${arm.metrics[k]}`)
      }
    }
    if (base.end.incidents.length !== 0) throw new Error('baseline arm raised alerts')

    const place = Object.fromEntries(copy.STAGES.map((s) => [s.id, s.place]))
    // The forecast receipt is sampled every SERIES.everyS from the decision (src/sim/rollout.ts); the twin's card
    // spaces it by its own SAMPLE_S (src/ui/incident/Receipt.tsx). Checked equal, so the span here is the card's.
    const receiptCode = readFileSync(new URL('../src/ui/incident/Receipt.tsx', import.meta.url), 'utf8')
    const receiptSampleS = Number(receiptCode.match(/const SAMPLE_S = (\d+)/)?.[1])
    if (receiptSampleS !== params.SERIES.everyS) throw new Error(`the twin's receipt is sampled every ${receiptSampleS} s, the engine every ${params.SERIES.everyS} s`)
    // Where the two predicted lines of the receipt end, rounded and spanned as the twin's alert card does (Receipt.tsx),
    // and what they count, in the card's own words (copy.ts METRIC).
    const forecastOf = (r, stage) => r && r.predicted.length > 1 && r.noAction.length > 1
      ? {
          measure: copy.METRIC[stage],
          spanS: (Math.max(2, r.predicted.length, r.noAction.length) - 1) * receiptSampleS,
          predictedEnd: Math.round(r.predicted[r.predicted.length - 1]), noActionEnd: Math.round(r.noAction[r.noAction.length - 1]),
        }
      : null
    const actions = omni.end.incidents.map((i) => {
      // The engine's own check of the action (2 minutes before against 2 after), once it has run; null when the
      // alert cleared first.
      // The word is the twin's own for a checked action (copy.ts followWord: "Worked" or "No change"). By the end of
      // the run the alert has cleared and the twin shows no word, so the word is read as at the moment of the check.
      const outcome = i.outcome ? { ...tidyAll(i.outcome), word: copy.followWord({ ...i, status: 'verified' }) } : null
      const forecast = forecastOf(i.receipt, i.stage)
      return {
        id: i.id, raisedS: tidy(i.raisedAtS), decidedS: tidy(i.decidedAtS), actionedS: tidy(i.actionedAtS), clearedS: tidy(i.clearedAtS),
        stage: i.stage, area: i.area, place: place[i.stage], rule: i.rule, ruleWords: copy.ruleWords(i.rule, omni.config.spillThreshold), alert: copy.incidentTitle(i), status: i.status,
        action: i.chosen, actionName: i.chosen ? copy.ACTIONS[i.chosen].name : null, outcome,
        ...(forecast ? { forecast } : {}),
      }
    })

    // The walkway alert: the engine's own rule for a queue standing in the walkway (src/sim/rules.ts RULE_INFO.pay).
    const walkwayRule = rules.RULE_INFO.pay.name
    const walkway = actions.find((a) => a.rule === walkwayRule) ?? null
    const openAtS = walkway ? Math.max(0, walkway.raisedS - OPEN_BEFORE_S) : null

    // The same OmniFlow run on every synthetic link profile. 5G is the engine's default: it must be the main run.
    // Empirical trace-replay profiles (p.trace) are recorded by scripts/analyze-5g-dataset.mjs into 5g-dataset.json.
    const synthProfiles = Object.entries(layout.LINK_PROFILES).filter(([, p]) => !p.trace)
    const links = []
    let fiveG = null
    for (const [id, p] of synthProfiles) {
      const r = recordLink(sim, params.DT_S, SEED, id, walkwayRule)
      if (id === omni.config.link) {
        const d = same(r.end.metrics, twin.omniflow.metrics, `links.${id}.metrics`) ?? same(r.end.series, twin.omniflow.series, `links.${id}.series`)
        if (d) throw new Error(`the ${p.label} run differs from the main run at ${d}`)
        fiveG = r
      }
      // How many of the store's cameras the profile's uplink could carry as live video, for a look at a zone the
      // counts leave uncertain. Arithmetic on the engine's own settings (uplink Mbps over Mbps per camera).
      const videoCameras = Math.min(control.CAMERA_NODE_COUNT, Math.floor(p.upMbps / params.SENSE.videoMbpsPerCamera))
      links.push({ id, label: p.label, rttMs: p.rttMs, jitterMs: p.jitterMs, lossPct: p.lossPct, upMbps: p.upMbps, provenance: p.provenance, videoCameras, floorChecks: r.floorChecks, ...r.out })
      process.stderr.write(`\rlinks ${links.length}/${synthProfiles.length}`)
    }
    process.stderr.write('\n')
    if (!fiveG) throw new Error(`no link profile matches the main run's link ${omni.config.link}`)

    // One outage on the main run's link, as long as the twin's own button makes it, from where the button opens the twin.
    const panel = readFileSync(new URL('../src/ui/panels/LinkPanel.tsx', import.meta.url), 'utf8')
    const dropS = Number(panel.match(/const DROP_S = (\d+)/)?.[1])
    if (dropS !== OUTAGE_S) throw new Error(`the twin's drop-link button is ${dropS} s, the recorder says ${OUTAGE_S} s`)
    const outage = openAtS === null ? null : {
      profile: omni.config.link, fromS: openAtS, forS: OUTAGE_S,
      ...recordLink(sim, params.DT_S, SEED, omni.config.link, walkwayRule, { fromS: openAtS, forS: OUTAGE_S }).out,
    }

    // The same outage start, the link down for longer each time. No outage is the main run; 10 s is the outage above.
    const SWEEP_S = [10, 30, 60, 120]
    // withheld: the walkway alert's recommendation was held back for stale counts at some point of the run.
    // actionedS: when the action on that alert took effect, the time that decides how long the walkway stays blocked.
    // floorChecks: how many times someone was sent to look at the checkout in the run. On stale counts that is the only advice, and
    // whoever is looking is not free to tidy the queue: why a longer outage is not always the worse one.
    const sweepRow = (r) => ({
      walkwayAlertS: r.out.walkwayAlert ? r.out.walkwayAlert.raisedS : null, actionedS: r.out.walkwayAlert ? r.out.walkwayAlert.actionedS : null,
      withheld: r.out.walkwayAlert ? r.withheldEver : null, floorChecks: r.floorChecks, walkwayBlockedS: r.out.metrics.walkwayBlockedS,
    })
    const outageSweep = openAtS === null ? null : (() => {
      const { withheld, ...none } = sweepRow(fiveG)
      if (none.walkwayAlertS !== walkway.raisedS || none.walkwayBlockedS !== tidy(twin.omniflow.metrics.walkwayBlockedS)) {
        throw new Error(`outage sweep: no outage gives walkway alert ${none.walkwayAlertS} s, blocked ${none.walkwayBlockedS} s; the main run ${walkway.raisedS} s, ${twin.omniflow.metrics.walkwayBlockedS} s`)
      }
      const levels = SWEEP_S.map((forS) => {
        process.stderr.write(`\routage sweep ${forS} s   `)
        return { forS, ...sweepRow(recordLink(sim, params.DT_S, SEED, omni.config.link, walkwayRule, { fromS: openAtS, forS })) }
      })
      process.stderr.write('\n')
      const ten = levels.find((l) => l.forS === OUTAGE_S)
      if (!ten || ten.walkwayAlertS !== (outage.walkwayAlert ? outage.walkwayAlert.raisedS : null) || ten.walkwayBlockedS !== outage.metrics.walkwayBlockedS) {
        throw new Error(`outage sweep: the ${OUTAGE_S} s level differs from links.outage`)
      }
      return {
        about: `The OmniFlow arm of this seed on the main link again, the uplink dropped from the same moment as links.outage for ${SWEEP_S.join(', ')} s: when the walkway alert was raised, whether its recommendation was withheld for stale counts, and how long the walkway was blocked. Simulated.`,
        fromS: openAtS,
        none,
        levels,
      }
    })()

    const runs = []
    for (const seed of SEEDS) {
      runs.push(sim.metricsForSeed(seed))
      process.stderr.write(`\rseeds ${runs.length}/${SEEDS.length}`)
    }
    process.stderr.write('\n')
    const spread = sim.summariseSeeds(runs)
    const pick = (m) => Object.fromEntries(MEASURES.map((k) => [k, tidyAll(m[k] ?? {})]))
    // The twin's verdict (Scoreboard.tsx): whole seconds or whole people, equal when they round the same.
    const tally = Object.fromEntries(MEASURES.map((k) => {
      const t = { better: 0, worse: 0, equal: 0 }
      for (const r of runs) {
        const b = Math.round(r.baseline[k])
        const o = Math.round(r.omniflow[k])
        t[b === o ? 'equal' : (LESS_IS_BETTER[k] ? o < b : o > b) ? 'better' : 'worse']++
      }
      return [k, t]
    }))

    // The camera test's error, fed back into the simulation. Each zone of the test gives one scale: person-frames the
    // model counted over person-frames the hand labels hold. The OmniFlow arm of every seed runs again with every
    // simulated camera count multiplied by that scale (SimConfig.countScale), and at half and double to show where it
    // breaks. The run without OmniFlow raises no alerts, so it does not depend on the scale and is not repeated.
    const ratio = (z) => Math.round((z.predictedPersonFrames / z.labelledPersonFrames) * 1000) / 1000
    const errorLevels = [
      { id: 'half', scale: 0.5, from: 'chosen' },
      { id: 'low', scale: ratio(camera.zones.right), from: 'camera.zones.right' },
      { id: 'exact', scale: 1, from: 'main' },
      { id: 'high', scale: ratio(camera.zones.left), from: 'camera.zones.left' },
      { id: 'double', scale: 2, from: 'chosen' },
    ]
    // The end of one OmniFlow run at a count scale: its metrics, and when its first walkway alert was raised (null
    // when there was none). Every level runs the same way, the exact one included, so the alert times compare.
    const endOf = (seed, countScale) => {
      const run = sim.createSim({ seed, policy: 'omniflow', countScale })
      run.runTo(run.config.durationS)
      const end = run.snapshot()
      const first = end.incidents.filter((i) => i.rule === walkwayRule).map((i) => i.raisedAtS).sort((a, b) => a - b)[0]
      return { metrics: end.metrics, walkwayAlertS: first ?? null, incidents: end.incidents }
    }
    const ERROR_KEYS = ['walkwayBlockedS', 'served', 'alertsRaised']
    const cameraError = []
    // The 30 OmniFlow runs at scale 1 are the main runs (checked below); the ledger reads their alerts.
    let exactRuns = null
    for (const level of errorLevels) {
      const own = endOf(SEED, level.scale)
      const all = SEEDS.map((seed, i) => {
        process.stderr.write(`\rcamera error ${level.id} ${i + 1}/${SEEDS.length}   `)
        return endOf(seed, level.scale)
      })
      if (level.scale === 1) {
        const d = same(own.metrics, twin.omniflow.metrics, 'cameraError.exact.run') ?? all.map((r, i) => same(r.metrics, runs[i].omniflow, `cameraError.exact.seed${SEEDS[i]}`)).find(Boolean)
        if (d) throw new Error(`camera error: a run at scale 1 differs from the main runs at ${d}`)
        exactRuns = all
      }
      let better = 0
      all.forEach((r, i) => { if (Math.round(r.metrics.walkwayBlockedS) < Math.round(runs[i].baseline.walkwayBlockedS)) better++ })
      const alerts = all.map((r) => r.walkwayAlertS).filter((v) => v !== null)
      cameraError.push({
        ...level,
        run: { ...Object.fromEntries(ERROR_KEYS.map((k) => [k, tidy(own.metrics[k])])), walkwayAlertS: own.walkwayAlertS === null ? null : tidy(own.walkwayAlertS) },
        median: Object.fromEntries(ERROR_KEYS.map((k) => [k, tidy(median(all.map((r) => r.metrics[k])))])),
        walkwayBetter: better,
        // The walkway alert across the runs: how many raised one, and the median time of the first.
        walkwayAlert: { runs: alerts.length, medianS: alerts.length ? tidy(median(alerts)) : null },
      })
    }
    process.stderr.write('\n')
    const exact = cameraError.find((l) => l.id === 'exact')
    if (exact.median.walkwayBlockedS !== tidy(spread.omniflow.walkwayBlockedS.median)) throw new Error(`camera error: the exact level's median ${exact.median.walkwayBlockedS} differs from the 30-run median ${spread.omniflow.walkwayBlockedS.median}`)

    // What the early warning is worth: the OmniFlow arm of every seed again with the stand-in manager deciding on each
    // alert a set time late (SimConfig.decideDelayS). Same staff, same alerts, same actions, started later. No delay
    // is the main runs; never is the run without OmniFlow.
    const LATE_S = [60, 120, 300]
    const lateEnd = (seed, decideDelayS) => {
      const run = sim.createSim({ seed, policy: 'omniflow', decideDelayS })
      run.runTo(run.config.durationS)
      return run.snapshot().metrics
    }
    const late = LATE_S.map((delayS) => {
      const all = SEEDS.map((seed, i) => {
        process.stderr.write(`\rlate ${delayS} s ${i + 1}/${SEEDS.length}   `)
        return lateEnd(seed, delayS)
      })
      let better = 0
      all.forEach((m, i) => { if (Math.round(m.walkwayBlockedS) < Math.round(runs[i].baseline.walkwayBlockedS)) better++ })
      return {
        delayS,
        run: Object.fromEntries(MEASURES.map((k) => [k, tidy(lateEnd(SEED, delayS)[k])])),
        median: Object.fromEntries(MEASURES.map((k) => [k, tidy(median(all.map((m) => m[k])))])),
        walkwayBetter: better,
      }
    })
    process.stderr.write('\n')
    {
      const d = same(lateEnd(SEED, 0), twin.omniflow.metrics, 'late.0.run')
      if (d) throw new Error(`late: a run with no delay differs from the main run at ${d}`)
    }

    // The response ledger: every alert of the 30 OmniFlow runs, staff escalations left out (they are about a task
    // nobody accepted, not about the store), timed from the engine's own stamps. A step counts only the alerts that
    // reached it. The problem starts onsetToAlertS before the alert is raised.
    if (!exactRuns) throw new Error('ledger: no scale-1 runs to read')
    const isStaff = (i) => i.stage === 'staff'
    const timesOf = (i) => ({
      noticeS: i.onsetToAlertS,
      decideS: i.decidedAtS === null ? null : i.decidedAtS - i.raisedAtS,
      effectS: i.decidedAtS === null || i.actionedAtS === null ? null : i.actionedAtS - i.decidedAtS,
      totalS: i.actionedAtS === null ? null : i.onsetToAlertS + i.actionedAtS - i.raisedAtS,
    })
    const alerts = exactRuns.flatMap((r) => r.incidents.filter((i) => !isStaff(i)))
    const timed = alerts.map(timesOf)
    const step = (id, key) => {
      const v = timed.map((t) => t[key]).filter((x) => x !== null)
      return { id, n: v.length, medianS: v.length ? tidy(median(v)) : null, p90S: v.length ? tidy(p90(v)) : null }
    }
    const checked = alerts.filter((i) => i.outcome !== null)
    const byAction = new Map()
    for (const i of checked) {
      const name = i.chosen ? copy.ACTIONS[i.chosen].name : null
      const row = byAction.get(name) ?? { action: name, checked: 0, worked: 0 }
      row.checked++
      if (i.outcome.improved) row.worked++
      byAction.set(name, row)
    }
    const walkwayInc = omni.end.incidents.find((i) => i.id === walkway?.id) ?? null
    if (walkway && !walkwayInc) throw new Error('ledger: the charted walkway alert is not among the run\'s incidents')
    let ledgerRun = null
    if (walkwayInc) {
      const t = timesOf(walkwayInc)
      if (t.decideS === null || t.effectS === null) throw new Error('ledger: the charted walkway alert was never decided or never took effect')
      if (Math.abs(walkway.raisedS + t.decideS + t.effectS - walkway.actionedS) > 0.01) {
        throw new Error(`ledger: the charted walkway alert's steps ${walkway.raisedS} + ${t.decideS} + ${t.effectS} do not reach its actionedS ${walkway.actionedS}`)
      }
      ledgerRun = { alert: walkway.alert, ...tidyAll(t) }
    }
    const ledger = {
      about: `Every alert the supervisor raised in the ${SEEDS.length} OmniFlow runs of days (the same seeds), staff escalations left out: seconds from the problem starting to the alert, to the stand-in manager's decision, to the action in effect, and the engine's own check ${params.RULES.verifyAfterS} s after. Simulated.`,
      seeds: SEEDS.length,
      alerts: alerts.length,
      steps: [step('notice', 'noticeS'), step('decide', 'decideS'), step('effect', 'effectS'), step('total', 'totalS')],
      checkAfterS: params.RULES.verifyAfterS,
      verdicts: { checked: checked.length, worked: checked.filter((i) => i.outcome.improved).length, noChange: checked.filter((i) => !i.outcome.improved).length },
      byAction: [...byAction.values()].sort((a, b) => b.checked - a.checked || String(a.action).localeCompare(String(b.action))),
      run: ledgerRun,
    }

    // The forecast scored against what then happened in the same run. Each alert of the 30 OmniFlow runs whose
    // recommended action was decided, carried a receipt and took effect: the last predicted sample against the true
    // measure of the run at the moment that sample stands for. Within WITHIN people counts as close.
    const WITHIN = 2
    const everyS = params.SERIES.everyS
    // The charted run first: the receipts read here must be the ones run.actions prints.
    {
      const own = forecastRecords(sim, rules, copy, params.DT_S, everyS, SEED)
      const d = same(own.end.metrics, twin.omniflow.metrics, 'forecast.run')
      if (d) throw new Error(`forecast: the run read step by step differs from the main run at ${d}`)
      for (const a of actions.filter((x) => x.forecast)) {
        const r = own.recs.filter((x) => x.id === a.id).at(-1)
        if (!r || Math.round(r.predicted) !== a.forecast.predictedEnd || r.spanS !== a.forecast.spanS) throw new Error(`forecast: ${a.id} reads differently from run.actions`)
        if (Math.abs(r.endS - (r.decidedS + r.spanS)) > everyS / 2 + 1e-9) throw new Error(`forecast: ${a.id} ends at ${r.endS} s, ${r.decidedS} + ${r.spanS} s on the card`)
      }
    }
    const scored = []
    let excluded = 0
    let notTaken = 0
    SEEDS.forEach((seed, i) => {
      process.stderr.write(`\rforecast ${i + 1}/${SEEDS.length}   `)
      const own = forecastRecords(sim, rules, copy, params.DT_S, everyS, seed)
      const d = same(own.end.metrics, runs[i].omniflow, `forecast.seed${seed}`)
      if (d) throw new Error(`forecast: the run read step by step differs from the main run at ${d}`)
      for (const r of own.recs) {
        if (r.chosen !== r.recommended || r.actionedS === null) { notTaken++; continue }
        if (r.realised === null) {
          if (r.endS <= own.end.timeS + 1e-9) throw new Error(`forecast: seed ${seed} ${r.id} was never read at ${r.endS} s`)
          excluded++
          continue
        }
        scored.push({ ...r, error: r.predicted - r.realised })
      }
    })
    process.stderr.write('\n')
    const kinds = [...new Set(scored.map((r) => r.alert))]
    // One look-ahead for every alert, or one per kind of alert when they differ.
    const horizons = [...new Set(scored.map((r) => r.horizonS))]
    const horizonS = horizons.length === 1 ? horizons[0] : Object.fromEntries(kinds.map((alert) => {
      const h = [...new Set(scored.filter((r) => r.alert === alert).map((r) => r.horizonS))]
      if (h.length !== 1) throw new Error(`forecast: ${alert} looks ahead ${h.join(' and ')} s`)
      return [alert, h[0]]
    }))
    if (horizons.length === 1 && horizonS !== params.OPTIMISER.horizonS) throw new Error(`forecast: the receipts look ahead ${horizonS} s, the optimiser ${params.OPTIMISER.horizonS} s`)
    const absErr = (rs) => rs.map((r) => Math.abs(r.error))
    const within = (rs) => rs.filter((r) => Math.abs(r.error) <= WITHIN).length
    const forecastScore = {
      about: `For every alert in the ${SEEDS.length} OmniFlow runs whose recommended action was taken, the queue or head count the twin forecast for the end of its ${params.OPTIMISER.horizonS / 60}-minute look-ahead against the true count the same simulated run then reached at that moment, within ${WITHIN} people counting as close. A consistency check, not a measure of forecast accuracy: the forecast is a copy of the same simulated store with the same random draws, so it meets the same shoppers, and the difference comes only from when staff really decided and accepted and from other alerts acted on meanwhile. Not scored against a real store.`,
      seeds: SEEDS.length,
      horizonS,
      n: scored.length,
      excluded,
      medianAbsError: scored.length ? tidy(median(absErr(scored))) : null,
      within: { tolerance: WITHIN, count: within(scored) },
      bias: scored.length ? tidy(median(scored.map((r) => r.error))) : null,
      byAlert: kinds.map((alert) => {
        const rs = scored.filter((r) => r.alert === alert)
        const measures = [...new Set(rs.map((r) => copy.METRIC[r.stage]))]
        if (measures.length !== 1) throw new Error(`forecast: ${alert} counts ${measures.join(' and ')}`)
        return {
          alert, measure: measures[0], n: rs.length,
          medianPredicted: tidy(median(rs.map((r) => r.predicted))), medianRealised: tidy(median(rs.map((r) => r.realised))),
          medianAbsError: tidy(median(absErr(rs))), withinCount: within(rs),
        }
      }).sort((a, b) => b.n - a.n || a.alert.localeCompare(b.alert)),
    }
    process.stderr.write(`forecast: ${scored.length} scored, ${excluded} past the end of the run, ${notTaken} not taken\n`)

    // Space on the charted run, both arms, at the samples recordArm already takes.
    const spaceArm = (rec) => ({
      zones: Object.fromEntries(layout.ZONE_ORDER.map((z) => {
        const peak = rec.peaks.zones[z]
        return [z, { peak, m2PerPerson: peak ? Math.round((rec.end.zones[z].areaM2 / peak) * 100) / 100 : null }]
      })),
      queue: { people: rec.peaks.queue, metres: tidy(rec.peaks.queue * layout.QUEUE_SPACING_M), inWalkway: rec.peaks.inWalkway },
      funnel: {
        entered: rec.end.metrics.entered, served: rec.end.metrics.served, left: rec.end.metrics.left,
        inside: rec.end.series.inside[rec.end.series.inside.length - 1],
      },
    })
    const spaceBase = spaceArm(base)
    const spaceOmni = spaceArm(omni)
    const space = {
      about: `The charted run, without and with OmniFlow: the most people each zone held (its true count) and the longest checkout line, read every ${params.SERIES.everyS} s of the run; floor area per person at that peak; the line in metres at one place every ${layout.QUEUE_SPACING_M} m; people through the store by the end. Simulated.`,
      sampleS: params.SERIES.everyS,
      queueSpacingM: layout.QUEUE_SPACING_M,
      zones: layout.ZONE_ORDER.map((z) => ({
        id: z, name: layout.ZONES[z].name, areaM2: tidy(omni.end.zones[z].areaM2), capacity: omni.end.zones[z].capacity,
        baseline: spaceBase.zones[z], omniflow: spaceOmni.zones[z],
      })),
      checkoutQueue: { baseline: spaceBase.queue, omniflow: spaceOmni.queue },
      funnel: { baseline: spaceBase.funnel, omniflow: spaceOmni.funnel },
    }

    const counters = base.start.checkout.counters
    return {
      about: 'Recorded by scripts/record-surge.mjs from the OmniFlow store twin engine (src/sim). Simulated, not measured.',
      seed: SEED,
      durationS: base.config.durationS,
      sampleS: params.SERIES.everyS,
      run: {
        t: twin.baseline.series.t,
        baseline: armOut(base, twin.baseline),
        omniflow: armOut(omni, twin.omniflow),
        actions,
        walkwayRule,
        openAtS,
      },
      links: {
        about: 'The OmniFlow arm of this seed on each simulated link profile of the engine (src/sim/layout.ts LINK_PROFILES), read at every fixed step. Each profile\'s figures and provenance are the engine\'s own settings, not measurements.',
        main: omni.config.link,
        stepS: params.DT_S,
        videoMbpsPerCamera: params.SENSE.videoMbpsPerCamera,
        cameras: control.CAMERA_NODE_COUNT,
        profiles: links,
        outage,
        outageSweep,
      },
      camera,
      cameraError: {
        about: 'The OmniFlow arm of every run again, with every head count the simulated cameras report multiplied by a scale (SimConfig.countScale). The low and high scales are the camera test\'s own error in its two zones: person-frames counted over person-frames labelled. Half and double are chosen, to show where it breaks. Simulated.',
        seeds: SEEDS.length,
        without: { run: tidy(twin.baseline.metrics.walkwayBlockedS), median: tidy(spread.baseline.walkwayBlockedS.median) },
        levels: cameraError,
      },
      late: {
        about: 'The OmniFlow arm of every run again, with the stand-in manager deciding on each alert a set time late (SimConfig.decideDelayS): the same staff, alerts and actions, started later. No delay is days.omniflow; never is days.baseline. Simulated.',
        seeds: SEEDS.length,
        levels: late,
      },
      ledger,
      forecast: forecastScore,
      space,
      days: {
        seeds: spread.seeds,
        measures: MEASURES,
        baseline: pick(spread.baseline),
        omniflow: pick(spread.omniflow),
        tally,
        perSeed: runs.map((r) => ({ seed: r.seed, baseline: MEASURES.map((k) => tidy(r.baseline[k])), omniflow: MEASURES.map((k) => tidy(r.omniflow[k])) })),
      },
      inputs: {
        staff: layout.STAFF_COUNT,
        counters: counters.length,
        countersOpenAtStart: counters.filter((c) => c.state === 'open').length,
        fittingRooms: layout.FITTING_ROOM_COUNT,
        storeLimit: layout.STORE_CAPACITY,
        insideAtStart: params.ARRIVALS.initialInside,
        walkwayWidthM: layout.WALKWAY_WIDTH_M,
        walkwayBlockedBelowClearM: layout.CLEAR_WIDTH_AMBER_M,
        spillThreshold: base.config.spillThreshold,
        // The two guards of the walkway alert: how long the queue must stand in the walkway before it goes out, and
        // the age past which a count is stale and the recommendation is held back.
        walkwayAlertAfterS: params.RULES.pay.onS,
        staleAfterS: layout.STALE_AFTER_S,
        // How the simulated cameras count (src/sim/sense.ts counted()): a head count is off by one with this chance,
        // rising with the people in view up to the cap. An assumption of the engine, not the camera test's result.
        sensing: { everyS: params.SENSE.everyS, miscountBase: params.SENSE.miscountBase, miscountPerHead: params.SENSE.miscountPerHead, miscountCap: params.SENSE.miscountCap },
        arrivals: { binS: params.ARRIVALS.profileBinS, perMin: base.start.arrivalProfile.map(tidy) },
      },
    }
  } finally {
    await server.close()
  }
}

/** Two-space JSON with arrays of plain values on one line, so the file stays short and diffs read. */
function print(v, pad = '') {
  if (Array.isArray(v)) {
    if (v.every((x) => x === null || typeof x !== 'object')) return `[${v.map((x) => JSON.stringify(x)).join(',')}]`
    return `[\n${v.map((x) => `${pad}  ${print(x, `${pad}  `)}`).join(',\n')}\n${pad}]`
  }
  if (v && typeof v === 'object') {
    const rows = Object.entries(v).map(([k, x]) => `${pad}  ${JSON.stringify(k)}: ${print(x, `${pad}  `)}`)
    return rows.length ? `{\n${rows.join(',\n')}\n${pad}}` : '{}'
  }
  return JSON.stringify(v)
}

const t0 = Date.now()
const data = await record()
const text = `${print(data)}\n`
const took = ((Date.now() - t0) / 1000).toFixed(1)
const head = (d) => {
  const m = (arm) => d.run[arm].metrics
  const f = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`
  return `seed ${d.seed}: walkway blocked ${f(m('baseline').walkwayBlockedS)} -> ${f(m('omniflow').walkwayBlockedS)}, checkout wait ${f(m('baseline').avgPayWaitS)} -> ${f(m('omniflow').avgPayWaitS)}, fitting wait ${f(m('baseline').avgFitWaitS)} -> ${f(m('omniflow').avgFitWaitS)}, served ${m('baseline').served} -> ${m('omniflow').served}; actions ${d.run.actions.length}; 30 runs better ${d.days.measures.map((k) => `${k} ${d.days.tally[k].better}/${d.days.seeds.length}`).join(', ')}`
}

const evidence = (d) => {
  const f = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`
  const link = (l) => `${l.label} age ${l.ageS.typical}/${l.ageS.worst} s walkway ${f(l.metrics.walkwayBlockedS)} lost ${l.messagesLost}/${l.messagesSent}`
  const o = d.links.outage
  const out = o ? `; outage ${o.forS} s from ${f(o.fromS)}: age worst ${o.ageS.worst} s, back-fill ${o.backfillS} s, walkway alert ${o.walkwayAlert ? f(o.walkwayAlert.raisedS) : 'none'}, walkway ${f(o.metrics.walkwayBlockedS)}` : '; no outage run'
  const c = d.camera
  const z = (k) => `${k} ${c.zones[k].exactFrames}/${c.frames} exact, mean error ${c.zones[k].meanError.toFixed(2)}`
  const fiveG = d.links.profiles.find((l) => l.id === d.links.main)
  return `links (typical/worst age): ${d.links.profiles.map(link).join('; ')}${out}; counts ${fiveG.bytesSent} B against video ${fiveG.bytesVideoEquivalent} B; camera ${c.detector.name} ${c.detector.version} + ${c.tracker.name} ${c.tracker.version}: crossings ${c.matchedCrossings}/${c.labelledCrossings} matched, ${z('left')}, ${z('right')}; button at ${d.run.openAtS} s; camera error (30-run median walkway, runs better than without, alerts): ${d.cameraError.levels.map((l) => `x${l.scale} ${f(l.median.walkwayBlockedS)} ${l.walkwayBetter}/${d.cameraError.seeds} ${l.median.alertsRaised} walkway alert ${l.walkwayAlert.medianS === null ? 'none' : f(l.walkwayAlert.medianS)} in ${l.walkwayAlert.runs}`).join(', ')}; without ${f(d.cameraError.without.median)}; manager late (30-run median walkway, served, runs better than without): ${d.late.levels.map((l) => `${l.delayS} s ${f(l.median.walkwayBlockedS)} ${l.median.served} ${l.walkwayBetter}/${d.late.seeds}`).join(', ')}${ledgerLine(d)}${sweepLine(d)}${spaceLine(d)}${forecastLine(d)}`
}
const ledgerLine = (d) => {
  const L = d.ledger
  return `; ledger ${L.alerts} alerts (median/p90 s): ${L.steps.map((s) => `${s.id} ${s.medianS}/${s.p90S} n${s.n}`).join(', ')}, worked ${L.verdicts.worked}/${L.verdicts.checked}, charted ${L.run ? `${L.run.noticeS}+${L.run.decideS}+${L.run.effectS}=${L.run.totalS} s` : 'none'}`
}
const sweepLine = (d) => {
  const s = d.links.outageSweep
  return s ? `; outage sweep from ${s.fromS} s (alert s, walkway blocked s): none ${s.none.walkwayAlertS} ${s.none.walkwayBlockedS}, ${s.levels.map((l) => `${l.forS} s ${l.walkwayAlertS}${l.withheld ? ' withheld' : ''} ${l.walkwayBlockedS}`).join(', ')}` : '; no outage sweep'
}
const spaceLine = (d) => {
  const S = d.space
  const arm = (k) => `${S.zones.map((z) => `${z.id} ${z[k].peak}`).join(' ')} queue ${S.checkoutQueue[k].people} (${S.checkoutQueue[k].metres} m, ${S.checkoutQueue[k].inWalkway} in walkway) in/served/left/inside ${['entered', 'served', 'left', 'inside'].map((f) => S.funnel[k][f]).join('/')}`
  return `; space peaks without ${arm('baseline')}; with ${arm('omniflow')}`
}
const forecastLine = (d) => {
  const F = d.forecast
  return `; forecasts ${d.run.actions.filter((a) => a.forecast).map((a) => `${a.actionName} ${a.forecast.predictedEnd} vs ${a.forecast.noActionEnd} over ${a.forecast.spanS} s`).join(', ') || 'none'}; forecast scored ${F.n} (${F.excluded} past the end): median abs error ${F.medianAbsError}, within ${F.within.tolerance} ${F.within.count}/${F.n}, bias ${F.bias}; ${F.byAlert.map((a) => `${a.alert} ${a.medianPredicted}/${a.medianRealised} err ${a.medianAbsError} ${a.withinCount}/${a.n}`).join(', ')}`
}

if (mode === '--out') {
  writeFileSync(file, text)
  console.log(`wrote ${file}: ${Buffer.byteLength(text)} bytes in ${took}s`)
  console.log(head(data))
  console.log(evidence(data))
} else {
  let old
  try {
    old = readFileSync(file, 'utf8')
  } catch (e) {
    console.error(`check: cannot read ${file}: ${e.message}`)
    process.exit(1)
  }
  if (old.replace(/\r\n/g, '\n') === text) {
    console.log(`check: ${file} matches the engine (${Buffer.byteLength(text)} bytes, ${took}s)`)
    console.log(head(data))
    console.log(evidence(data))
  } else {
    let path = '$'
    try {
      path = same(JSON.parse(old), data) ?? '(formatting only)'
    } catch {
      path = '(file is not JSON)'
    }
    console.error(`check: ${file} differs from the engine at ${path}`)
    process.exit(1)
  }
}
