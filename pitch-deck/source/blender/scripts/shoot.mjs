// Serves the probe folder on a free port, screenshots the test page with headless Chrome, then stops the server.
// usage: node shoot.mjs <probeRoot> <playwrightPackageDir> <outDir> name=query [name=query ...] [--size 1920x1080]
//   e.g. node shoot.mjs E:/.../blender-probe E:/.../omniflow E:/.../blender-probe/out static="mode=static"
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { startServer } from './serve.mjs'

const argv = process.argv.slice(2)
let size = [1920, 1080]
const at = argv.indexOf('--size')
if (at >= 0) {
  size = argv[at + 1].split('x').map(Number)
  argv.splice(at, 2)
}
const [probeRoot, packageDir, outDir, ...shots] = argv
if (!probeRoot || !packageDir || !outDir || shots.length === 0) {
  console.error('usage: node shoot.mjs <probeRoot> <playwrightPackageDir> <outDir> name=query [...] [--size WxH]')
  process.exit(2)
}

// Read-only use of the product's installed playwright: resolved from its package.json, nothing is installed.
const require = createRequire(join(resolve(packageDir), 'package.json'))
const { chromium } = require('playwright')

mkdirSync(outDir, { recursive: true })
const served = await startServer(probeRoot, 0)
console.log(`server ${served.url}`)
let browser
const results = []
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
  })
  for (const shot of shots) {
    const eq = shot.indexOf('=')
    const name = shot.slice(0, eq)
    const query = shot.slice(eq + 1)
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`))
    const t0 = Date.now()
    await page.goto(`${served.url}/blender/web/index.html?${query}`, { waitUntil: 'load' })
    try {
      await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 })
    } catch (error) {
      console.error(`${name}: page never became ready; errors: ${JSON.stringify(errors)}`)
      throw error
    }
    await page.waitForTimeout(600)
    const info = await page.evaluate(() => window.__info)
    const gpu = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
    })
    const file = join(outDir, `${name}.png`)
    await page.screenshot({ path: file })
    await page.close()
    const result = { name, query, file, wallMs: Date.now() - t0, gpu, errors, info }
    results.push(result)
    console.log(JSON.stringify(result))
  }
} finally {
  if (browser) await browser.close()
  await served.close()
  console.log('browser closed, server stopped')
}
writeFileSync(join(outDir, `shoot-${shots[0].slice(0, shots[0].indexOf('='))}.json`), JSON.stringify(results, null, 2))
