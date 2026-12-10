// Prove a host serves the demo video in byte ranges, byte for byte the same as the built file.
// node scripts/gates/range-check.mjs <deck url>
import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from './lib.mjs'

const url = process.argv[2]
if (!url) throw new Error('usage: range-check.mjs <deck url>')
const mp4 = `${url.endsWith('/') ? url : `${url}/`}demo/omniflow-demo.mp4`
const local = fs.readFileSync(path.join(ROOT, 'dist', 'demo', 'omniflow-demo.mp4'))
const size = local.length
const lines = []
let failed = false
const check = (ok, text) => {
  if (!ok) failed = true
  lines.push(`${ok ? 'ok  ' : 'FAIL'} ${text}`)
}

async function ranged(header, start, end) {
  const res = await fetch(mp4, { headers: { Range: header } })
  const body = Buffer.from(await res.arrayBuffer())
  const want = local.subarray(start, end + 1)
  const same = body.equals(want)
  check(
    res.status === 206 && res.headers.get('content-range') === `bytes ${start}-${end}/${size}` && Number(res.headers.get('content-length')) === want.length && same,
    `${header}: ${res.status}, ${res.headers.get('content-range')}, ${body.length} bytes, ${same ? 'identical to the built file' : 'DIFFERENT from the built file'}`,
  )
}

await ranged('bytes=0-1', 0, 1)
await ranged('bytes=1000-1999', 1000, 1999)
await ranged(`bytes=${size - 500000}-`, size - 500000, size - 1)
await ranged('bytes=-4096', size - 4096, size - 1)
await ranged('bytes=0-', 0, size - 1)
await ranged(`bytes=8000000-${size + 999}`, 8000000, size - 1)

const whole = await fetch(mp4)
const wholeBody = Buffer.from(await whole.arrayBuffer())
check(whole.status === 200 && whole.headers.get('accept-ranges') === 'bytes' && /video\/mp4/.test(whole.headers.get('content-type') ?? '') && wholeBody.equals(local), `no Range: ${whole.status}, accept-ranges ${whole.headers.get('accept-ranges')}, ${whole.headers.get('content-type')}, ${wholeBody.length} bytes`)

const past = await fetch(mp4, { headers: { Range: `bytes=${size}-` } })
await past.arrayBuffer()
check(past.status === 416 && past.headers.get('content-range') === `bytes */${size}`, `past the end: ${past.status}, ${past.headers.get('content-range')}`)

const head = await fetch(mp4, { method: 'HEAD' })
// Players do not need a length from HEAD (they read it from Content-Range), only to be told ranges work.
check(head.status === 200 && head.headers.get('accept-ranges') === 'bytes', `HEAD: ${head.status}, accept-ranges ${head.headers.get('accept-ranges')}`)

console.log(lines.join('\n'))
console.log(failed ? 'range check FAILED' : `range check passed: ${mp4}`)
process.exitCode = failed ? 1 : 0
