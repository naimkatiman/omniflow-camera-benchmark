// Looks at every exported piece the way the deck will play it.
//   node art/motion/verify/verify.mjs [m03 ...]
// For each piece (from public/motion/manifest.json), at frame 0, the middle, the last frame and every moment:
//   ec_fNNN.png  EffectCraft's own transparent render of that frame
//   lw_fNNN.png  (lottie) lottie-web 5.12.2 SVG renderer in headless Chrome, transparent page, deck font loaded
//   wb_fNNN.png  (webm)   the shipped WebM decoded with ffmpeg libvpx-vp9 (keeps alpha)
//   cm_*.png     (webm)   the WebM playing in headless Chrome over a magenta page (seeked, and played to the end)
// Then verify/sheet.py builds contact sheets and the alpha / pixel checks into build/verify/.
import { mkdirSync, readFileSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { ec, run, OUT_DIR, BUILD_DIR, MOTION_DIR, plainEnv } from '../lib/ec.mjs';

Object.assign(process.env, plainEnv());
const only = process.argv.slice(2);
const manifest = JSON.parse(readFileSync(path.join(OUT_DIR, 'manifest.json'), 'utf8'));
const VER = path.join(BUILD_DIR, 'verify');
mkdirSync(VER, { recursive: true });
const pad = (n) => String(n).padStart(3, '0');

const ids = Object.keys(manifest.pieces).filter((id) => only.length === 0 || only.some((o) => id.startsWith(o)));
const plan = {};
for (const id of ids) {
  const m = manifest.pieces[id];
  const frames = [...new Set([0, Math.floor((m.frames - 1) / 2), m.lastFrame, ...Object.values(m.moments)])].sort((a, b) => a - b);
  plan[id] = { ...m, id, frames, dir: path.join(VER, id) };
  mkdirSync(plan[id].dir, { recursive: true });
}

// 1. EffectCraft's own frames, and the WebM decoded by ffmpeg
for (const id of ids) {
  const p = plan[id];
  // one RGBA PNG sequence per piece (one CLI start instead of one per frame), then keep the frames we look at
  const seq = path.join(p.dir, 'seq');
  rmSync(seq, { recursive: true, force: true });
  mkdirSync(seq, { recursive: true });
  ec(['render', `${id}.ecproj`, '--comp', p.comp, '--out', `${seq.replaceAll('\\', '/')}/ec_[#####].png`, '--format', 'png', '--channels', 'rgba', '--json']);
  if (p.kind === 'webm') {
    run('ffmpeg', ['-v', 'error', '-y', '-c:v', 'libvpx-vp9', '-i', path.join(OUT_DIR, p.file), '-vsync', '0', '-pix_fmt', 'rgba', '-start_number', '0', path.join(seq, 'wb_%05d.png')]);
  }
  const n5 = (n) => String(n).padStart(5, '0');
  for (const f of p.frames) {
    copyFileSync(path.join(seq, `ec_${n5(f)}.png`), path.join(p.dir, `ec_f${pad(f)}.png`));
    if (p.kind === 'webm') copyFileSync(path.join(seq, `wb_${n5(f)}.png`), path.join(p.dir, `wb_f${pad(f)}.png`));
  }
  // the poster must be the last frame
  if (p.kind === 'webm') copyFileSync(path.join(OUT_DIR, p.poster), path.join(p.dir, 'poster.png'));
  if (p.kind === 'webm') {
    const probe = run('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_read_frames:stream_tags=alpha_mode', '-of', 'json', path.join(OUT_DIR, p.file)]);
    writeFileSync(path.join(p.dir, 'ffprobe.json'), probe);
  }
}

// 2. Chrome: lottie-web frames on a transparent page, WebM over magenta
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
const report = {};
try {
  for (const id of ids) {
    const p = plan[id];
    const page = await browser.newPage({ viewport: { width: Math.max(p.width, 400), height: Math.max(p.height, 200) } });
    const logs = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
    await page.goto(pathToFileURL(path.join(MOTION_DIR, 'verify', 'player.html')).href);
    const clip = { x: 0, y: 0, width: p.width, height: p.height };
    if (p.kind === 'lottie') {
      const data = JSON.parse(readFileSync(path.join(OUT_DIR, p.file), 'utf8'));
      const info = await page.evaluate((d) => window.loadLottie(d), data);
      for (const f of p.frames) {
        await page.evaluate((fr) => window.showFrame(fr), f);
        await page.screenshot({ path: path.join(p.dir, `lw_f${pad(f)}.png`), clip, omitBackground: true });
      }
      report[id] = { info, logs };
    } else {
      await page.evaluate(() => window.setBg('#FF00FF'));
      const info = await page.evaluate(([s, w, h]) => window.loadVideo(s, w, h), [pathToFileURL(path.join(OUT_DIR, p.file)).href, p.width, p.height]);
      const shots = [];
      for (const f of [0, Math.floor(p.lastFrame / 2)]) {
        const t = (f + 0.5) / p.fps;
        await page.evaluate((tt) => window.seekVideo(tt), t);
        const out = path.join(p.dir, `cm_seek_f${pad(f)}.png`);
        await page.screenshot({ path: out, clip });
        shots.push(out);
      }
      const ended = await page.evaluate(() => window.playToEnd());
      await page.screenshot({ path: path.join(p.dir, 'cm_ended.png'), clip });
      report[id] = { info, ended, logs };
    }
    await page.close();
  }
} finally {
  await browser.close();
}
writeFileSync(path.join(VER, `browser-report.json`), JSON.stringify(report, null, 2));
writeFileSync(path.join(VER, 'plan.json'), JSON.stringify(plan, null, 2));
console.log(JSON.stringify(report, null, 1).slice(0, 3000));

// 3. contact sheets and pixel checks
console.log(run('python', ['-I', path.join(MOTION_DIR, 'verify', 'sheet.py'), path.join(VER, 'plan.json'), VER]));
