/**
 * 5G figures measured and published by others, copied from public/dashboard/5g-dataset.json so the link panel
 * needs no fetch. linkMeasured.test.ts reads that file and fails when a figure here no longer matches it.
 */

/** Ookla Speedtest Intelligence, Malaysia, Jan to Jun 2026: U Mobile 5G, national median of consumer tests. */
export const OOKLA_UMOBILE = { latencyMs: 31, uploadMbps: 34.38, downloadMbps: 348.73 } as const

/** IFIP Networking 2024: phone uplink test rows across 7 countries, 5G against 4G LTE. */
export const IFIP_2024 = {
  countries: 7,
  rows5g: 7310,
  rows4g: 8120,
  up5gMbps: 24.2,
  up4gMbps: 14,
  delay5gMs: 52.8,
  /** Share of test rows with at least 10 Mbps up, room for 5 cameras' video at 2 Mbps each. */
  fit5CamsPct5g: 75.7,
  fit5CamsPct4g: 59.5,
} as const

/** ACM SIGCOMM 2022: a phone walking toward a mmWave 5G cell, round trip on 5G against 4G LTE. */
export const SIGCOMM_2022 = { rtt5gMs: 14.5, rtt5gP90Ms: 19, rtt4gMs: 34.2, rtt4gP90Ms: 80.7 } as const

/** The panel shows every decimal figure at one decimal, so 34.38 reads 34.4 and 14 reads 14.0. */
export const oneDecimal = (n: number): string => n.toFixed(1)

const rows = (n: number): string => n.toLocaleString('en-US')

/** Said under the engine's own 5G provenance: the profile was not set from the dataset, it only sits near it. */
export const NEAR_PUBLISHED_5G =
  `close to the published U Mobile 5G median (${OOKLA_UMOBILE.latencyMs} ms, ${oneDecimal(OOKLA_UMOBILE.uploadMbps)} Mbps up)`

export const MEASURED_5G: readonly { label: string; value: string; tip: string }[] = [
  {
    label: 'Ookla median (U Mobile)',
    value: `${OOKLA_UMOBILE.latencyMs} ms · ${oneDecimal(OOKLA_UMOBILE.uploadMbps)} Mbps`,
    tip: `National median of consumer Speedtest tests, Malaysia, Jan to Jun 2026: ${oneDecimal(OOKLA_UMOBILE.downloadMbps)} Mbps down, ${oneDecimal(OOKLA_UMOBILE.uploadMbps)} Mbps up, ${OOKLA_UMOBILE.latencyMs} ms`,
  },
  {
    label: `IFIP 2024 (${IFIP_2024.countries} countries)`,
    value: `${oneDecimal(IFIP_2024.up5gMbps)} vs ${oneDecimal(IFIP_2024.up4gMbps)} Mbps`,
    tip: `Phone uplink median of ${rows(IFIP_2024.rows5g)} 5G and ${rows(IFIP_2024.rows4g)} 4G LTE test rows. At least 10 Mbps up, room for 5 cameras' video: ${oneDecimal(IFIP_2024.fit5CamsPct5g)}% of 5G rows, ${oneDecimal(IFIP_2024.fit5CamsPct4g)}% of 4G. 5G delay median ${oneDecimal(IFIP_2024.delay5gMs)} ms`,
  },
  {
    label: 'SIGCOMM 2022 (mmWave, walking)',
    value: `${oneDecimal(SIGCOMM_2022.rtt5gMs)} vs ${oneDecimal(SIGCOMM_2022.rtt4gMs)} ms`,
    tip: `Phone walking toward a mmWave 5G cell: round trip ${oneDecimal(SIGCOMM_2022.rtt5gMs)} ms median (p90 ${oneDecimal(SIGCOMM_2022.rtt5gP90Ms)} ms) on 5G vs ${oneDecimal(SIGCOMM_2022.rtt4gMs)} ms (p90 ${oneDecimal(SIGCOMM_2022.rtt4gP90Ms)} ms) on 4G LTE`,
  },
]
