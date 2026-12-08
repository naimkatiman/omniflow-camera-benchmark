// Proves a headless browser can render the WebGL scene and reports the GPU it used.
// usage: node scripts/probe-webgl.mjs <url> <out.png>
import { chromium } from 'playwright'

const [url = 'http://localhost:5273/', out = 'cook/stills/probe.png'] = process.argv.slice(2)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'],
})
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 })
await page.waitForTimeout(800)
const gpu = await page.evaluate(() => {
  const c = document.createElement('canvas')
  const gl = c.getContext('webgl2')
  if (!gl) return 'no webgl2'
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
})
await page.screenshot({ path: out })
await browser.close()
console.log('GPU:', gpu)
console.log('errors:', errors.length ? errors.join(' | ') : 'none')
console.log('wrote', out)
