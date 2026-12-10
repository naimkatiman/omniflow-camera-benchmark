// Small audio helpers for the demo's soundtrack: decode with ffmpeg, measure, and write WAV.
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'

export function ffmpeg(args, label, options = {}) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 30, ...options })
  if (run.status !== 0) throw new Error(`${label} failed: ${String(run.stderr).slice(-800)}`)
  return run
}

/** Decodes any audio file to interleaved 32-bit float samples. */
export function decode(file, rate, channels) {
  const run = ffmpeg(['-i', file, '-vn', '-ac', String(channels), '-ar', String(rate), '-f', 'f32le', '-'], `decode ${file}`)
  const bytes = run.stdout
  return new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 4))
}

/** Writes a stereo 32-bit float WAV. */
export function writeWav(file, left, right, rate) {
  const n = left.length
  const data = Buffer.alloc(n * 8)
  for (let i = 0; i < n; i++) {
    data.writeFloatLE(left[i], i * 8)
    data.writeFloatLE(right[i], i * 8 + 4)
  }
  const head = Buffer.alloc(44)
  head.write('RIFF', 0)
  head.writeUInt32LE(36 + data.length, 4)
  head.write('WAVEfmt ', 8)
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(3, 20) // IEEE float
  head.writeUInt16LE(2, 22)
  head.writeUInt32LE(rate, 24)
  head.writeUInt32LE(rate * 8, 28)
  head.writeUInt16LE(8, 32)
  head.writeUInt16LE(32, 34)
  head.write('data', 36)
  head.writeUInt32LE(data.length, 40)
  fs.writeFileSync(file, Buffer.concat([head, data]))
}

/** In-place radix-2 FFT. */
function fft(re, im) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k)
        const wi = Math.sin(ang * k)
        const a = i + k
        const b = a + len / 2
        const tr = re[b] * wr - im[b] * wi
        const ti = re[b] * wi + im[b] * wr
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
      }
    }
  }
}

/** Magnitude spectra of overlapping Hann windows: calls each(mags, frameIndex). */
function spectra(mono, size, hop, each) {
  const win = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size))
  const re = new Float64Array(size)
  const im = new Float64Array(size)
  const mags = new Float64Array(size / 2)
  let frame = 0
  for (let at = 0; at + size <= mono.length; at += hop, frame++) {
    for (let i = 0; i < size; i++) {
      re[i] = mono[at + i] * win[i]
      im[i] = 0
    }
    fft(re, im)
    for (let i = 0; i < size / 2; i++) mags[i] = Math.hypot(re[i], im[i])
    each(mags, frame)
  }
  return frame
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]

function correlation(a, b) {
  const ma = a.reduce((s, x) => s + x, 0) / a.length
  const mb = b.reduce((s, x) => s + x, 0) / b.length
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return num / Math.sqrt(da * db)
}

/**
 * The key of a piece of music, from how much energy sits on each of the twelve pitch classes.
 * `home` is the pitch class (0 = C) of the major scale that shares its notes, so a tune in A minor reports C.
 */
export function keyOf(mono, rate) {
  const size = 8192
  const chroma = new Array(12).fill(0)
  spectra(mono, size, size / 2, (mags) => {
    for (let bin = 1; bin < size / 2; bin++) {
      const hz = (bin * rate) / size
      if (hz < 80 || hz > 2000) continue
      const pc = ((Math.round(12 * Math.log2(hz / 440)) + 9) % 12 + 12) % 12
      chroma[pc] += mags[bin]
    }
  })
  const scores = []
  for (let tonic = 0; tonic < 12; tonic++) {
    const rotated = chroma.map((_, i) => chroma[(i + tonic) % 12])
    scores.push({ tonic, mode: 'major', score: correlation(rotated, MAJOR) })
    scores.push({ tonic, mode: 'minor', score: correlation(rotated, MINOR) })
  }
  scores.sort((a, b) => b.score - a.score)
  const best = scores[0]
  const home = best.mode === 'major' ? best.tonic : (best.tonic + 3) % 12
  return { name: `${NOTE_NAMES[best.tonic]} ${best.mode}`, home, homeName: NOTE_NAMES[home], score: best.score, next: `${NOTE_NAMES[scores[1].tonic]} ${scores[1].mode} ${scores[1].score.toFixed(2)}` }
}

/** Tempo in beats a minute and the times of its beats, from how the spectrum jumps at note starts. */
export function beatsOf(mono, rate) {
  const size = 1024
  const hop = 512
  const flux = []
  let last = null
  spectra(mono, size, hop, (mags) => {
    let sum = 0
    if (last) for (let i = 0; i < mags.length; i++) sum += Math.max(0, mags[i] - last[i])
    flux.push(sum)
    last = Float64Array.from(mags)
  })
  const fps = rate / hop
  const mean = flux.reduce((s, x) => s + x, 0) / flux.length
  const env = flux.map((x) => Math.max(0, x - mean))
  let bestLag = 0
  let bestScore = -1
  for (let bpm = 80; bpm <= 160; bpm += 0.25) {
    const lag = (60 / bpm) * fps
    let score = 0
    for (let i = 0; i + 4 * lag < env.length; i++) score += env[i] * (env[Math.round(i + lag)] + 0.5 * env[Math.round(i + 2 * lag)] + 0.25 * env[Math.round(i + 4 * lag)])
    if (score > bestScore) {
      bestScore = score
      bestLag = lag
    }
  }
  let bestPhase = 0
  let phaseScore = -1
  for (let phase = 0; phase < bestLag; phase++) {
    let score = 0
    for (let at = phase; at < env.length; at += bestLag) score += env[Math.round(at)] ?? 0
    if (score > phaseScore) {
      phaseScore = score
      bestPhase = phase
    }
  }
  const beats = []
  // A note start shows up when it sits mid-window, so a frame's time is its middle, not its first sample.
  for (let at = bestPhase; at < env.length; at += bestLag) beats.push(at / fps + size / (2 * rate))
  return { bpm: (60 * fps) / bestLag, beats, env, fps }
}

/** Loudness in dB of each slice of `seconds`. */
export function levels(mono, rate, seconds) {
  const step = Math.round(rate * seconds)
  const out = []
  for (let at = 0; at + step <= mono.length; at += step) {
    let sum = 0
    for (let i = at; i < at + step; i++) sum += mono[i] * mono[i]
    out.push(10 * Math.log10(sum / step + 1e-12))
  }
  return out
}

/** Integrated loudness (LUFS) and true peak (dBTP) of a file, as ffmpeg's EBU R128 meter reports them. */
export function loudness(file) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 })
  const summary = run.stderr.slice(run.stderr.lastIndexOf('Summary:'))
  const lufs = Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1])
  const peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(summary)?.[1])
  const range = Number(/LRA:\s+(-?[\d.]+) LU/.exec(summary)?.[1])
  if (!Number.isFinite(lufs) || !Number.isFinite(peak)) throw new Error(`could not read loudness of ${file}`)
  return { lufs, peak, range }
}
