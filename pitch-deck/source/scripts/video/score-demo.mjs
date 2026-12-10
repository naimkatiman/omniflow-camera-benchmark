// Adds the sound to the demo video: a music bed plus small sounds placed on the deck's own cues.
// node scripts/video/score-demo.mjs
// Reads .tmp/demo/omniflow-demo-silent.mp4 (from encode-demo.mjs), writes public/demo/omniflow-demo.mp4.
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { ROOT } from '../gates/lib.mjs'
import { CUES, DASHBOARD_AT, DASHBOARD_CAMERA, DASHBOARD_XFADE, START_S } from './cues.mjs'
import { decode, ffmpeg, keyOf, loudness, writeWav } from './audio-lib.mjs'

const OUT = path.join(ROOT, '.tmp', 'demo')
const SILENT = path.join(OUT, 'omniflow-demo-silent.mp4')
const DEST = path.join(ROOT, 'public', 'demo', 'omniflow-demo.mp4')
/** Instrumental bed, generated with Topview Music on 2026-12-09 (D major, 105 BPM, 88.8 s). */
const MUSIC = path.join(ROOT, 'scripts', 'video', 'audio', 'music-bed.mp3')
/**
 * Seconds into the music at which the video starts. The track plays a light intro and brings its beat in
 * at 9.59 s; this start puts that moment on the cut to the first of the five stages.
 */
const MUSIC_DROP_S = 9.59
const RATE = 48000
/** Web video loudness, and the ceiling its peaks stay under. */
const TARGET_LUFS = -16
const PEAK_CEILING = 0.84
/** How far the music sits below full scale before the final levelling, and the fades at both ends. */
const MUSIC_GAIN = 0.5
const FADE_IN_S = 0.25
const FADE_OUT_S = 1.3

const probe = (file, entries) => spawnSync('ffprobe', ['-v', 'error', '-show_entries', entries, '-of', 'default=nw=1', file], { encoding: 'utf8' }).stdout.trim().replace(/\r?\n/g, ' ')
const duration = Number(/duration=([\d.]+)/.exec(probe(SILENT, 'format=duration'))?.[1])
if (!(duration > 5)) throw new Error(`no silent cut at ${SILENT}: run encode-demo.mjs first`)
const total = Math.round(duration * RATE)
const left = new Float32Array(total)
const right = new Float32Array(total)

// --- The running order, in video seconds -----------------------------------------------------------
const cues = CUES.map(([at, slide, step]) => ({ t: at / 1000 - START_S, slide, step }))
const firstStage = cues.find((c) => c.slide === 3 && c.step === 0)
const musicStart = MUSIC_DROP_S - firstStage.t
if (musicStart < 0) throw new Error('the music has no room before its beat comes in')

// --- Music -----------------------------------------------------------------------------------------
const musicFull = decode(MUSIC, RATE, 2)
const startFrame = Math.round(musicStart * RATE)
if (musicFull.length / 2 < startFrame + total) throw new Error('the music is shorter than the video')
const ease = (x) => x * x * (3 - 2 * x)
for (let i = 0; i < total; i++) {
  const t = i / RATE
  const fade = ease(Math.min(1, t / FADE_IN_S)) * ease(Math.min(1, Math.max(0, (duration - t) / FADE_OUT_S)))
  left[i] = musicFull[(startFrame + i) * 2] * MUSIC_GAIN * fade
  right[i] = musicFull[(startFrame + i) * 2 + 1] * MUSIC_GAIN * fade
}

// The small sounds are tuned to the music: notes of the five-note scale in the music's key.
const analysis = decode(MUSIC, 22050, 1)
const key = keyOf(analysis, 22050)
if (key.score < 0.7) throw new Error(`the music's key is unclear (${key.name}, ${key.score.toFixed(2)}): tune the small sounds by hand`)
// Home note between C5 and B5.
const home = 523.2511 * 2 ** (key.home / 12)
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]
const note = (degree) => home * 2 ** (SCALE[degree] / 12)

