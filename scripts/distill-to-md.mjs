// Turns the research-distill workflow output (JSON) into docs/research-requirements.md
// usage: node scripts/distill-to-md.mjs <workflow-output-file> <out.md>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const [src, out] = process.argv.slice(2)
const raw = readFileSync(src, 'utf8')
const parsed = JSON.parse(raw)
const data = Array.isArray(parsed) ? parsed : parsed.result
const unesc = (s) => String(s).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')

let md = '# Research requirements for the OmniFlow build\n\nDistilled from the 44 research files one folder up. Each line names its source file.\n'
let brief = ''
for (const t of data) {
  md += `\n## ${t.topic}\n\n### Requirements\n`
  brief += `\n## ${t.topic}\n`
  for (const r of t.requirements) {
    md += `- [${r.confidence}] ${unesc(r.statement)}\n  - Why: ${unesc(r.why)}\n  - Source: ${unesc(r.source_file)}\n`
    brief += `R[${r.confidence[0]}] ${unesc(r.statement).slice(0, 230)}\n`
  }
  md += '\n### Numbers\n\n| Name | Value | Unit | Status | Source |\n|---|---|---|---|---|\n'
  for (const n of t.numbers) {
    md += `| ${unesc(n.name)} | ${unesc(n.value)} | ${unesc(n.unit)} | ${n.status} | ${unesc(n.source_file)} |\n`
    brief += `N[${n.status[0]}] ${unesc(n.name).slice(0, 110)} = ${unesc(n.value).slice(0, 60)} ${unesc(n.unit).slice(0, 30)}\n`
  }
  md += '\n### Interface implications\n'
  for (const u of t.ui_implications) { md += `- ${unesc(u)}\n`; brief += `U ${unesc(u).slice(0, 200)}\n` }
  md += '\n### Claims that must not be made\n'
  for (const f of t.forbidden_claims) { md += `- ${unesc(f)}\n`; brief += `X ${unesc(f).slice(0, 160)}\n` }
}
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, md)
console.log(brief)
console.log(`\nwrote ${out} (${md.length} chars, ${data.length} topics)`)
