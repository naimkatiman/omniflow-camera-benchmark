// Throwaway static file server. No dependencies.
// CLI:    node serve.mjs <rootDir> [port]     (port 0 or omitted = any free port; prints the URL)
// Module: import { startServer } from './serve.mjs'
import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.svg': 'image/svg+xml',
}

export function startServer(rootDir, port = 0) {
  const root = resolve(rootDir)
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    let rel = decodeURIComponent(url.pathname)
    if (rel.endsWith('/')) rel += 'index.html'
    const file = normalize(join(root, rel))
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end('forbidden')
      return
    }
    let stat
    try {
      stat = statSync(file)
    } catch {
      res.writeHead(404).end('not found')
      return
    }
    if (!stat.isFile()) {
      res.writeHead(404).end('not found')
      return
    }
    res.writeHead(200, {
      'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': stat.size,
      'cache-control': 'no-store',
    })
    createReadStream(file).pipe(res)
  })
  return new Promise((ok, fail) => {
    server.once('error', fail)
    // Loopback only: this is a local test server.
    server.listen(port, '127.0.0.1', () => {
      const address = server.address()
      ok({ server, port: address.port, url: `http://127.0.0.1:${address.port}`, close: () => new Promise((done) => server.close(done)) })
    })
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [rootDir = '.', port = '0'] = process.argv.slice(2)
  const started = await startServer(rootDir, Number(port))
  console.log(`serving ${resolve(rootDir)} at ${started.url}`)
}