// --- Small sounds ----------------------------------------------------------------------------------
const fxL = new Float32Array(total)
const fxR = new Float32Array(total)
const events = []
/** Adds fn(seconds since start) from t for dur seconds, placed left (-1) to right (1). */
function add(t, dur, pan, fn) {
  const from = Math.max(0, Math.round(t * RATE))
  const to = Math.min(total, from + Math.round(dur * RATE))
  const gl = Math.cos(((pan + 1) * Math.PI) / 4)
  const gr = Math.sin(((pan + 1) * Math.PI) / 4)
  for (let i = from; i < to; i++) {
    const s = fn((i - from) / RATE, i - from)
    fxL[i] += s * gl
    fxR[i] += s * gr
  }
}
/** A soft rounded pop: a short tone that drops onto its note. */
function pop(t, hz, gain = 0.2, pan = 0) {
  let phase = 0
  add(t, 0.3, pan, (x) => {
    phase += (2 * Math.PI * hz * (1 + 0.5 * Math.exp(-x / 0.012))) / RATE
    return gain * (1 - Math.exp(-x / 0.003)) * Math.exp(-x / 0.05) * (Math.sin(phase) + 0.2 * Math.sin(2 * phase))
  })
  events.push([t, `pop ${hz.toFixed(0)} Hz`])
}
/** A small mallet note that rings. */
function bell(t, hz, gain = 0.12, ring = 0.38, pan = 0) {
  add(t, ring * 7, pan, (x) => {
    const w = 2 * Math.PI * hz * x
    const body = 0.8 * Math.sin(w) * Math.exp(-x / ring) + 0.24 * Math.sin(2 * w) * Math.exp(-x / (ring * 0.45)) + 0.08 * Math.sin(4 * w) * Math.exp(-x / (ring * 0.2))
    return gain * (1 - Math.exp(-x / 0.002)) * body
  })
  events.push([t, `bell ${hz.toFixed(0)} Hz`])
}
/** Air moving past: filtered noise that rises and falls, crossing from one side to the other. */
let seed = 20261209
const noise = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
  return ((x ^ (x >>> 14)) >>> 0) / 2147483648 - 1
}
function whoosh(t, direction, gain = 0.135, dur = 0.6) {
  const from = Math.max(0, Math.round(t * RATE))
  const count = Math.min(total - from, Math.round(dur * RATE))
  let low = 0
  let band = 0
  for (let i = 0; i < count; i++) {
    const x = i / count
    const centre = 450 + 2400 * Math.sin(Math.PI * x) ** 2
    const f = 2 * Math.sin((Math.PI * centre) / RATE)
    low += f * band
    const high = noise() - low - 0.8 * band
    band += f * high
    const s = gain * band * Math.sin(Math.PI * x) ** 2
    const pan = direction * (2 * x - 1) * 0.7
    fxL[from + i] += s * Math.cos(((pan + 1) * Math.PI) / 4)
    fxR[from + i] += s * Math.sin(((pan + 1) * Math.PI) / 4)
  }
  events.push([t, 'whoosh'])
}

// Title card: a two-note hello as the name arrives, a sparkle when the zone tags appear.
bell(0.2, note(0), 0.1, 0.45, -0.2)
bell(0.32, note(3), 0.1, 0.5, 0.2)
pop(2.4, note(4), 0.12, -0.3)
pop(2.48, note(5), 0.12, 0.3)

// Every slide change is a whoosh; every step on a slide is a pop one note higher than the last;
// the step that completes a slide also rings, as its result lands.
const lastOf = new Map(cues.map((c) => [c.slide, c.step]))
let rung = 0
let side = 1
for (const c of cues) {
  if (c.step === 0) {
    whoosh(c.t - 0.14, side)
    side = -side
    rung = 0
    continue
  }
  pop(c.t, note(rung), 0.16, (rung % 2 ? 0.25 : -0.25))
  if (c.step === lastOf.get(c.slide)) {
    bell(c.t + 0.42, note(Math.min(rung + 2, SCALE.length - 1)), 0.1, 0.4, 0.15)
    bell(c.t + 0.5, note(5), 0.08, 0.5, -0.15)
  }
  rung++
}
// The dashboard closes the video: a whoosh as it slides in, a bell pair as the results land, and when the
// camera has glided in to the results, the home chord, rolled, ringing out under the fade.
// Like every deck whoosh, it starts 0.14 s before the picture moves: the push begins DASHBOARD_XFADE / 2 before the cut.
const dash = DASHBOARD_AT / 1000 - START_S
const slideIn = dash - DASHBOARD_XFADE / 2
whoosh(slideIn - 0.14, side)
bell(dash + 0.3, note(4), 0.1, 0.4, 0.15)
bell(dash + 0.38, note(5), 0.08, 0.5, -0.15)
const settled = slideIn + DASHBOARD_CAMERA.hold + DASHBOARD_CAMERA.move
;[0, 2, 3, 5].forEach((degree, i) => bell(settled - 0.15 + i * 0.07, note(degree), 0.09, 0.7, i % 2 ? 0.3 : -0.3))

