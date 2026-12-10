// Looks at the kit the way the deck will use it, in headless Chrome:
//  1. art/vector/out/contact-sheet.png: every asset at 96 px on paper, icons also at 20 px, the
//     plans large, and the fitting plan switched through slides.ts room states for steps 0 to 2.
//  2. Every named part in public/art/manifest.json is found by querySelector('[data-name=…]') with
//     all 28 SVGs inlined in one page, and no id repeats across the page.
//  3. art/vector/out/draw-on.png: stroke-dashoffset draw-on on mark.svg segments and loop.svg arcs
//     at offsets 1, 0.5 and 0 (pathLength = 1).
// usage: node art/vector/check.mjs   (closes the browser before it exits)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DECK } from './vc-build.mjs';

process.env.TEMP = process.env.TMP = join(DECK, '.tmp');
const { chromium } = await import(pathToFileURL(join(DECK, 'node_modules/playwright/index.mjs')).href);

const ART = join(DECK, 'public/art');
const OUT = join(DECK, 'art/vector/out');
const manifest = JSON.parse(readFileSync(join(ART, 'manifest.json'), 'utf8'));
const svgOf = (file) => readFileSync(join(ART, file), 'utf8').replace(/<\?xml[^>]*>\s*/, '').replace(/<title>[^<]*<\/title>\s*/, '');
const fontUrl = pathToFileURL(join(DECK, 'public/fonts/plus-jakarta-sans-latin-wght-normal.woff2')).href;

// Spec order: mark, stages, sources, badges, small marks.
const ORDER = ['mark', 'icon-enter', 'icon-browse', 'icon-tryon', 'icon-pay', 'icon-operate',
  'sensor-counter', 'sensor-heatmap', 'sensor-room', 'sensor-pos', 'sensor-skills',
  'badge-clear', 'badge-building', 'badge-spilling', 'badge-blocked', 'badge-uncertain',
  'tick', 'pending', 'wifi', 'no-camera', 'link-out', 'chevron', 'arrow', 'phone-small'];
const SMALL = ORDER.map((n) => manifest.files.find((e) => e.file === `${n}.svg`));
if (SMALL.some((e) => !e)) throw new Error('an expected asset is missing from manifest.json');
const BIG = ['zone-map.svg', 'fitting-plan.svg', 'phone.svg', 'loop.svg'];
// slides.ts slide 5 panel.rooms
const ROOMS = [
  ['occupied', 'occupied', 'unknown', 'occupied', 'occupied', 'unknown', 'occupied', 'occupied'],
  ['occupied', 'occupied', 'check', 'occupied', 'occupied', 'check', 'occupied', 'occupied'],
  ['occupied', 'occupied', 'free', 'occupied', 'occupied', 'free', 'occupied', 'occupied'],
];
const roomCss = (cls, states) => states.map((s, i) =>
  `.${cls} [data-name="room-${i + 1}"] [data-state] { opacity: 0 } .${cls} [data-name="room-${i + 1}"] [data-state="${s}"] { opacity: 1 }`).join('\n');

const css = `
@font-face { font-family: PJS; src: url(${fontUrl}) format('woff2'); font-weight: 200 800; }
body { margin: 0; padding: 32px; background: #F4F5F7; font-family: PJS, sans-serif; color: #14171C; width: 1640px; }
h2 { font-size: 18px; font-weight: 600; margin: 28px 0 12px; }
.grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 12px; }
.cell { background: #FFFFFF; border: 1px solid #DDE1E6; border-radius: 12px; padding: 14px 10px 10px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.row { display: flex; align-items: flex-end; gap: 14px; }
.s96 svg { width: 96px; height: 96px; display: block; }
.s20 svg { width: 20px; height: 20px; display: block; }
.h96 svg { height: 96px; width: auto; display: block; }
.name { font-size: 13px; color: #5B6472; }
.big { display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; }
.big .cell { padding: 16px; }
.w720 svg { width: 720px; height: auto; display: block; }
.w520 svg { width: 520px; height: auto; display: block; }
.h420 svg { height: 420px; width: auto; display: block; }
.w460 svg { width: 460px; height: auto; display: block; }
${roomCss('st0', ROOMS[0])}
${roomCss('st1', ROOMS[1])}
${roomCss('st2', ROOMS[2])}
`;

const cell = (e) => `<div class="cell"><div class="row"><div class="s96">${svgOf(e.file)}</div>${e.file === 'mark.svg' ? '' : `<div class="s20">${svgOf(e.file)}</div>`}</div><div class="name">${e.file.replace('.svg', '')}</div></div>`;
const sheet = `<!doctype html><meta charset="utf-8"><style>${css}</style>
<h2>Icons, badges and marks at 96 px and 20 px</h2>
<div class="grid">${SMALL.map(cell).join('')}</div>
<h2>Plans and frames at 96 px tall</h2>
<div class="big">${BIG.map((file) => `<div class="cell"><div class="h96">${svgOf(file)}</div><div class="name">${file.replace('.svg', '')}</div></div>`).join('')}</div>
<h2>Large</h2>
<div class="big">
  <div class="cell"><div class="w720">${svgOf('zone-map.svg')}</div><div class="name">zone-map</div></div>
  <div class="cell"><div class="h420">${svgOf('phone.svg')}</div><div class="name">phone</div></div>
  <div class="cell"><div class="w460">${svgOf('loop.svg')}</div><div class="name">loop</div></div>
</div>
<h2>fitting-plan, room layers switched to slides.ts steps 0, 1, 2</h2>
<div class="big">${[0, 1, 2].map((s) => `<div class="cell st${s}"><div class="w520">${svgOf('fitting-plan.svg')}</div><div class="name">step ${s}</div></div>`).join('')}</div>
`;
const sheetPath = join(OUT, 'contact-sheet.html');
writeFileSync(sheetPath, sheet);

