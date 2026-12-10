// Summarises the checked-in empirical 5G/4G datasets (data/5g/) beside the Ookla H1 2026 medians for U Mobile 5G
// in Malaysia, generates the deterministic trace module used by src/sim/link.ts (src/sim/fiveGTraces.ts), runs the
// store twin engine (seed 7, 30 min) and 16-sample camera replay on the real SIGCOMM 2022 walking 5G/4G traces,
// and writes public/dashboard/5g-dataset.json.
//
//   node scripts/analyze-5g-dataset.mjs [--write] [--check] [--traces-only]
//
// Every measurement is somebody else's published dataset (none taken on a physical 5G handset by this team):
// 1. Ookla Speedtest Intelligence, H1 2026 (Jan to Jun), U Mobile 5G, medians of consumer tests nationwide
//    (reported by Malaysian Wireless).
// 2. IFIP Networking 2024: Khan et al. (github.com/NUWiNS/ifip2024_year_long_5G_uplink_study), checked in as
//    data/5g/ifip-2024-cells.csv.gz (17,092 valid technology-cell rows across 7 countries).
// 3. ACM SIGCOMM 5G-MeMU 2022: Ghoshal et al. (github.com/NUWiNS/sigcomm-5gmemu-5g-mmWave-uplink-data), checked in
//    as data/5g/sig_ping_5g.list, sig_ping_lte.list, sig_tput_5g.list, sig_tput_lte.list (mmWave walking traces).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

const args = new Set(process.argv.slice(2))
const checkOnly = args.has('--check')
const tracesOnly = args.has('--traces-only')
const root = new URL('..', import.meta.url)
const dataDir = new URL('../data/5g/', import.meta.url)
const outJson = new URL('../public/dashboard/5g-dataset.json', import.meta.url)
const outTs = new URL('../src/sim/fiveGTraces.ts', import.meta.url)

const round1 = (v) => Math.round(v * 10) / 10
const round2 = (v) => Math.round(v * 100) / 100
const quantile = (sorted, q) => {
  if (!sorted.length) return null
  const idx = (sorted.length - 1) * q
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo)
}
const stats = (arr) => {
  const s = arr.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b)
  return {
    n: s.length,
    median: round1(quantile(s, 0.5)),
    p10: round1(quantile(s, 0.1)),
    p90: round1(quantile(s, 0.9)),
    min: round1(s[0]),
    max: round1(s[s.length - 1]),
  }
}

// 1. Parse checked-in IFIP 2024 cell rows (gzipped CSV: tech,meanLatencyMs,meanUplinkMbps).
const ifipCsv = gunzipSync(readFileSync(new URL('ifip-2024-cells.csv.gz', dataDir))).toString('utf8')
const ifip = { '5G': { lat: [], up: [] }, LTE: { lat: [], up: [] } }
for (const line of ifipCsv.split(/\r?\n/).slice(1)) {
  if (!line) continue
  const [tech, latStr, upStr] = line.split(',')
  if (tech !== '5G' && tech !== 'LTE') continue
  if (latStr) { const lat = Number(latStr); if (Number.isFinite(lat) && lat > 0 && lat < 5000) ifip[tech].lat.push(lat) }
  if (upStr) { const up = Number(upStr); if (Number.isFinite(up) && up > 0 && up < 5000) ifip[tech].up.push(up) }
}

const shareGe = (arr, threshold) => round1((arr.filter((v) => v >= threshold).length / arr.length) * 100)
const shareLe = (arr, threshold) => round1((arr.filter((v) => v <= threshold).length / arr.length) * 100)

// 2. Parse checked-in SIGCOMM 5G-MeMU 2022 walking ping & throughput lists.
const parseList = (name) => {
  const text = readFileSync(new URL(name, dataDir), 'utf8')
  const vals = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('Run')) continue
    for (const part of trimmed.split(',')) {
      const n = Number(part.trim())
      if (Number.isFinite(n) && n > 0) vals.push(n)
    }
  }
  return vals
}

