// One-off for the move from D: to E: on 2026-12-08. Rewrites the old project root in briefs and ledgers.
// usage: node scripts/repoint-drive.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(import.meta.url), '..', '..')
const files = [
  ...readdirSync(join(ROOT, 'cook/briefs')).filter((f) => f.endsWith('.md')).map((f) => join(ROOT, 'cook/briefs', f)),
  join(ROOT, 'cook/ROUNDS.md'),
]
let changed = 0
for (const file of files) {
  const before = readFileSync(file, 'utf8')
  const after = before
    .replaceAll('D:/Ai/ainxt-research/omniflow', 'E:/Ai/ainxt-research/omniflow')
    .replaceAll('d:/Ai/ainxt-research/omniflow', 'E:/Ai/ainxt-research/omniflow')
    .replaceAll('D:\\Ai\\ainxt-research\\omniflow', 'E:\\Ai\\ainxt-research\\omniflow')
  if (after !== before) {
    writeFileSync(file, after)
    changed += 1
  }
}
process.stdout.write(`repointed ${changed} of ${files.length} files\n`)
