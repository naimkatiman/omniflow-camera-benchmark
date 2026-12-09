// Summarises two peer-reviewed, open-access 5G measurement datasets beside the Ookla H1 2026 medians for U Mobile 5G
// in Malaysia, and writes the summary the dashboard and the twin's link panel show (public/dashboard/5g-dataset.json).
//
//   node scripts/analyze-5g-dataset.mjs <Total.csv> <folder with the four .list files> [out.json]
//
// Every figure is somebody else's measurement: none was taken on this prototype, and the pages that show them say so.
// 1. Ookla Speedtest Intelligence, H1 2026 (Jan to Jun), U Mobile 5G, medians of consumer tests nationwide. Typed here
//    from the report as carried by Malaysian Wireless (the url below); there is no file to recompute them from.
// 2. IFIP Networking 2024: Khan et al., "How Mature is 5G Deployment? A Cross-Sectional, Year-Long Study of 5G Uplink
//    Performance" (github.com/NUWiNS/ifip2024_year_long_5G_uplink_study, Total/Total.csv). Computed here.
// 3. ACM SIGCOMM 5G-MeMU 2022: Ghoshal et al., "An In-Depth Study of Uplink Performance of 5G mmWave Networks"
//    (github.com/NUWiNS/sigcomm-5gmemu-5g-mmWave-uplink-data: the walking, toward-the-cell ping and throughput
//    traces, 5G and LTE, saved as sig_ping_5g.list, sig_ping_lte.list, sig_tput_5g.list, sig_tput_lte.list).
//    Computed here. mmWave, so not what a mid-band network gives.
// The inputs are downloads and are not checked in: a clean checkout cannot rebuild the file, only show it.
import { readFileSync, writeFileSync } from 'node:fs'

const ifipPath = process.argv[2]
const sigDir = process.argv[3]
const outPath = process.argv[4] ?? null
if (!ifipPath || !sigDir) {
  console.error('usage: node scripts/analyze-5g-dataset.mjs <Total.csv> <folder with sig_*.list> [out.json]')
  process.exit(2)
}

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

// 1. Parse IFIP '24 Total.csv: lines carry Python-dict-formatted per-(tech, cellId, pci) records.
const csvText = readFileSync(ifipPath, 'utf8')
const recRe = /\('((?:5G|LTE))',\s*'[^']*',\s*'[^']*'\):\s*\{'MeanLatency':\s*([^,}]+),\s*'MeanThroughput':\s*([^}]+)\}/g
const ifip = { '5G': { lat: [], up: [] }, LTE: { lat: [], up: [] } }
let m
while ((m = recRe.exec(csvText)) !== null) {
  const tech = m[1]
  const lat = Number(m[2])
  const up = Number(m[3])
  if (Number.isFinite(lat) && lat > 0 && lat < 5000) ifip[tech].lat.push(lat)
  if (Number.isFinite(up) && up > 0 && up < 5000) ifip[tech].up.push(up)
}

const shareGe = (arr, threshold) => round1((arr.filter((v) => v >= threshold).length / arr.length) * 100)
const shareLe = (arr, threshold) => round1((arr.filter((v) => v <= threshold).length / arr.length) * 100)

// 2. Parse SIGCOMM 5G-MeMU '22 walking ping & throughput lists.
const parseList = (file) => {
  const text = readFileSync(file, 'utf8')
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

const sigPing5g = parseList(`${sigDir}/sig_ping_5g.list`)
const sigPingLte = parseList(`${sigDir}/sig_ping_lte.list`)
const sigTput5g = parseList(`${sigDir}/sig_tput_5g.list`)
const sigTputLte = parseList(`${sigDir}/sig_tput_lte.list`)

// Sample 16 evenly spaced walking 5G RTT measurements to pair with the 16-sample camera replay (1 sample/s).
const sample16 = (arr) => {
  const out = []
  const step = Math.floor(arr.length / 16)
  for (let i = 0; i < 16; i++) out.push(round1(arr[i * step]))
  return out
}

// The store twin's cameras and the video each would send (src/sim: 5 cameras, SENSE.videoMbpsPerCamera 2): the
// uplink a record needs to carry them all, and to carry one.
const CAMERAS = 5
const CAMERA_MBPS = 2
// The Ookla medians, as reported (see the header).
const OOKLA_UP_MBPS = 34.38

const summary = {
  about: 'Published 5G and 4G LTE measurements by others, none taken on this prototype: the Ookla H1 2026 medians for U Mobile 5G in Malaysia, the IFIP Networking 2024 year-long study of commercial 5G uplink (NUWiNS), and the ACM SIGCOMM 5G-MeMU 2022 mmWave walking traces (NUWiNS).',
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
    // Arithmetic on the reported upload median, not a measurement: the cameras whose video it has room for.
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
      sample16RttMs: sample16(sigPing5g),
    },
    lte4G: {
      rttMs: stats(sigPingLte),
      uplinkMbps: stats(sigTputLte),
      sample16RttMs: sample16(sigPingLte),
    },
  },
}

console.log(JSON.stringify(summary, null, 2))
if (outPath) writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
