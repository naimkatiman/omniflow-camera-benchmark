// Turns the frames from capture-demo.mjs and capture-dashboard.mjs into the silent cut (.tmp/demo) and the poster (public/demo).
// Run score-demo.mjs afterwards: it adds the sound and writes public/demo/omniflow-demo.mp4.
// node scripts/video/encode-demo.mjs
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { ROOT } from '../gates/lib.mjs'
import { DASHBOARD_AT, DASHBOARD_XFADE as XFADE, END, START_S } from './cues.mjs'

const OUT = path.join(ROOT, '.tmp', 'demo')
const FRAMES = path.join(OUT, 'frames')
const DEST = path.join(ROOT, 'public', 'demo')
const FPS = 30
/** Video time, in seconds, of the poster frame: the title card with the name in, as in the opening seconds. */
const POSTER_AT = Number(process.env.DEMO_POSTER_AT ?? 2.2)

const meta = JSON.parse(fs.readFileSync(path.join(OUT, 'frames.json'), 'utf8'))
const { bits, cell, count } = meta
/** End of the deck footage, in video seconds: a little past the cut to the dashboard. */
const deckEndS = meta.end / 1000 - START_S
/** End of the whole video. */
const endS = END / 1000 - START_S
/** The cut to the dashboard, and the transition centred on it. */
const cutS = DASHBOARD_AT / 1000 - START_S
const xfadeAt = cutS - XFADE / 2
if (deckEndS < xfadeAt + XFADE) throw new Error(`the deck footage ends at ${deckEndS} s, before the transition ends`)
const pattern = path.join(FRAMES, 'f%05d.jpg').replace(/\\/g, '/')

function ffmpeg(args, label, options = {}) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 28, ...options })
  if (run.status !== 0) throw new Error(`${label} failed: ${String(run.stderr).slice(-800)}`)
  return run.stdout
}

// 1. Read the deck clock out of every frame: the squares in the top-left corner.
const clockFile = path.join(OUT, 'clock.gray')
ffmpeg(['-start_number', '0', '-i', pattern, '-vf', `crop=${bits * cell}:${cell}:0:0,format=gray`, '-f', 'rawvideo', clockFile], 'clock read')
const clock = fs.readFileSync(clockFile)
const stride = bits * cell
const perFrame = stride * cell
if (clock.length !== perFrame * count) throw new Error(`clock data is ${clock.length} bytes, expected ${perFrame * count}`)
const times = []
let unclear = 0
for (let f = 0; f < count; f++) {
  let ms = 0
  for (let b = 0; b < bits; b++) {
    const v = clock[f * perFrame + (cell >> 1) * stride + b * cell + (cell >> 1)]
    if (v > 64 && v < 192) unclear++
    ms = ms * 2 + (v >= 128 ? 1 : 0)
  }
  times.push(ms / 1000)
}
if (unclear) throw new Error(`${unclear} clock squares were neither black nor white`)

// 2. One entry per distinct deck time, in order, inside the cut.
//    The cut opens START_S into the title clip: Chrome stalls once while the clip's first frames decode.
const cut = []
let backwards = 0
for (let f = 0; f < count; f++) {
  const t = Math.max(0, times[f] - START_S)
  if (t >= deckEndS) break
  const last = cut[cut.length - 1]
  if (last && t < last.t) {
    backwards++
    continue
  }
  if (last && t === last.t && t > 0) continue
  if (t === 0 && last) cut[cut.length - 1] = { f, t }
  else cut.push({ f, t })
}
if (cut.length < 300) throw new Error(`only ${cut.length} frames inside the cut`)
const gaps = cut.slice(1).map((x, i) => x.t - cut[i].t)
const worst = Math.max(...gaps)
const name = (f) => `file '${path.join(FRAMES, `f${String(f).padStart(5, '0')}.jpg`).replace(/\\/g, '/')}'`
const lines = []
cut.forEach((x, i) => {
  const next = i + 1 < cut.length ? cut[i + 1].t : deckEndS
  lines.push(name(x.f), `duration ${Math.max(next - x.t, 0.001).toFixed(5)}`)
})
lines.push(name(cut[cut.length - 1].f))
const list = path.join(OUT, 'concat.txt')
fs.writeFileSync(list, lines.join('\n'))

