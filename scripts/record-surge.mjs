// Records the store twin's own runs for the Dashboard page (public/dashboard/surge.json).
//
//   node scripts/record-surge.mjs --out <file>     record and write
//   node scripts/record-surge.mjs --check <file>   record again in memory; exit 1 at the first path that differs
//
// The engine runs unchanged: Vite loads src/sim/index.ts (TypeScript) in its server-side module loader, the same
// way the twin's tests run it. Seed 7 both arms (the twin's default run) and seeds 101 to 130 both arms (the twin's
// 30-run comparison), so every number on the dashboard is a number the twin shows for the same run. The words for
// alerts, actions and places come from the twin's own src/ui/lib/copy.ts. No timestamp: the same engine gives the
// same bytes.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
// The twin's own run and its 30-run comparison (src/state/store.ts: DEFAULT_SEED, MONTE_CARLO_SEEDS).
const SEED = 7
const SEEDS = Array.from({ length: 30 }, (_, i) => 101 + i)
const MEASURES = ['walkwayBlockedS', 'avgPayWaitS', 'avgFitWaitS', 'served']
const LESS_IS_BETTER = { walkwayBlockedS: true, avgPayWaitS: true, avgFitWaitS: true, served: false }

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
 * four measures, so far. The engine's series carry queue lengths, not these running figures.
 */
function recordArm(sim, seed, policy, everyS) {
  const run = sim.createSim({ seed, policy })
  const start = run.snapshot()
  const soFar = new Map()
  for (let t = 0; t <= run.config.durationS; t += everyS) {
    run.runTo(t)
    const m = run.snapshot().metrics
    soFar.set(t, Object.fromEntries(MEASURES.map((k) => [k, m[k]])))
  }
  return { config: run.config, start, end: run.snapshot(), soFar }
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

async function record() {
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

    // Seed 7: the twin's comparison, and the same two runs again sampled along the way. Both must agree to the bit.
    const twin = sim.runComparison(SEED)
    const base = recordArm(sim, SEED, 'baseline', params.SERIES.everyS)
    const omni = recordArm(sim, SEED, 'omniflow', params.SERIES.everyS)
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
    const actions = omni.end.incidents.map((i) => {
      // The engine's own check of the action (2 minutes before against 2 after), once it has run; null when the
      // alert cleared first.
      const outcome = i.outcome ? { ...tidyAll(i.outcome), word: copy.followWord(i) } : null
      return {
        id: i.id, raisedS: tidy(i.raisedAtS), decidedS: tidy(i.decidedAtS), actionedS: tidy(i.actionedAtS), clearedS: tidy(i.clearedAtS),
        stage: i.stage, area: i.area, place: place[i.stage], rule: i.rule, alert: copy.incidentTitle(i), status: i.status,
        action: i.chosen, actionName: i.chosen ? copy.ACTIONS[i.chosen].name : null, outcome,
      }
    })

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
      },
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

if (mode === '--out') {
  writeFileSync(file, text)
  console.log(`wrote ${file}: ${Buffer.byteLength(text)} bytes in ${took}s`)
  console.log(head(data))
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
