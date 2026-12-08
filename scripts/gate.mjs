// Runs one acceptance gate and prints a success-only marker when every assertion holds.
// usage: node scripts/gate.mjs <typecheck|tests|build|slop|stills|words|perf>
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

const gate = process.argv[2]
const root = process.cwd()

function run(cmd) {
  try {
    return { ok: true, out: execSync(cmd, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }) }
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? ''}` }
  }
}
function fail(msg) {
  console.error(`GATE ${gate} FAILED: ${msg}`)
  process.exit(1)
}
function walk(dir, exts, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, exts, acc)
    else if (exts.some((e) => name.endsWith(e))) acc.push(p)
  }
  return acc
}

// Patterns the art direction bans from shipped source. Each has a positive control below.
const SLOP = [
  { name: 'em dash in source text', re: /—/ },
  { name: 'uppercase transform', re: /text-transform:\s*uppercase|textTransform:\s*['"]uppercase/ },
  { name: 'monospace font', re: /font-family:[^;]*mono|fontFamily:[^,}]*mono/i },
  { name: 'purple', re: /#(8b5cf6|7c3aed|a855f7|9333ea|6d28d9|c084fc)\b|\bpurple\b|\bviolet\b/i },
  { name: 'console.log', re: /console\.log\(/ },
]
const SLOP_CONTROLS = ['a — b', "textTransform: 'uppercase'", 'font-family: ui-monospace', 'color: #8b5cf6', 'console.log(1)']

if (gate === 'typecheck') {
  const r = run('npx tsc --noEmit')
  if (!r.ok) fail(r.out.split('\n').slice(0, 30).join('\n'))
  console.log('typecheck gate passed: zero type errors')
} else if (gate === 'tests') {
  // Vitest 5 writes the json report to a file, not to stdout. A stale file must not pass for a fresh run.
  const reportFile = join(root, '.vitest/gate-report.json')
  rmSync(reportFile, { force: true })
  const r = run('npx vitest run --reporter=json --outputFile=.vitest/gate-report.json')
  if (!existsSync(reportFile)) fail(`no vitest json report\n${r.out.slice(-1500)}`)
  const rep = JSON.parse(readFileSync(reportFile, 'utf8'))
  if (!rep.success || rep.numFailedTests > 0) {
    const failed = rep.testResults.flatMap((f) => f.assertionResults.filter((a) => a.status !== 'passed').map((a) => `${a.fullName}: ${(a.failureMessages[0] ?? '').split('\n')[0]}`))
    fail(`${rep.numFailedTests} failed of ${rep.numTotalTests}\n${failed.join('\n')}`)
  }
  if (rep.numPassedTests < 25) fail(`only ${rep.numPassedTests} tests ran`)
  const acceptance = rep.testResults.find((f) => f.name.replace(/\\/g, '/').endsWith('src/sim/acceptance.test.ts'))
  if (!acceptance || acceptance.assertionResults.length < 25) fail('engine acceptance suite did not run in full')
  console.log(`tests gate passed: ${rep.numPassedTests} of ${rep.numTotalTests} tests, acceptance suite ${acceptance.assertionResults.length}`)
} else if (gate === 'build') {
  const r = run('npx vite build')
  if (!r.ok) fail(r.out.slice(-2000))
  if (!existsSync(join(root, 'dist/index.html'))) fail('dist/index.html missing')
  const js = walk(join(root, 'dist/assets'), ['.js'])
  if (!js.length) fail('no js bundle')
  console.log(`build gate passed: ${js.length} js files in dist`)
} else if (gate === 'slop') {
  for (const [i, sample] of SLOP_CONTROLS.entries()) if (!SLOP[i].re.test(sample)) fail(`control for "${SLOP[i].name}" did not trip`)
  const hits = []
  for (const file of walk(join(root, 'src'), ['.ts', '.tsx', '.css'])) {
    const text = readFileSync(file, 'utf8')
    text.split('\n').forEach((line, n) => {
      for (const s of SLOP) if (s.re.test(line)) hits.push(`${file.slice(root.length + 1)}:${n + 1} ${s.name}`)
    })
  }
  if (hits.length) fail(`\n${hits.slice(0, 40).join('\n')}`)
  console.log(`slop gate passed: ${SLOP.length} banned patterns absent, controls tripped`)
} else if (gate === 'stills' || gate === 'words' || gate === 'perf') {
  // Written by the capture harness (scripts/capture-stills.mjs) on every run.
  const reportPath = join(root, 'cook/stills/latest/report.json')
  if (!existsSync(reportPath)) fail('cook/stills/latest/report.json missing: run npm run stills first')
  const rep = JSON.parse(readFileSync(reportPath, 'utf8'))
  const ageMin = (Date.now() - new Date(rep.capturedAt).getTime()) / 60000
  if (!(ageMin < 240)) fail(`report is ${ageMin.toFixed(0)} min old`)
  if (!Array.isArray(rep.shots) || rep.shots.length < 8) fail(`only ${rep.shots?.length ?? 0} shots in report`)
  if (gate === 'stills') {
    for (const s of rep.shots) {
      if (!existsSync(join(root, s.file))) fail(`${s.id}: file missing`)
      if (s.pageErrors.length) fail(`${s.id}: page errors: ${s.pageErrors.join(' | ')}`)
      if (!(s.luminanceStdDev > 12)) fail(`${s.id}: looks blank (luminance std dev ${s.luminanceStdDev})`)
      if (s.width !== 1920 || s.height !== 1080) fail(`${s.id}: ${s.width}x${s.height}`)
    }
    console.log(`stills gate passed: ${rep.shots.length} shots rendered at 1920x1080 with no page errors`)
  } else if (gate === 'words') {
    const over = rep.shots.filter((s) => s.visibleWords > s.wordBudget)
    if (over.length) fail(over.map((s) => `${s.id}: ${s.visibleWords} words, budget ${s.wordBudget}`).join('; '))
    const max = Math.max(...rep.shots.map((s) => s.visibleWords))
    console.log(`word budget gate passed: every shot within budget, largest ${max} words`)
  } else {
    const p = rep.perf
    if (!p || !(p.frames >= 120)) fail('perf sample missing or too short')
    if (!(p.p95FrameMs <= 33.4)) fail(`p95 frame ${p.p95FrameMs.toFixed(1)} ms at peak crowd`)
    console.log(`perf gate passed: p95 frame ${p.p95FrameMs.toFixed(1)} ms, mean ${p.meanFrameMs.toFixed(1)} ms over ${p.frames} frames on ${p.gpu}`)
  }
} else {
  fail('unknown gate')
}