// 3. The cut breathes in from paper and out to paper, so the loop restarts on a clean page and not on a jump
//    from the closing dashboard to the opening clip.
const PAPER = 'f4f5f7'
const FADE_IN = 0.3
const FADE_OUT = 0.45

// 4. Cover the clock squares with the strip of paper right beside them (same frame, so the same tone).
//    Then the deck is pushed off to the left as the dashboard (capture-dashboard.mjs) slides in (a push, not a
//    blend: two pages of text blended into each other read as a smudge), and the dashboard closes the video.
const DASH_FRAMES = path.join(OUT, 'dashboard')
const dashCount = fs.readdirSync(DASH_FRAMES).filter((f) => /^d\d{5}\.jpg$/.test(f)).length
const dashS = endS - xfadeAt
if (dashCount / FPS < dashS) throw new Error(`the dashboard has ${(dashCount / FPS).toFixed(2)} s of frames, the video needs ${dashS.toFixed(2)} s: run capture-dashboard.mjs`)
const coverW = bits * cell + 16
const coverH = cell + 8
const grade = `fps=${FPS},scale=1920:1080:in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv,settb=AVTB`
const filter = [
  `[0:v]split[whole][copy];[copy]crop=${coverW}:${coverH}:${coverW}:0[patch];[whole][patch]overlay=0:0,${grade},trim=duration=${deckEndS.toFixed(3)},setpts=PTS-STARTPTS[deck]`,
  `[1:v]${grade},trim=duration=${dashS.toFixed(3)},setpts=PTS-STARTPTS[dash]`,
  `[deck][dash]xfade=transition=slideleft:duration=${XFADE}:offset=${xfadeAt.toFixed(3)},fade=t=in:st=0:d=${FADE_IN}:c=0x${PAPER},fade=t=out:st=${(endS - FADE_OUT).toFixed(3)}:d=${FADE_OUT}:c=0x${PAPER}`,
].join(';')
const input = ['-f', 'concat', '-safe', '0', '-i', list, '-framerate', String(FPS), '-start_number', '0', '-i', path.join(DASH_FRAMES, 'd%05d.jpg').replace(/\\/g, '/')]
const colour = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
fs.mkdirSync(DEST, { recursive: true })
// Picture only. score-demo.mjs adds the sound and writes the published file.
const mp4 = path.join(OUT, 'omniflow-demo-silent.mp4')
const poster = path.join(DEST, 'omniflow-demo-poster.jpg')

ffmpeg([...input, '-filter_complex', filter, '-t', String(endS), '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-g', '60', '-profile:v', 'high', '-pix_fmt', 'yuv420p', ...colour, '-movflags', '+faststart', mp4], 'mp4')
ffmpeg(['-ss', String(POSTER_AT), '-i', mp4, '-frames:v', '1', '-q:v', '3', poster], 'poster')

const probe = (file) => {
  const run = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,r_frame_rate:format=duration,size', '-of', 'default=nw=1', file], { encoding: 'utf8' })
  return run.stdout.trim().replace(/\r?\n/g, ' ')
}
console.log(`frames: ${count} captured, ${cut.length} distinct inside the cut, deck clock ${cut[0].t.toFixed(3)} to ${cut[cut.length - 1].t.toFixed(3)} s, ${backwards} out of order`)
console.log(`longest gap between frames: ${(worst * 1000).toFixed(0)} ms of deck time`)
console.log(`deck footage to ${deckEndS.toFixed(2)} s, slide to the dashboard ${xfadeAt.toFixed(2)} to ${(xfadeAt + XFADE).toFixed(2)} s, dashboard to ${endS.toFixed(2)} s`)
console.log(`mp4:  ${probe(mp4)}`)
console.log(`poster: ${fs.statSync(poster).size} bytes`)