// A short echo gives the small sounds some air.
for (const [buf, delayS] of [
  [fxL, 0.137],
  [fxR, 0.191],
]) {
  const d = Math.round(delayS * RATE)
  for (let i = d; i < total; i++) buf[i] += 0.3 * buf[i - d]
}
// They fade with the picture at the very end.
for (let i = 0; i < total; i++) {
  const fade = ease(Math.min(1, Math.max(0, (duration - i / RATE) / 0.5)))
  fxL[i] *= fade
  fxR[i] *= fade
}

// --- Mix, level, and join to the picture -----------------------------------------------------------
const musicWav = path.join(OUT, 'sound-music.wav')
const fxWav = path.join(OUT, 'sound-effects.wav')
const mixWav = path.join(OUT, 'sound-mix.wav')
writeWav(musicWav, left, right, RATE)
writeWav(fxWav, fxL, fxR, RATE)

// How far each kind of small sound sits under the music at the moment it plays (dB, middle value).
// Nobody tunes this by ear here, so the numbers are the check: a few dB under is heard, far under is lost.
const rms = (a, b, from, to) => {
  let sum = 0
  for (let i = from; i < to; i++) sum += (a[i] * a[i] + b[i] * b[i]) / 2
  return 10 * Math.log10(sum / Math.max(1, to - from) + 1e-12)
}
const under = {}
for (const [t, what] of events) {
  const kind = what.split(' ')[0]
  const from = Math.round((t + (kind === 'whoosh' ? 0.22 : 0)) * RATE)
  const to = Math.min(total, from + Math.round((kind === 'whoosh' ? 0.16 : 0.08) * RATE))
  if (to <= from) continue
  ;(under[kind] ??= []).push(rms(fxL, fxR, from, to) - rms(left, right, from, to))
}
const balance = Object.entries(under)
  .map(([kind, list]) => `${kind} ${list.sort((a, b) => a - b)[list.length >> 1].toFixed(1)} dB`)
  .join(', ')
for (let i = 0; i < total; i++) {
  left[i] += fxL[i]
  right[i] += fxR[i]
}
writeWav(mixWav, left, right, RATE)
const raw = loudness(mixWav)
const gainDb = TARGET_LUFS - raw.lufs
fs.mkdirSync(path.dirname(DEST), { recursive: true })
ffmpeg(
  ['-i', SILENT, '-i', mixWav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-af', `volume=${gainDb.toFixed(2)}dB,alimiter=limit=${PEAK_CEILING}:level=false:attack=3:release=60:latency=1`, '-c:a', 'aac', '-b:a', '192k', '-ar', String(RATE), '-t', duration.toFixed(3), '-movflags', '+faststart', DEST],
  'mux',
)

const music = loudness(musicWav)
const fx = loudness(fxWav)
const final = loudness(DEST)
console.log(`music: starts ${musicStart.toFixed(2)} s into the track, key ${key.name} (${key.score.toFixed(2)}), small sounds tuned to ${key.homeName} at ${home.toFixed(1)} Hz`)
console.log(`small sounds: ${events.length} (${events.filter((e) => e[1] === 'whoosh').length} whooshes, ${events.filter((e) => e[1].startsWith('pop')).length} pops, ${events.filter((e) => e[1].startsWith('bell')).length} bell notes)`)
console.log(`levels before levelling: music ${music.lufs} LUFS, small sounds ${fx.lufs} LUFS (peak ${fx.peak} dBFS), mix ${raw.lufs} LUFS`)
console.log(`against the music at the moment they play: ${balance}`)
console.log(`final: ${final.lufs} LUFS (target ${TARGET_LUFS}), true peak ${final.peak} dBFS, range ${final.range} LU`)
console.log(`file: ${probe(DEST, 'stream=codec_name,sample_rate,channels:format=duration,size')}`)
fs.writeFileSync(path.join(OUT, 'sound-events.json'), JSON.stringify(events.sort((a, b) => a[0] - b[0]).map(([t, what]) => [Number(t.toFixed(3)), what])))
