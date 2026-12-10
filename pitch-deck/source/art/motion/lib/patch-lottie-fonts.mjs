// lottie-web only understands the fStyle words bold, black, medium, regular, normal, light, thin, italic.
// EffectCraft writes the font's own style name (for example "ExtraBold"), which lottie-web reads as weight 400.
// This rewrites fStyle to a word lottie-web maps to the nearest CSS weight. The text documents keep their fName.
// Usage: node patch-lottie-fonts.mjs <in.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';

const [src, dst] = process.argv.slice(2);
if (!src || !dst) {
  console.error('usage: node patch-lottie-fonts.mjs <in.json> <out.json>');
  process.exit(2);
}
const MAP = [
  [/extra\s*light|ultra\s*light|thin/i, 'Light'], // lottie-web: 200
  [/semi\s*bold|demi\s*bold/i, 'Bold'], // no 600 word in lottie-web; 700 is the nearest
  [/extra\s*bold|ultra\s*bold|black|heavy/i, 'Black'], // 900, clamped to the face's top weight
  [/bold/i, 'Bold'], // 700
  [/medium/i, 'Medium'], // 500
  [/light/i, 'Light'], // 200
];
const data = JSON.parse(readFileSync(src, 'utf8'));
const changed = [];
for (const font of data.fonts?.list ?? []) {
  const italic = /italic|oblique/i.test(font.fStyle ?? '');
  const hit = MAP.find(([re]) => re.test(font.fStyle ?? ''));
  const next = `${hit ? hit[1] : 'Regular'}${italic ? ' Italic' : ''}`;
  if (next !== font.fStyle) {
    changed.push(`${font.fName}: ${font.fStyle} -> ${next}`);
    font.fStyle = next;
  }
}
writeFileSync(dst, JSON.stringify(data));
console.log(changed.length ? changed.join('\n') : 'no font style changed');