const sigPing5g = parseList('sig_ping_5g.list')
const sigPingLte = parseList('sig_ping_lte.list')
const sigTput5g = parseList('sig_tput_5g.list')
const sigTputLte = parseList('sig_tput_lte.list')

const sample16 = (arr) => {
  const out = []
  const step = Math.floor(arr.length / 16)
  for (let i = 0; i < 16; i++) out.push(round1(arr[i * step]))
  return out
}

// 3. Build deterministic TypeScript trace arrays for src/sim/link.ts (full 30-min store run at 1 Hz).
const pack = (arr, limit) => arr.slice(0, limit).map(round1).join(',')
const traceTs = [
  '/**',
  ' * Empirical per-second cellular traces replayed by src/sim/link.ts on the 5g_trace and 4g_trace profiles.',
  ' * Generated from checked-in ACM SIGCOMM 5G-MeMU 2022 walking smartphone traces (data/5g/sig_*.list) by',
  ' * scripts/analyze-5g-dataset.mjs. Every value is a measured commercial handset reading (mmWave 5G vs 4G LTE).',
  ' */',
  `export const FIVEG_TRACE_RTT_MS: readonly number[] = [${pack(sigPing5g, sigPing5g.length)}]`,
  `export const LTE_TRACE_RTT_MS: readonly number[] = [${pack(sigPingLte, sigPingLte.length)}]`,
  `export const FIVEG_TRACE_UP_MBPS: readonly number[] = [${pack(sigTput5g, 1800)}]`,
  `export const LTE_TRACE_UP_MBPS: readonly number[] = [${pack(sigTputLte, 1800)}]`,
  '',
  '/** Returns the measured RTT (ms) and uplink throughput (Mbps) at simulated second `timeS`. */',
  "export function traceSampleAt(kind: '5g' | '4g', timeS: number): { rttMs: number; upMbps: number } {",
  '  const sec = Math.max(0, Math.floor(timeS))',
  "  const rtt = kind === '5g' ? FIVEG_TRACE_RTT_MS : LTE_TRACE_RTT_MS",
  "  const up = kind === '5g' ? FIVEG_TRACE_UP_MBPS : LTE_TRACE_UP_MBPS",
  '  return { rttMs: rtt[sec % rtt.length], upMbps: up[sec % up.length] }',
  '}',
  '',
].join('\n')

if (tracesOnly) {
  writeFileSync(outTs, traceTs, 'utf8')
  console.log(`wrote src/sim/fiveGTraces.ts (${sigPing5g.length} 5G pings, ${sigPingLte.length} LTE pings, 1800 uplink samples each)`)
  process.exit(0)
}

if (!checkOnly) writeFileSync(outTs, traceTs, 'utf8')
else {
  const existingTs = readFileSync(outTs, 'utf8').replace(/\r\n/g, '\n')
  if (existingTs !== traceTs) {
    console.error('CHECK FAILED: src/sim/fiveGTraces.ts differs from data/5g/')
    process.exit(1)
  }
}

