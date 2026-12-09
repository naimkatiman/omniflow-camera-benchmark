/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LINK_PROFILES } from '../../sim/layout'
import { IFIP_2024, MEASURED_5G, NEAR_PUBLISHED_5G, OOKLA_UMOBILE, SIGCOMM_2022 } from './measured5g'

// The panel's copy of the published figures must stay the file the dashboard reads, figure for figure.
const data = JSON.parse(readFileSync(new URL('../../../public/dashboard/5g-dataset.json', import.meta.url), 'utf8'))
const ookla = data.malaysiaOoklaH12026
const ifip = data.ifip2024UplinkStudy
const sigcomm = data.sigcomm2022Walking

describe('published 5G figures in the link panel', () => {
  it('are the figures of 5g-dataset.json, unrounded', () => {
    expect(OOKLA_UMOBILE).toEqual({ latencyMs: ookla.latencyMs, uploadMbps: ookla.uploadMbps, downloadMbps: ookla.downloadMbps })
    expect(ifip.scope).toContain(`across ${IFIP_2024.countries} countries`)
    expect(IFIP_2024).toEqual({
      countries: IFIP_2024.countries,
      rows5g: ifip.fiveG.uplinkMbps.n,
      rows4g: ifip.lte4G.uplinkMbps.n,
      up5gMbps: ifip.fiveG.uplinkMbps.median,
      up4gMbps: ifip.lte4G.uplinkMbps.median,
      delay5gMs: ifip.fiveG.latencyMs.median,
      fit5CamsPct5g: ifip.fiveG.meets5Cam10MbpsPct,
      fit5CamsPct4g: ifip.lte4G.meets5Cam10MbpsPct,
    })
    expect(SIGCOMM_2022).toEqual({
      rtt5gMs: sigcomm.fiveG.rttMs.median,
      rtt5gP90Ms: sigcomm.fiveG.rttMs.p90,
      rtt4gMs: sigcomm.lte4G.rttMs.median,
      rtt4gP90Ms: sigcomm.lte4G.rttMs.p90,
    })
  })

  // The panel rounds every decimal figure to one decimal: 34.38 shows as 34.4, 14 as 14.0, 19 as 19.0.
  it('show each figure at one decimal', () => {
    const [o, i, s] = MEASURED_5G
    expect(o.value).toBe(`${ookla.latencyMs} ms · ${ookla.uploadMbps.toFixed(1)} Mbps`)
    expect(i.value).toBe(`${ifip.fiveG.uplinkMbps.median.toFixed(1)} vs ${ifip.lte4G.uplinkMbps.median.toFixed(1)} Mbps`)
    expect(i.tip).toContain('7,310 5G and 8,120 4G LTE test rows')
    expect(i.tip).toContain(`${ifip.fiveG.meets5Cam10MbpsPct.toFixed(1)}% of 5G rows, ${ifip.lte4G.meets5Cam10MbpsPct.toFixed(1)}% of 4G`)
    expect(s.value).toBe(`${sigcomm.fiveG.rttMs.median.toFixed(1)} vs ${sigcomm.lte4G.rttMs.median.toFixed(1)} ms`)
    expect(s.tip).toContain(`(p90 ${sigcomm.fiveG.rttMs.p90.toFixed(1)} ms)`)
    expect(NEAR_PUBLISHED_5G).toContain(`(${ookla.latencyMs} ms, ${ookla.uploadMbps.toFixed(1)} Mbps up)`)
  })

  // The source line calls the engine's 5G profile close to the published median; this keeps that claim true.
  it('sit close to the engine 5G profile the source line compares them with', () => {
    expect(Math.abs(LINK_PROFILES['5g'].rttMs - ookla.latencyMs)).toBeLessThanOrEqual(2)
    expect(Math.abs(LINK_PROFILES['5g'].upMbps - ookla.uploadMbps)).toBeLessThan(1)
  })
})
