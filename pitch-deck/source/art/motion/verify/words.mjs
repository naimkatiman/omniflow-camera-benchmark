// Every word on every last frame must come from the content. Checks each manifest lastFrameWords entry
// character for character against src/content/slides.ts (and the state word list of src/contracts.ts).
//   node art/motion/verify/words.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { OUT_DIR, DECK } from '../lib/ec.mjs';

const slides = readFileSync(path.join(DECK, 'src', 'content', 'slides.ts'), 'utf8');
const contracts = readFileSync(path.join(DECK, 'src', 'contracts.ts'), 'utf8');
const manifest = JSON.parse(readFileSync(path.join(OUT_DIR, 'manifest.json'), 'utf8'));

// Derived strings: the piece shows a field of slides.ts with its own separator. Each maps to its sources.
const DERIVED = {
  '/ 120': ['capacity: 120'],
  'RM96 / day': ["saving: 'RM96 / day'"],
  '2 available': ["'2 available'"],
};
const STATE_WORDS = { Building: "'building'" };

let bad = 0;
for (const [id, p] of Object.entries(manifest.pieces)) {
  for (const w of p.lastFrameWords) {
    let how;
    if (slides.includes(`'${w}'`)) how = 'exact string';
    else if (slides.includes(w)) how = 'substring';
    else if (DERIVED[w] && DERIVED[w].every((s) => slides.includes(s))) how = `derived from ${DERIVED[w].join(', ')}`;
    else if (STATE_WORDS[w] && contracts.includes(STATE_WORDS[w])) how = 'zone state word (contracts.ts)';
    if (!how) bad += 1;
    console.log(`${how ? 'ok  ' : 'MISS'} ${id}: "${w}"${how ? `  (${how})` : ''}`);
  }
}
console.log(bad ? `${bad} missing` : 'all words found');
process.exit(bad ? 1 : 0);
