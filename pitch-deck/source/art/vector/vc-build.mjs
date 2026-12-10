// Minimal builder for headless VectorCraft documents (vectorcraft-cli 0.25.3, Windows).
// It collects command steps, tracks their indices so later steps can refer to the ids
// earlier steps returned ("$N.id"), then runs `vectorcraft-cli run --commands <file>`.
//
//   import { doc } from './vc-build.mjs';
//   const d = doc({ name: 'icon-enter', width: 96, height: 96 });
//   const r = d.rect({ x: 8, y: 8, width: 80, height: 80, radius: 12 }, { fill: '#FBFBFC', stroke: '#DDE1E6', name: 'zone' });
//   d.run({ outDir: 'E:/.../out', exports: ['icon-enter.svg', 'icon-enter.png'] });
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// This copy lives in <deck>/art/vector, so the deck root is two levels up.
export const DECK = resolve(HERE, '..', '..');
export const VC_CLI = join(
  DECK,
  'tools/vectorcraft/v0.25.3-windows-x64/vectorcraft-0.25.3-windows-x64-portable/vectorcraft-cli.exe',
);
const TMP_DIR = join(DECK, '.tmp');
// Plus Jakarta Sans is not bundled with the engine. VECTORCRAFT_CONFIG_DIR points the engine at a
// private config folder whose Fonts/ holds the deck's variable TTF (copied in by ensureFonts), so the
// zone letters outline in the deck typeface. VECTORCRAFT_NO_PREFS=1 still keeps prefs and logs off.
export const VC_CONFIG = join(HERE, 'out', 'vc-config');
const FONT_SRC = join(DECK, 'tools/effectcraft-work/fonts/plus-jakarta-sans/PlusJakartaSans[wght].ttf');
function ensureFonts() {
  const dst = join(VC_CONFIG, 'Fonts', 'PlusJakartaSans[wght].ttf');
  if (!existsSync(dst)) {
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(FONT_SRC, dst);
  }
}

export function doc({ name, width, height, artboards, artboardLayout }) {
  const steps = [];
  const cmd = (command, params = {}) => {
    const n = steps.length;
    steps.push({ command, params });
    return { n, id: `$${n}.id`, ids: (i) => `$${n}.ids.${i}` };
  };

  cmd('file.new', {
    name,
    width,
    height,
    units: 'Pixels',
    backgroundContents: 'transparent',
    ...(artboards ? { artboards, artboardLayout } : {}),
  });

  // style: { fill: '#rrggbb' | null | {gradient}, stroke: '#rrggbb' | null, weight, cap, join, dash, name, opacity, data }
  // objectOnly keeps the engine's "paint for new art" untouched. Without it every paint or stroke
  // call also becomes the default of the next shape drawn, so shapes inherit each other's paint.
  const style = (id, s = {}) => {
    if (s.fill !== undefined) {
      const p = s.fill === null ? { none: true } : typeof s.fill === 'string' ? { color: s.fill } : s.fill;
      cmd('paint.setFill', { id, objectOnly: true, ...p });
    }
    if (s.stroke !== undefined) {
      cmd('paint.setStroke', { id, objectOnly: true, ...(s.stroke === null ? { none: true } : { color: s.stroke }) });
    }
    const so = {};
    for (const k of ['weight', 'cap', 'join', 'dash', 'startArrow', 'endArrow', 'arrowAlign', 'align']) {
      if (s[k] !== undefined) so[k] = s[k];
    }
    if (Object.keys(so).length) cmd('stroke.set', { id, objectOnly: true, ...so });
    const props = {};
    for (const k of ['name', 'opacity', 'data']) if (s[k] !== undefined) props[k] = s[k];
    if (Object.keys(props).length) cmd('object.setProps', { id, ...props });
    return id;
  };

  // A new path starts with the engine default (white fill, 1 px black stroke); shapes here start
  // with neither, so an asset only carries the paint its script names.
  const shape = (command, params, s) => style(cmd(command, params).id, { fill: null, stroke: null, ...s });

  return {
    steps,
    cmd,
    style,
    rect: (p, s) => shape('shape.rectangle', p, s),
    ellipse: (p, s) => shape('shape.ellipse', p, s),
    // anchors: [{x, y, in?: [x, y], out?: [x, y]}] with ABSOLUTE handle positions, or {d: 'M…'} SVG path data
    path: (p, s) => shape('path.create', p, s),
    // Type takes its colour from text.create's `color`, so it gets no fill/stroke default here.
    text: (p, s) => style(cmd('text.create', p).id, s),
    group: (ids, s) => style(cmd('object.group', { ids }).id, s),

    // svg: SVG export options (document.formats lists them), e.g. { objectIds: 'unique', responsive: true }.
    // With it, .svg exports run as file.export steps, because `--export` takes no SVG options.
    // stepsDir: where <name>.steps.json goes (default outDir), so exports can land in public/ while
    // the replayable command lists stay beside the scripts.
    run({ outDir, exports = [], svg, stepsName = `${name}.steps.json`, stepsDir = outDir, extraArgs = [] }) {
      mkdirSync(outDir, { recursive: true });
      mkdirSync(stepsDir, { recursive: true });
      mkdirSync(TMP_DIR, { recursive: true });
      ensureFonts();
      const stepsPath = join(stepsDir, stepsName);
      const viaStep = (e) => svg && e.endsWith('.svg');
      const all = [
        ...steps,
        ...exports.filter(viaStep).map((e) => ({
          command: 'file.export',
          params: { path: join(outDir, e).replace(/\\/g, '/'), svg },
        })),
      ];
      writeFileSync(stepsPath, JSON.stringify(all, null, 1));
      const args = ['run', '--commands', stepsPath];
      for (const e of exports.filter((x) => !viaStep(x))) args.push('--export', join(outDir, e));
      args.push(...extraArgs);
      const t0 = process.hrtime.bigint();
      const r = spawnSync(VC_CLI, args, {
        encoding: 'utf8',
        env: {
          ...process.env,
          TEMP: TMP_DIR,
          TMP: TMP_DIR,
          VECTORCRAFT_NO_PREFS: '1',
          VECTORCRAFT_CONFIG_DIR: VC_CONFIG,
          SOURCE_DATE_EPOCH: '1796688000',
        },
        maxBuffer: 256 * 1024 * 1024,
      });
      const ms = Number(process.hrtime.bigint() - t0) / 1e6;
      const lines = (r.stdout || '').split('\n').filter(Boolean).map((l) => JSON.parse(l));
      if (r.status !== 0) {
        throw new Error(`vectorcraft-cli exit ${r.status} after ${lines.length} result lines\n${r.stderr}`);
      }
      const warnings = lines.flatMap((l) => [l.result?.warning, ...(l.result?.warnings ?? [])]).filter(Boolean);
      return { ms, lines, warnings, stepsPath };
    },
  };
}