// Draw-on page: three copies each of mark and loop, offsets 1, 0.5, 0.
const drawPage = `<!doctype html><meta charset="utf-8"><style>
body { margin: 0; padding: 24px; background: #F4F5F7; display: grid; grid-template-columns: repeat(3, 300px); gap: 24px; }
.m svg { width: 300px; height: 300px; display: block; } .l svg { width: 300px; height: 300px; display: block; background: #FFFFFF; border-radius: 12px; }
</style>
${[1, 0.5, 0].map((o) => `<div class="m" data-offset="${o}">${svgOf('mark.svg')}</div>`).join('')}
${[1, 0.5, 0].map((o) => `<div class="l" data-offset="${o}">${svgOf('loop.svg')}</div>`).join('')}`;
const drawPath = join(OUT, 'draw-on.html');
writeFileSync(drawPath, drawPage);

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch(existsSync(chrome) ? { executablePath: chrome } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1704, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(sheetPath).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(OUT, 'contact-sheet.png'), fullPage: true });
  await page.locator('.grid').screenshot({ path: join(OUT, 'contact-icons.png') });
  console.log('contact sheet: art/vector/out/contact-sheet.png (icon grid alone: contact-icons.png)');

  // 2. addressability, with every file inlined once into one page
  const all = `<!doctype html><meta charset="utf-8">${manifest.files.map((e) => `<div data-file="${e.file}">${svgOf(e.file)}</div>`).join('')}`;
  await page.setContent(all);
  const report = await page.evaluate((files) => {
    const missing = [];
    let found = 0;
    for (const e of files) {
      const host = document.querySelector(`[data-file="${e.file}"]`);
      for (const p of e.parts) {
        if (host.querySelector(`[data-name="${p}"]`)) found++;
        else missing.push(`${e.file}:${p}`);
      }
    }
    const ids = [...document.querySelectorAll('[id]')].map((n) => n.id);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    const fp = document.querySelector('[data-file="fitting-plan.svg"]');
    const rooms = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ['occupied', 'unknown', 'check', 'free']
      .filter((s) => fp.querySelector(`[data-name="room-${n}"] [data-state="${s}"]`)).length);
    const queue = fp.querySelectorAll('[data-name^="queue-"]').length;
    const loop = document.querySelector('[data-file="loop.svg"]');
    const nodes = [1, 2, 3, 4, 5].map((k) => {
      const c = loop.querySelector(`[data-name="node-${k}"]`);
      return [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))];
    });
    const cam = /camera/i.test(fp.innerHTML);
    return { found, missing, ids: ids.length, dup, rooms, queue, nodes, cameraInFittingPlan: cam };
  }, manifest.files);
  console.log('addressable parts:', report.found, 'missing:', report.missing.length ? report.missing : 'none');
  console.log('ids on page:', report.ids, 'duplicates:', report.dup.length ? report.dup : 'none');
  console.log('fitting-plan state layers per room:', report.rooms.join(','), 'queue dots:', report.queue, 'camera mentioned:', report.cameraInFittingPlan);
  console.log('loop node centres:', JSON.stringify(report.nodes));

  // 3. draw-on
  await page.setViewportSize({ width: 1020, height: 700 });
  await page.goto(pathToFileURL(drawPath).href);
  const lengths = await page.evaluate(() => {
    const out = {};
    for (const host of document.querySelectorAll('[data-offset]')) {
      const o = host.dataset.offset;
      const strokes = host.querySelectorAll('[data-name^="seg-"], [data-name^="arc-"]:not([data-name$="-head"]):not([data-name$="-group"])');
      for (const el of strokes) {
        out[el.dataset.name] = Math.round(el.getTotalLength() * 10) / 10;
        el.setAttribute('pathLength', '1');
        // gap a hair longer than the dash: offset 1 then leaves no sliver at the path start
        el.style.strokeDasharray = '1 1.01';
        el.style.strokeDashoffset = o;
      }
      // heads appear only when their arc has fully drawn
      for (const h of host.querySelectorAll('[data-name$="-head"]')) h.style.opacity = o === '0' ? '1' : '0';
    }
    return out;
  });
  await page.screenshot({ path: join(OUT, 'draw-on.png'), fullPage: true });
  console.log('draw-on: art/vector/out/draw-on.png; path lengths', JSON.stringify(lengths));
  if (report.missing.length || report.dup.length) process.exitCode = 1;
} finally {
  await browser.close();
}
