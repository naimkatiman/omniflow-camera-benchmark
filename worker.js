// Byte ranges for the demo video.
// Workers static assets answer a Range request with 200 and the whole file. Safari will not play a video
// served that way, so the paths listed in wrangler.jsonc (run_worker_first) come here first and get a 206.
// Every other request is served straight from ./site and never reaches this file.

/** File sizes learned so far, by ETag. The assets binding does not say how long a file is. */
const sizes = new Map()

/** Parses one "bytes=a-b", "bytes=a-" or "bytes=-n" range. Returns null for anything else. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match || (match[1] === '' && match[2] === '')) return null
  if (match[1] === '') {
    const tail = Number(match[2])
    if (tail === 0) return { unsatisfiable: true }
    return { start: Math.max(size - tail, 0), end: size - 1 }
  }
  const start = Number(match[1])
  const end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)
  if (start >= size || end < start) return { unsatisfiable: true }
  return { start, end }
}

/** Passes on bytes start..end of a stream and stops reading once they are through. */
function slice(body, start, end) {
  let seen = 0
  return body.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        const from = Math.max(start - seen, 0)
        const to = Math.min(end + 1 - seen, chunk.byteLength)
        seen += chunk.byteLength
        if (to > from) controller.enqueue(chunk.subarray(from, to))
        if (seen > end) controller.terminate()
      },
    }),
  )
}

export default {
  async fetch(request, env) {
    const headers = new Headers(request.headers)
    headers.delete('Range')
    headers.delete('If-Range')
    const asset = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers }))
    if (asset.status !== 200) return asset

    const out = new Headers(asset.headers)
    out.set('Accept-Ranges', 'bytes')
    // "If-Range" means: a piece only if the file is still the one I have part of, otherwise all of it.
    const ifRange = request.headers.get('If-Range')
    const stale = ifRange !== null && ifRange !== asset.headers.get('ETag')
    const range = request.method === 'GET' && !stale ? request.headers.get('Range') : null
    if (!range) return new Response(asset.body, { status: 200, headers: out })

    // The first ranged request for a file reads it whole to learn its length; later ones stream.
    const etag = asset.headers.get('ETag') ?? new URL(request.url).pathname
    const whole = sizes.has(etag) ? null : await asset.arrayBuffer()
    if (whole) sizes.set(etag, whole.byteLength)
    const size = sizes.get(etag)

    const wanted = parseRange(range, size)
    if (!wanted) return new Response(whole ?? asset.body, { status: 200, headers: out })
    if (wanted.unsatisfiable) {
      if (!whole) await asset.body?.cancel()
      out.set('Content-Range', `bytes */${size}`)
      return new Response(null, { status: 416, headers: out })
    }

    const length = wanted.end - wanted.start + 1
    out.set('Content-Range', `bytes ${wanted.start}-${wanted.end}/${size}`)
    out.set('Content-Length', String(length))
    if (whole) return new Response(whole.slice(wanted.start, wanted.end + 1), { status: 206, headers: out })

    // A fixed-length stream lets the response carry Content-Length while the bytes are still arriving.
    const fixed = new FixedLengthStream(length)
    slice(asset.body, wanted.start, wanted.end)
      .pipeTo(fixed.writable)
      .catch(() => {})
    return new Response(fixed.readable, { status: 206, headers: out })
  },
}
