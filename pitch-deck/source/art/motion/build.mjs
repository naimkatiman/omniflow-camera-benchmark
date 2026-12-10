// One command rebuilds and exports every motion piece:
//   node art/motion/build.mjs            (all pieces)
//   node art/motion/build.mjs m03 m06    (only these; the manifest keeps the other entries)
// Per piece: generator -> build/<id>.steps.json -> effectcraft-cli run -> build/<id>.ecproj -> export to public/motion.
//   lottie pieces: file.exportLottie (text as outlines) + font-style patch -> public/motion/<id>.json
//   webm pieces:   render VP9 with alpha -> public/motion/<id>.webm, render-frame last frame -> public/motion/<id>.png
import { readdirSync, writeFileSync, readFileSync, existsSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ec, BUILD_DIR, OUT_DIR, MOTION_DIR, run } from './lib/ec.mjs';

const only = process.argv.slice(2);
mkdirSync(BUILD_DIR, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });

const pieceFiles = readdirSync(path.join(MOTION_DIR, 'pieces'))
  .filter((f) => /^m\d\d-.*\.mjs$/.test(f))
  .filter((f) => only.length === 0 || only.some((o) => f.startsWith(o)))
  .sort();

const manifestPath = path.join(OUT_DIR, 'manifest.json');
const manifest = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, 'utf8'))
  : { pieces: {} };

for (const file of pieceFiles) {
  const t0 = Date.now();
  const mod = await import(pathToFileURL(path.join(MOTION_DIR, 'pieces', file)).href);
  const p = mod.default();
  const stepsFile = `${p.id}.steps.json`;
  const proj = `${p.id}.ecproj`;
  writeFileSync(path.join(BUILD_DIR, stepsFile), JSON.stringify(p.steps, null, 1));
  rmSync(path.join(BUILD_DIR, proj), { force: true });
  const res = JSON.parse(ec(['run', '--commands', stepsFile, '--empty', '--save-as', proj, '--json']));
  const errors = (res.result ?? []).filter((r) => r.error);
  if (errors.length) throw new Error(`${p.id}: ${JSON.stringify(errors).slice(0, 2000)}`);

  const last = (p.frames - 1).toString();
  if (p.kind === 'lottie') {
    const raw = `${p.id}.raw.json`;
    const r = JSON.parse(ec(['exec', 'file.exportLottie', '--params', JSON.stringify({ comp: p.comp, path: raw, textAsShapes: true }), proj, '--json']));
    const warnings = (r.result ?? r).warnings ?? [];
    const unexpected = warnings.filter((w) => !/exported as static glyph shapes/.test(w));
    if (unexpected.length) throw new Error(`${p.id}: lottie warnings ${JSON.stringify(unexpected)}`);
    run('node', [path.join(MOTION_DIR, 'lib', 'patch-lottie-fonts.mjs'), raw, path.join(OUT_DIR, p.file)]);
  } else {
    const webm = path.join(OUT_DIR, p.file);
    rmSync(webm, { force: true });
    ec(['render', proj, '--comp', p.comp, '--out', `${p.id}.webm`, '--format', 'webm', '--channels', 'rgba', '--json']);
    copyFileSync(path.join(BUILD_DIR, `${p.id}.webm`), webm);
    ec(['render-frame', proj, '--comp', p.comp, '--frame', last, '--out', `${p.id}.poster.png`, '--transparent', '--json']);
    copyFileSync(path.join(BUILD_DIR, `${p.id}.poster.png`), path.join(OUT_DIR, p.poster));
  }
  manifest.pieces[p.id] = p.manifestEntry();
  console.log(`${p.id}: ${p.kind} ${p.width}x${p.height} ${p.frames}f  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

const ordered = Object.fromEntries(Object.entries(manifest.pieces).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(
  manifestPath,
  `${JSON.stringify(
    {
      generatedBy: 'art/motion/build.mjs (effectcraft-cli 0.26.0)',
      note: 'Frames are 0-based at fps. moments: frame where each named state is settled (Lottie segments end there). lastFrameWords: every word visible on the last frame.',
      pieces: ordered,
    },
    null,
    2,
  )}\n`,
);
console.log(`manifest: ${Object.keys(ordered).length} pieces`);