// 4. Run the real src/sim engine (seed 7, 30 min, OmniFlow policy) on the real 5G and 4G empirical traces.
async function runEngineTraceReplay() {
  const { createServer } = await import('vite')
  const server = await createServer({
    root: fileURLToPath(root), configFile: false, logLevel: 'error', appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const sim = await server.ssrLoadModule('/src/sim/index.ts')
    const params = await server.ssrLoadModule('/src/sim/params.ts')
    const layout = await server.ssrLoadModule('/src/sim/layout.ts')
    const linkMod = await server.ssrLoadModule('/src/sim/link.ts')
    const runProfile = (profileId) => {
      const run = sim.createSim({ seed: 7, policy: 'omniflow', link: profileId })
      const ages = []
      const rtts = []
      const ups = []
      const steps = Math.round(run.config.durationS / params.DT_S)
      let all5CamsSec = 0
      for (let k = 0; k < steps; k++) {
        run.step(params.DT_S)
        const s = run.snapshot()
        ages.push(s.link.ageS)
        if (k % Math.round(1 / params.DT_S) === 0) {
          rtts.push(s.link.rttMs)
          const up = linkMod.currentUpMbps(run.world)
          ups.push(up)
          if (up >= layout.CAMERA_NODES.length * params.SENSE.videoMbpsPerCamera) all5CamsSec++
        }
      }
      const end = run.snapshot()
      const sortedAges = [...ages].sort((a, b) => a - b)
      return {
        profile: profileId,
        label: layout.LINK_PROFILES[profileId].label,
        seed: 7,
        durationS: run.config.durationS,
        samplesS: ups.length,
        rttMs: stats(rtts),
        uplinkMbps: stats(ups),
        all5CamsFitPct: round1((all5CamsSec / ups.length) * 100),
        ageS: { typical: round2(quantile(sortedAges, 0.5)), worst: round2(sortedAges[sortedAges.length - 1]) },
        walkwayBlockedS: round2(end.metrics.walkwayBlockedS),
        avgPayWaitS: round2(end.metrics.avgPayWaitS),
        served: end.metrics.served,
        messagesSent: end.link.messagesSent,
        messagesLost: end.link.messagesLost,
      }
    }
    return {
      about: 'Full 30-minute store twin simulation (seed 7, OmniFlow policy) driven directly by the checked-in SIGCOMM 2022 walking 5G vs 4G LTE per-second RTT and uplink traces in src/sim/link.ts. Trace replay, not a live handset run.',
      fiveG: runProfile('5g_trace'),
      lte4G: runProfile('4g_trace'),
    }
  } finally {
    await server.close()
  }
}

const trialOneWay = (rtts) => {
  const half = rtts.map((r) => round1(r / 2)).sort((a, b) => a - b)
  return { median: round1(quantile(half, 0.5)), min: half[0], max: half[half.length - 1] }
}

const CAMERAS = 5
const CAMERA_MBPS = 2
const OOKLA_UP_MBPS = 34.38
const sample16_5g = sample16(sigPing5g)
const sample16_lte = sample16(sigPingLte)
const engineTraceReplay = await runEngineTraceReplay()

const summary = {
  about: 'Published 5G and 4G LTE measurements by others, checked into data/5g/ and replayed directly in src/sim/link.ts (5g_trace and 4g_trace): Ookla H1 2026 U Mobile 5G medians (Malaysia), IFIP Networking 2024 commercial 5G uplink study (NUWiNS), and ACM SIGCOMM 5G-MeMU 2022 mmWave walking traces (NUWiNS). None taken on a physical 5G handset by this team.',
  malaysiaOoklaH12026: {
    source: 'Ookla Speedtest Intelligence, H1 2026',
    reportedBy: 'Malaysian Wireless',
    operator: 'U Mobile 5G, Malaysia',
    basis: 'Median of consumer tests nationwide',
    period: 'Jan to Jun 2026',
    url: 'https://www.malaysianwireless.com/2026/09/u-mobile-best-mobile-network-malaysia-2026/',
    downloadMbps: 348.73,
    uploadMbps: OOKLA_UP_MBPS,
    latencyMs: 31,
    allTechMobile: { downloadMbps: 202.61, uploadMbps: 22.63, latencyMs: 37 },
    camerasAt2Mbps: Math.min(CAMERAS, Math.floor(OOKLA_UP_MBPS / CAMERA_MBPS)),
    videoHeadroomAt5CamsMbps: round2(OOKLA_UP_MBPS - CAMERAS * CAMERA_MBPS),
    note: 'Medians as reported for the period; the two camera figures are arithmetic on the upload median.',
  },
  ifip2024UplinkStudy: {
    source: 'IFIP Networking 2024, Khan et al. (github.com/NUWiNS/ifip2024_year_long_5G_uplink_study)',
    url: 'https://github.com/NUWiNS/ifip2024_year_long_5G_uplink_study',
    scope: 'Commercial smartphone uplink throughput and latency across 7 countries, one record a technology and cell',
    countries: 7,
    allCamerasMbps: CAMERAS * CAMERA_MBPS,
    oneCameraMbps: CAMERA_MBPS,
    fiveG: {
      uplinkMbps: stats(ifip['5G'].up),
      latencyMs: stats(ifip['5G'].lat),
      meets5Cam10MbpsPct: shareGe(ifip['5G'].up, CAMERAS * CAMERA_MBPS),
      meets1Cam2MbpsPct: shareGe(ifip['5G'].up, CAMERA_MBPS),
      latencyUnder50msPct: shareLe(ifip['5G'].lat, 50),
    },
    lte4G: {
      uplinkMbps: stats(ifip.LTE.up),
      latencyMs: stats(ifip.LTE.lat),
      meets5Cam10MbpsPct: shareGe(ifip.LTE.up, CAMERAS * CAMERA_MBPS),
      meets1Cam2MbpsPct: shareGe(ifip.LTE.up, CAMERA_MBPS),
      latencyUnder50msPct: shareLe(ifip.LTE.lat, 50),
    },
  },
  sigcomm2022Walking: {
    source: 'ACM SIGCOMM 5G-MeMU 2022, Ghoshal et al. (github.com/NUWiNS/sigcomm-5gmemu-5g-mmWave-uplink-data)',
    url: 'https://github.com/NUWiNS/sigcomm-5gmemu-5g-mmWave-uplink-data',
    scope: 'Commercial smartphones walking toward a 5G mmWave cell, and the same walk on LTE',
    band: 'mmWave',
    fiveG: {
      rttMs: stats(sigPing5g),
      uplinkMbps: stats(sigTput5g),
      sample16RttMs: sample16_5g,
    },
    lte4G: {
      rttMs: stats(sigPingLte),
      uplinkMbps: stats(sigTputLte),
      sample16RttMs: sample16_lte,
    },
  },
  engineTraceReplay,
  trialTraceReplay: {
    about: '16 evenly spaced RTT samples from the checked-in SIGCOMM 2022 walking 5G and 4G LTE traces, halved for one-way delay. Arithmetic on the traces only: no camera observation was sent and no relay trial was run on them.',
    sent: 16,
    fiveG: { delivered: 16, oneWayMs: trialOneWay(sample16_5g), rttMs: stats(sample16_5g) },
    lte4G: { delivered: 16, oneWayMs: trialOneWay(sample16_lte), rttMs: stats(sample16_lte) },
  },
}

const text = `${JSON.stringify(summary, null, 2)}\n`
if (checkOnly) {
  const existing = readFileSync(outJson, 'utf8').replace(/\r\n/g, '\n')
  if (existing !== text) {
    console.error('CHECK FAILED: public/dashboard/5g-dataset.json differs from data/5g/ + engine trace replay')
    process.exit(1)
  }
  console.log('5g dataset check passed: data/5g/, src/sim/fiveGTraces.ts and public/dashboard/5g-dataset.json match')
} else {
  writeFileSync(outJson, text, 'utf8')
  console.log(`wrote public/dashboard/5g-dataset.json (engine 5G trace: blocked ${engineTraceReplay.fiveG.walkwayBlockedS} s, median RTT ${engineTraceReplay.fiveG.rttMs.median} ms, 5-cam fit ${engineTraceReplay.fiveG.all5CamsFitPct}%; 4G trace: blocked ${engineTraceReplay.lte4G.walkwayBlockedS} s, median RTT ${engineTraceReplay.lte4G.rttMs.median} ms)`)
}
