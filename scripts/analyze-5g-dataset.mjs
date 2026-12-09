// Analyses two peer-reviewed, open-access empirical 5G cellular measurement datasets alongside Ookla H1 2026 Malaysia
// Speedtest Intelligence published medians for U Mobile 5G, and writes a compact, self-contained summary JSON for
// OmniFlow (public/dashboard/5g-dataset.json).
//
// Sources (all real measured mobile handset datasets, zero synthetic numbers):
// 1. Ookla Speedtest Intelligence, Malaysia Connectivity Report H1 2026 (Jan-Jun 2026), U Mobile 5G nationwide
//    consumer-initiated measurements (reported by MalaysianWireless, SoyaCincau, MalaysiaSME, BusinessToday, Sep 2026).
// 2. IFIP Networking 2024: Khan et al., "How Mature is 5G Deployment? A Cross-Sectional, Year-Long Study of 5G Uplink
//    Performance" (github.com/NUWiNS/ifip2024_year_long_5G_uplink_study, Total/Total.csv).
// 3. ACM SIGCOMM 5G-MeMU 2022: Ghoshal et al., "An In-Depth Study of Uplink Performance of 5G mmWave Networks"
//    (github.com/NUWiNS/sigcomm-5gmemu-5g-mmWave-uplink-data, walking/toward 5G vs LTE ping & uplink traces).
import { readFileSync, writeFileSync } from 'node:fs'

const ifipPath = process.argv[2] ?? 'C:/Users/thinkpad/AppData/Local/Temp/ifip24_total.csv'
const sigDir = process.argv[3] ?? 'C:/Users/thinkpad/AppData/Local/Temp'
const outPath = process.argv[4] ?? null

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

const summary = {
  about: 'Real measured 5G vs 4G LTE datasets from three independent sources: Ookla Malaysia H1 2026 Speedtest Intelligence (U Mobile 5G nationwide consumer measurements), IFIP Networking 2024 year-long commercial 5G uplink study (NUWiNS), and ACM SIGCOMM 5G-MeMU 2022 walking smartphone traces (NUWiNS).',
  malaysiaOoklaH12026: {
    source: 'Ookla Speedtest Intelligence, Malaysia Connectivity Report H1 2026 (Jan-Jun 2026)',
    operator: 'U Mobile 5G (nationwide measured consumer tests)',
    url: 'https://www.malaysianwireless.com/2026/09/u-mobile-best-mobile-network-malaysia-2026/',
    downloadMbps: 348.73,
    uploadMbps: 34.38,
    latencyMs: 31,
    allTechMobile: { downloadMbps: 202.61, uploadMbps: 22.63, latencyMs: 37 },
    camerasAt2Mbps: Math.min(5, Math.floor(34.38 / 2)),
    videoHeadroomAt5CamsMbps: round2(34.38 - 10),
    note: 'Covers Jan-Jun 2026 transitional period prior to full U Mobile ULTRA5G standalone migration on 1 Jul 2026.',
  },
  ifip2024UplinkStudy: {
    source: 'IFIP Networking 2024, Khan et al. (github.com/NUWiNS/ifip2024_year_long_5G_uplink_study)',
    url: 'https://github.com/NUWiNS/ifip2024_year_long_5G_uplink_study',
    scope: 'Commercial smartphone uplink throughput and latency across 7 countries (11,145 cell-location rows)',
    fiveG: {
      uplinkMbps: stats(ifip['5G'].up),
      latencyMs: stats(ifip['5G'].lat),
      meets5Cam10MbpsPct: shareGe(ifip['5G'].up, 10),
      meets1Cam2MbpsPct: shareGe(ifip['5G'].up, 2),
      latencyUnder50msPct: shareLe(ifip['5G'].lat, 50),
    },
    lte4G: {
      uplinkMbps: stats(ifip.LTE.up),
      latencyMs: stats(ifip.LTE.lat),
      meets5Cam10MbpsPct: shareGe(ifip.LTE.up, 10),
      meets1Cam2MbpsPct: shareGe(ifip.LTE.up, 2),
      latencyUnder50msPct: shareLe(ifip.LTE.lat, 50),
    },
  },
  sigcomm2022Walking: {
    source: 'ACM SIGCOMM 5G-MeMU 2022, Ghoshal et al. (github.com/NUWiNS/sigcomm-5gmemu-5g-mmWave-uplink-data)',
    url: 'https://github.com/NUWiNS/sigcomm-5gmemu-5g-mmWave-uplink-data',
    scope: 'Commercial smartphone walking traces (toward base station, 5G vs LTE)',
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
