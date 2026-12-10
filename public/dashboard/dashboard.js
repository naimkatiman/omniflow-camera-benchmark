/*
 * OmniFlow dashboard: the store twin's recorded run, as one sentence, four figures and one chart; under it the
 * evidence, one card per row of the organiser's scoring sheet: problem, AI, 5G, prototype, benefit.
 * Every number is read from surge.json (scripts/record-surge.mjs records it from the twin's own engine) or from
 * trial.json (scripts/measure-trial.mjs measures the live relay); none is typed here. The page draws with the
 * shared shell (../shell/omniflow.css, omniflow-ui.js) and its own SVG.
 * No innerHTML and no style attribute written as text: sizes go through element.style.
 */
import { mmss } from '../shell/omniflow-ui.js'

const SVG_NS = 'http://www.w3.org/2000/svg'

function setAll(node, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue
    if (k === 'text') node.textContent = String(v)
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v)
    else node.setAttribute(k, v === true ? '' : String(v))
  }
  return node
}
const add = (node, kids) => {
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) node.append(c)
  return node
}
const h = (tag, attrs, ...kids) => add(setAll(document.createElement(tag), attrs), kids)
const s = (tag, attrs, ...kids) => add(setAll(document.createElementNS(SVG_NS, tag), attrs), kids)
const $ = (id) => document.getElementById(id)
/** Replaces a node's children, skipping the blocks a file without their data leaves out (null, false). */
const fill = (node, ...kids) => { node.replaceChildren(); return add(node, kids) }
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/* The four measures, as cards and as the chart. The engine's own metric keys; the words are the page's. */
const MEASURES = [
  // What "blocked" means, from the engine's own settings: the clear width of the walkway under this many of its
  // metres, said the way the twin's walkway gauge reads ("1.3 / 3 m"). Short enough for one line of a 1280 px card.
  { key: 'walkwayBlockedS', name: 'Walkway blocked', meaning: (_, d) => (!Number.isFinite(d?.inputs?.walkwayBlockedBelowClearM) ? 'in total' : Number.isFinite(d.inputs.walkwayWidthM) ? `under ${d.inputs.walkwayBlockedBelowClearM} of ${d.inputs.walkwayWidthM} m` : `under ${d.inputs.walkwayBlockedBelowClearM} m clear`), time: true, less: true, chart: 'Walkway blocked so far' },
  { key: 'avgPayWaitS', name: 'Checkout wait', meaning: () => 'average per shopper', time: true, less: true, chart: 'Average checkout wait so far' },
  { key: 'avgFitWaitS', name: 'Fitting-room wait', meaning: () => 'average per shopper', time: true, less: true, chart: 'Average fitting-room wait so far' },
  { key: 'served', name: 'Shoppers served', meaning: (min) => `in ${min} minutes`, time: false, less: false, chart: 'Shoppers served so far' },
]

const fmt = (v, time) => (time ? mmss(v) : String(Math.round(v)))
/** Time into the run, in a form that cannot be read as a clock time: "10m 32s". */
function intoRun(sec) {
  const t = Math.round(sec)
  return `${Math.floor(t / 60)}m ${t % 60}s`
}

/** How late a manager acts, in words: "2 minutes late". */
function lateBy(s) {
  return s % 60 === 0 ? `${s / 60} minute${s === 60 ? '' : 's'} late` : `${s} s late`
}

/** The twin's verdict (Scoreboard.tsx): whole seconds or whole people, level when they round the same. */
function verdictOf(base, omni, less) {
  const b = Math.round(base)
  const o = Math.round(omni)
  if (b === o) return 'level'
  return (less ? o < b : o > b) ? 'better' : 'worse'
}

/** The change in words: "77% less", "16% more", "8% fewer"; a difference where a percentage means nothing. */
function changeWords(m, base, omni) {
  if (verdictOf(base, omni, m.less) === 'level') return 'the same'
  const down = omni < base
  const word = down ? (m.time ? 'less' : 'fewer') : 'more'
  // From the whole numbers the cards print (the twin's changePct), so a calculator agrees with the page.
  const b = Math.round(base)
  const pct = b > 0 ? Math.round((Math.abs(Math.round(omni) - b) / b) * 100) : 0
  return pct > 0 ? `${pct}% ${word}` : `${fmt(Math.abs(omni - base), m.time)} ${word}`
}

/* ---------------------------------------------------------------- one tooltip for the page */

const tip = h('div', { class: 'db-tip', role: 'tooltip', id: 'db-tip' })
let tipOwner = null
function showTip(owner, rows, anchor) {
  tipOwner = owner
  tip.replaceChildren(...rows)
  tip.dataset.on = '1'
  const tw = tip.offsetWidth
  const th = tip.offsetHeight
  const vw = document.documentElement.clientWidth
  const left = Math.max(8, Math.min(vw - tw - 8, anchor.x - tw / 2))
  let top = anchor.below ? anchor.y + 10 : anchor.y - th - 12
  if (top < 8) top = anchor.y + 22
  tip.style.left = `${Math.round(left + window.scrollX)}px`
  tip.style.top = `${Math.round(top + window.scrollY)}px`
}
function hideTip(owner) {
  if (owner && tipOwner !== owner) return
  tipOwner = null
  tip.dataset.on = '0'
}
const tipRow = (arm, value, name) => h('div', { class: 'db-tip__row' },
  h('span', { class: `db-swatch db-swatch--${arm}`, 'aria-hidden': 'true' }),
  h('span', { class: 'db-tip__val', text: value }),
  h('span', { class: 'db-tip__name', text: name }))

/* ---------------------------------------------------------------- the sentence and the line held the same */

function answer(d) {
  const min = Math.round(d.durationS / 60)
  const m = (key) => MEASURES.find((x) => x.key === key)
  const pair = (key) => [d.run.baseline.metrics[key], d.run.omniflow.metrics[key]]
  const words = ([wb, wo], [sb, so]) => {
    const walk = wb === 0 && wo === 0 ? 'the walkway was never blocked'
      : verdictOf(wb, wo, true) === 'level' ? 'the walkway was blocked for as long'
        : `the walkway was blocked ${changeWords(m('walkwayBlockedS'), wb, wo)}`
    const served = verdictOf(sb, so, false) === 'level' ? 'as many shoppers were served' : `${changeWords(m('served'), sb, so)} shoppers were served`
    return `${walk} and ${served}`
  }
  // The sentence leads with the medians of the repeat runs, so no single run can be taken for the result. The run the
  // cards and the store twin show comes second, under it: on run 7 the served figure is above the median.
  const typ = (key) => [d.days.baseline[key]?.median, d.days.omniflow[key]?.median]
  const known = [...typ('walkwayBlockedS'), ...typ('served')].every(Number.isFinite)
  const n = d.days.perSeed.length
  const thisRun = words(pair('walkwayBlockedS'), pair('served'))
  $('answer').replaceChildren(
    h('span', { class: 'db-answer__lead', text: 'OmniFlow spots crowding and tells staff what to do. ' }),
    h('span', { text: known
      ? `Across ${n} simulated ${min}-minute festive sale surges, ${words(typ('walkwayBlockedS'), typ('served'))} (medians).`
      : `In a simulated ${min}-minute festive sale surge, ${thisRun}.` }))
  $('figs-h').textContent = known ? `Medians of ${n} simulated runs` : 'This run'
  // What the comparison is against, and the fairer one beside it: a manager who does the same things, late (the rows
  // of the problem card, which this links to).
  const late = d.late?.levels?.find((l) => l.delayS === 120) ?? d.late?.levels?.[0]
  // Against that manager the saving is smaller than the headline's, and it is printed here, on the first screen,
  // worked from the two medians as the page shows them (whole seconds).
  const lateLess = late ? Math.round((1 - Math.round(typ('walkwayBlockedS')[1]) / Math.round(late.median.walkwayBlockedS)) * 100) : null
  // The late rows are the same alerts and actions, acted on later: said so, they are not a store without OmniFlow.
  const lateSay = !late ? null : lateLess > 0
    ? `Against the same advice acted on ${lateBy(late.delayS)} (${mmss(late.median.walkwayBlockedS)}): ${lateLess}% less.`
    : `A manager ${lateBy(late.delayS)}: ${mmss(late.median.walkwayBlockedS)} blocked.`
  $('typical').replaceChildren(...(known ? [
    'One dot a run. Without OmniFlow: the same staff, nobody redirected. ',
    late ? h('a', { class: 'db-typical__late', id: 'typical-late', href: '#ev-problem', 'data-late-less-pct': lateLess, text: lateSay }) : null,
  ].filter(Boolean) : []))
  $('run-tag').textContent = known ? `Charted run: one of the ${n}` : 'This run'
}

/* ---------------------------------------------------------------- the evidence: three proof chips, three cards */

/** Seconds as the engine steps them (quarter seconds), without trailing zeros: 0.75, 3, 9.75. */
const secs = (v) => String(Number(v.toFixed(2)))
/** Bytes in decimal units, three figures: 2.88 MB, 2.25 GB. */
function bytes(n) {
  const [div, unit] = n >= 1e9 ? [1e9, 'GB'] : n >= 1e6 ? [1e6, 'MB'] : n >= 1e3 ? [1e3, 'kB'] : [1, 'B']
  return `${Number((n / div).toPrecision(3))} ${unit}`
}
const oneDp = (v) => (Math.round(v * 10) / 10).toFixed(1)
/** The camera test's class names as people write them: RFDETRNano is RF-DETR Nano, ByteTrackTracker is ByteTrack. */
const detectorName = (c) => c.detector.name.replace(/^RFDETR/, 'RF-DETR ').trim()
const trackerName = (c) => c.tracker.name.replace(/Tracker$/, '')

/** The two zones of the camera test, quiet first, named by how many people the labels put in each. */
function cameraZones(c) {
  return Object.entries(c.zones)
    .map(([id, z]) => ({ id, ...z, inView: z.labelledPersonFrames / c.frames }))
    .sort((a, b) => a.inView - b.inView)
    .map((z, i, all) => ({ ...z, name: all.length === 2 ? (i === 0 ? 'Quiet zone' : 'Busy zone') : `Zone ${z.id}`, weak: i === all.length - 1 }))
}

const linkMain = (d) => d.links.profiles.find((l) => l.id === d.links.main)

const PROV = {
  measured: () => s('svg', { class: 'of-measuredmark', viewBox: '0 0 10 10', 'aria-hidden': 'true', focusable: 'false' }, s('circle', { cx: 5, cy: 5, r: 4 })),
  sim: () => s('svg', { class: 'of-simmark', viewBox: '0 0 10 10', 'aria-hidden': 'true', focusable: 'false' }, s('circle', { cx: 5, cy: 5, r: 3.6 })),
}
const DOWN = () => s('svg', { class: 'of-ico db-chip__go', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, s('path', { d: 'M12 5v14' }), s('path', { d: 'm19 12-7 7-7-7' }))

/** Seconds as a person says them: "48 s" under two minutes, "2m 5s" above. */
const dur = (v) => (Math.round(v) < 120 ? `${Math.round(v)} s` : intoRun(v))

/** One chip per card of the evidence, in the scoring sheet's order, each a link to its card below. */
function proofChips(d) {
  const chips = []
  const chip = (href, tag, prov, text, more) => h('a', { class: `db-chip db-chip--${prov}`, id: `chip-${href.slice(4)}`, href, 'aria-label': `${tag}, ${more}: ${text}. Go to the evidence` },
    h('span', { class: `db-chip__tag ev-tag ev-tag--${prov}`, text: tag }),
    h('span', { class: 'db-chip__text', text }),
    DOWN())
  // Short enough for the five to share one row on a 1280 px projector: the row they would wrap to is the chart's.
  chips.push(chip('#ev-problem', 'Problem', 'sim', 'Queue in the walkway', 'who it hurts and why'))
  // No figure on the camera chip: its card has two zones, one strong and one weak, and a chip can carry only one.
  // Says how much footage: one public clip, not a store.
  if (d.camera) chips.push(chip('#ev-ai', 'AI', 'measured', 'One public clip', 'camera model against hand labels'))
  if (d.links) {
    const a = linkMain(d)
    const run = d.trial?.runs.find((r) => r.network === '5g-reported') ?? d.trial?.runs[0]
    // Says what is measured and what is not: a run the sender declared as 5G, else the run there is and that 5G is
    // pending, else that the link is simulated (the dashed tag alone let a simulated figure read as measured). The
    // published 5G datasets are other people's measurements: they never make this chip a measured one.
    const [prov, text] = !run ? ['sim', `Counts at most ${secs(a.ageS.worst)} s old`]
      : run.network === '5g-reported' ? ['measured', `${run.acknowledged} counts on a handset`]
        : ['plain', `${/wi-?fi/i.test(run.label ?? '') ? 'Wi-Fi' : 'Relay'} measured, 5G simulated`]
    chips.push(chip('#ev-link', a.label, prov, text, 'link evidence'))
  }
  // The one response-time figure: problem start to action in effect, the median over every alert of the repeat runs.
  const total = d.ledger?.steps.find((x) => x.id === 'total')
  chips.push(chip('#ev-demo', 'Prototype', 'sim', total ? `${dur(total.medianS)} to act, simulated` : 'Alert to action', 'simulated median'))
  chips.push(chip('#ev-benefit', 'Benefit', 'sim', `Same ${d.inputs.staff} staff`, 'simulated'))
  $('proof').replaceChildren(...chips)
}

/**
 * A flow as boxes and arrows, drawn twice: across for a wide screen, down for a phone (dashboard.css shows one).
 * Under each arrow, the recorded figures for that hop, a line each; the first line is the lead figure.
 */
function flowStrip(label, nodes, edges) {
  const lines = Math.max(0, ...edges.map((e) => e.length))
  const box = (x, y, w, bh, n, across) => [
    s('rect', { class: 'ev-flow__box', x, y, width: w, height: bh, rx: 10 }),
    across
      ? s('text', { class: 'ev-flow__name', x: x + w / 2, y: y + bh / 2 + (n.sub ? -8 : 0), 'text-anchor': 'middle', 'dominant-baseline': 'central', text: n.name })
      : s('text', { class: 'ev-flow__name', x: x + 14, y: y + bh / 2, 'dominant-baseline': 'central' },
        s('tspan', { text: n.name }), n.sub ? s('tspan', { class: 'ev-flow__sub', text: `  ${n.sub}` }) : null),
    across && n.sub ? s('text', { class: 'ev-flow__sub', x: x + w / 2, y: y + bh / 2 + 12, 'text-anchor': 'middle', 'dominant-baseline': 'central', text: n.sub }) : null,
  ]
  const head = (x, y, dir) => s('path', { class: 'ev-flow__head', d: dir === 'r' ? `M${x - 7} ${y - 5}L${x} ${y}L${x - 7} ${y + 5}` : `M${x - 5} ${y - 7}L${x} ${y}L${x + 5} ${y - 7}` })
  const fig = (x, y, t, k, anchor) => s('text', { class: k === 0 ? 'ev-flow__fig is-lead' : 'ev-flow__fig', x, y, 'text-anchor': anchor, text: t })
  // Across: a box a step, 200 apart, the figures centred under the arrow they belong to.
  const pitch = 200
  const w = 166
  const bh = 58
  const W = pitch * (nodes.length - 1) + w
  const H = bh + 16 + lines * 20 + 4
  const g = []
  nodes.forEach((n, i) => g.push(box(i * pitch, 1, w, bh, n, true)))
  edges.forEach((e, i) => {
    const x1 = i * pitch + w + 3
    const x2 = (i + 1) * pitch - 3
    g.push(s('line', { class: 'ev-flow__arrow', x1, x2, y1: 1 + bh / 2, y2: 1 + bh / 2 }), head(x2, 1 + bh / 2, 'r'))
    e.forEach((t, k) => g.push(fig((x1 + x2) / 2, bh + 20 + k * 20, t, k, 'middle')))
  })
  const across = s('svg', { class: 'ev-flow ev-flow--across', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label }, g)
  across.style.maxWidth = `${Math.round(W * 1.15)}px`
  // Down: full-width boxes, the arrow on the left, the figures beside it. Narrow enough that a 360 px phone draws
  // it near full size: the smallest text here is 14 units, and it stays above 13 px there.
  const V = 310
  const vb = 44
  const gap = (e) => Math.max(34, e.length * 20 + 10)
  const v = []
  let y = 1
  nodes.forEach((n, i) => {
    v.push(box(1, y, V - 2, vb, n, false))
    y += vb
    const e = edges[i]
    if (!e) return
    const gh = gap(e)
    v.push(s('line', { class: 'ev-flow__arrow', x1: 28, x2: 28, y1: y + 3, y2: y + gh - 3 }), head(28, y + gh - 3, 'd'))
    e.forEach((t, k) => v.push(fig(48, y + gh / 2 - ((e.length - 1) * 20) / 2 + k * 20 + 5, t, k, 'start')))
    y += gh
  })
  const down = s('svg', { class: 'ev-flow ev-flow--down', viewBox: `0 0 ${V} ${y + 1}`, role: 'img', 'aria-label': label }, v)
  return h('div', { class: 'ev-flowwrap' }, across, down)
}

/** A tooltip on an evidence row, by pointer and by keyboard focus: the extra figures the row does not print. */
function rowTip(el, lines) {
  const show = () => {
    const r = el.getBoundingClientRect()
    showTip(el, lines.map((l, i) => h('div', { class: i === 0 ? 'db-tip__head' : 'db-tip__line', text: l })), { x: r.left + Math.min(r.width / 2, 160), y: r.top })
  }
  el.addEventListener('pointerenter', show)
  el.addEventListener('pointerleave', () => { if (document.activeElement !== el) hideTip(el) })
  el.addEventListener('focus', show)
  el.addEventListener('blur', () => hideTip(el))
  return el
}

/** A bar drawn to scale on its own track: 4 px round end, square at the baseline. */
const bar = (share, cls) => {
  const fill = h('span', { class: `ev-bar__fill${cls ? ` ${cls}` : ''}` })
  fill.style.width = `${Math.max(0, Math.min(1, share)) * 100}%`
  return h('span', { class: 'ev-bar__track', 'aria-hidden': 'true' }, fill)
}

/** Which way a zone's count is off, in people a frame: the model's person-frames against the labels'. */
function overUnder(z, frames) {
  const diff = (z.predictedPersonFrames - z.labelledPersonFrames) / frames
  return `counts ${oneDp(Math.abs(diff))} ${diff >= 0 ? 'more' : 'fewer'} people a frame than the labels`
}

/**
 * The camera test's error, fed back into the simulation (surge.json `cameraError`): the repeat runs again with every
 * simulated camera count scaled by the error each zone of the test measured, and at half and double. One bar a
 * scale: the median walkway figure, against the median without OmniFlow as the full track.
 */
function errorRerun(d, zones) {
  const E = d.cameraError
  if (!E?.levels?.length || !(E.without?.median > 0)) return null
  const zoneOf = (l) => zones.find((z) => l.from === `camera.zones.${z.id}`)
  const pctOff = (k) => Math.round(Math.abs(k - 1) * 100)
  const name = (l) => (l.scale === 1 ? 'No added error' : l.scale === 0.5 ? 'Counts half' : l.scale === 2 ? 'Counts double' : `Counts ${pctOff(l.scale)}% ${l.scale < 1 ? 'low' : 'high'}`)
  const less = (v) => Math.round((1 - Math.round(v) / Math.round(E.without.median)) * 100)
  const rows = E.levels.map((l) => {
    const z = zoneOf(l)
    const v = l.median.walkwayBlockedS
    return rowTip(h('div', {
      class: `ev-bar${z ? ' is-measured' : ''}`, role: 'listitem', tabindex: '0',
      'aria-label': `${name(l)}${z ? `, as measured in the ${z.name.toLowerCase()}` : ''}: walkway blocked ${mmss(v)}, ${less(v)}% less than without OmniFlow`,
    },
    // A measured scale says which zone it comes from; its person-frames, counted over labelled, are in the tooltip.
    h('span', { class: 'ev-bar__name' }, name(l), z ? h('span', { class: 'ev-bar__src', text: `as in the ${z.name.toLowerCase()}` }) : null),
    bar(v / E.without.median),
    h('span', { class: 'ev-bar__val', text: mmss(v) })),
    [`${name(l)}: every camera count × ${l.scale}`,
      z ? `As measured in the ${z.name.toLowerCase()}: ${z.predictedPersonFrames.toLocaleString('en')} person-frames counted, ${z.labelledPersonFrames.toLocaleString('en')} labelled` : null,
      `Walkway blocked ${mmss(v)}, median of ${E.seeds} runs: ${less(v)}% less than without`,
      `Better than without OmniFlow in ${l.walkwayBetter} of ${E.seeds} runs`,
      `Alerts raised, median: ${l.median.alertsRaised}`,
      l.walkwayAlert?.medianS == null ? null : `Walkway alert in ${l.walkwayAlert.runs} of ${E.seeds} runs, median ${intoRun(l.walkwayAlert.medianS)}`].filter(Boolean))
  })
  rows.push(h('div', { class: 'ev-bar is-base', role: 'listitem', 'aria-label': `Without OmniFlow: walkway blocked ${mmss(E.without.median)}` },
    h('span', { class: 'ev-bar__name', text: 'Without OmniFlow' }), bar(1, 'is-base'), h('span', { class: 'ev-bar__val', text: mmss(E.without.median) })))
  // The sentence is worked from the rows the camera test measured: the smallest and largest saving among them.
  const measured = E.levels.filter(zoneOf).map((l) => less(l.median.walkwayBlockedS))
  const [lo, hi] = [Math.min(...measured), Math.max(...measured)]
  // When the walkway alert comes at each scale is in the row's tooltip, not printed: the page keeps to its word limit.
  // What the re-run does with the clip's error: every count scaled by the zone's over- or under-count, nothing
  // more (not the frame-to-frame error the card prints above). Said so, with the worst row of the table beside it
  // when that row is not one of the measured ones.
  const worst = E.levels.reduce((a, b) => (b.median.walkwayBlockedS > a.median.walkwayBlockedS ? b : a))
  const atWorst = zoneOf(worst) ? '' : ` ${countsBy(worst.scale).replace(/^c/, 'C')}: ${less(worst.median.walkwayBlockedS)}% less.`
  const say = !measured.length ? null
    : lo <= 0 ? 'With counts scaled by the clip’s over- and under-count, OmniFlow no longer shortens the blocking.'
      : `Counts scaled by the clip’s over- and under-count: ${lo === hi ? `${lo}%` : `${lo}% to ${hi}%`} less blocking.${atWorst}`
  return h('div', { class: 'ev-rerun' },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--sim', text: 'Simulated' }), 'Re-run with the camera’s error'),
    h('div', { class: 'ev-bars ev-bars--rerun', role: 'list', 'aria-label': `Walkway blocked, median of ${E.seeds} runs, by camera count error` },
      h('p', { class: 'ev-bars__head', 'aria-hidden': 'true', text: `Walkway blocked, median of ${E.seeds} runs, min:sec` }),
      rows),
    say ? h('p', { class: 'ev-say', text: say }) : null)
}

/**
 * Space in the charted run (surge.json `space`): the most people each zone held at once against its capacity,
 * without OmniFlow and with, sampled as the recorder says; then the longest checkout queue.
 */
function spaceBlock(d) {
  const S = d.space
  if (!S) return null
  const m2 = (v) => oneDp(v)
  const zones = S.zones.map((z) => {
    const top = Math.max(z.capacity, z.baseline.peak, z.omniflow.peak)
    // The capacity is a mark on both tracks; past it the bar turns the worse colour.
    const row = (arm, name, cls) => {
      const p = z[arm].peak
      const b = bar(p / top, `${cls}${p > z.capacity ? ' is-over' : ''}`)
      const cap = h('span', { class: 'ev-bar__cap', 'aria-hidden': 'true' })
      cap.style.left = `${(z.capacity / top) * 100}%`
      b.append(cap)
      return h('div', { class: 'ev-bar', role: 'listitem', 'aria-label': `${z.name}, ${name}: peak ${p} people, capacity ${z.capacity}${Number.isFinite(z[arm].m2PerPerson) ? `, ${m2(z[arm].m2PerPerson)} m² a person` : ''}` },
        h('span', { class: 'ev-bar__name', text: name }), b, h('span', { class: 'ev-bar__val', text: String(p) }))
    }
    return h('div', {
      class: 'ev-zone', 'data-zone': z.id, 'data-capacity': z.capacity, 'data-base-peak': z.baseline.peak, 'data-omni-peak': z.omniflow.peak,
      'data-base-m2': z.baseline.m2PerPerson, 'data-omni-m2': z.omniflow.m2PerPerson,
    },
      h('p', { class: 'ev-zone__name', text: z.name }),
      h('div', { class: 'ev-bars', role: 'list' }, row('baseline', 'Without', 'is-base'), row('omniflow', 'With', '')),
      // Floor a person at the peak: the zone's area over the most people it held. Absent when the file has no area.
      [z.baseline.m2PerPerson, z.omniflow.m2PerPerson].every(Number.isFinite)
        ? h('p', { class: 'ev-zone__m2', 'aria-label': `${m2(z.baseline.m2PerPerson)} square metres a person without OmniFlow, ${m2(z.omniflow.m2PerPerson)} with`,
          text: `${m2(z.baseline.m2PerPerson)} → ${m2(z.omniflow.m2PerPerson)} m² each` }) : null)
  })
  const q = S.checkoutQueue
  const stat = (id, attrs, big, label) => h('div', { class: 'ev-stat', id, ...attrs },
    h('span', { class: 'ev-stat__big', text: big }), h('span', { class: 'ev-stat__label', text: label }))
  const pair = (k) => `${q.baseline[k]} and ${q.omniflow[k]}`
  return h('div', { class: 'ev-rerun ev-space', id: 'ev-problem-space' },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--sim', text: 'Simulated' }), 'Peak people per zone, charted run'),
    h('p', { class: 'ev-bars__head', text: 'The mark is capacity; floor a person, without → with' }),
    h('div', { class: 'ev-zones' }, zones),
    h('div', { class: 'ev-stats' },
      stat('ev-problem-queue', {
        'data-base-people': q.baseline.people, 'data-omni-people': q.omniflow.people, 'data-base-metres': q.baseline.metres, 'data-omni-metres': q.omniflow.metres,
      }, pair('people'), `longest checkout queue (${oneDp(q.baseline.metres)} and ${oneDp(q.omniflow.metres)} m)`),
      // The problem itself, as a head count: the most people standing in the walkway at once.
      [q.baseline.inWalkway, q.omniflow.inWalkway].every(Number.isFinite)
        ? stat('ev-problem-spill', { 'data-base-in-walkway': q.baseline.inWalkway, 'data-omni-in-walkway': q.omniflow.inWalkway },
          pair('inWalkway'), 'most queuing in the walkway at once') : null))
}

function cardProblem(d) {
  const min = Math.round(d.durationS / 60)
  const i = d.inputs
  const clear = Number.isFinite(i.walkwayBlockedBelowClearM) && Number.isFinite(i.walkwayWidthM)
    ? `, under ${i.walkwayBlockedBelowClearM} of ${i.walkwayWidthM} m clear` : ''
  const who = (name, text) => h('li', null, h('span', { class: 'ev-who__name', text: name }), h('span', { class: 'ev-who__text', text }))
  const late = lateRerun(d)
  fill($('ev-problem-body'),
    h('div', { class: 'ev-facts' },
      h('p', { class: 'ev-lead', text: `In a simulated ${min}-minute festive sale surge the checkout queue grows into the walkway${clear}.` }),
      // Who it hurts and why today falls short, said of the run without OmniFlow: the same store and staff, nobody
      // told and nobody redirected. What noticing late costs is the block beside this, not a claim made here.
      // Our reading of how a store runs today, not something observed in one: tagged so.
      h('p', { class: 'ev-sub', id: 'ev-problem-assumed' }, h('span', { class: 'ev-tag ev-tag--plain', text: 'Assumed' }), 'Not yet checked in a store'),
      h('ul', { class: 'ev-who', 'aria-label': 'Who it affects' },
        who('Shoppers', 'cannot get past the checkout line'),
        who('The manager', 'sees a spill only when someone is watching the CCTV'),
        who(`The ${i.staff} staff`, 'stay at their posts until someone tells them to move'))),
    late,
    spaceBlock(d))
}

/**
 * The sheet's three words as a strip: what the camera model analyses, what the supervisor predicts for the charted
 * alert (its forecast receipt, `run.actions[i].forecast`), and the action it recommends for each alert. How fast the
 * stand-in manager acted on that is the flow of the prototype card, not repeated here.
 */
function aiSteps(d) {
  const acts = d.run.actions.filter((a) => a.actionName)
  const pick = d.run.actions.find((a) => a.forecast && a.alert === d.ledger?.run?.alert) ?? d.run.actions.find((a) => a.forecast)
  const f = pick?.forecast
  const step = (name, prov, what, ...body) => h('li', { class: 'ev-step' },
    h('p', { class: 'ev-step__name' }, PROV[prov](), name),
    h('p', { class: 'ev-step__what', text: what }), ...body)
  const top = f ? Math.max(f.predictedEnd, f.noActionEnd, 1) : 1
  const fbar = (name, v, cls) => h('div', { class: 'ev-bar', role: 'listitem', 'aria-label': `${name}: ${v}` },
    h('span', { class: 'ev-bar__name', text: name }), bar(v / top, cls), h('span', { class: 'ev-bar__val', text: String(v) }))
  // What the two bars count, in the twin's own words for that alert (recorded with the forecast).
  const counted = f?.measure ? f.measure.toLowerCase() : 'the count'
  // A consistency check, not accuracy: the count the forecast gave for the end of its look-ahead against the count
  // the same simulated run then reached, over every acted-on alert of the repeat runs (surge.json `forecast`). The
  // forecast is a copy of the same store with the same random draws, so it meets the same shoppers: the line says
  // accuracy is not measured, so nobody takes the figure for forecast skill or for a test in a store.
  const A = d.forecast
  const scored = A ? h('p', {
    class: 'ev-note', id: 'ev-ai-accuracy', 'data-n': A.n, 'data-within': A.within.count, 'data-tolerance': A.within.tolerance, 'data-median-abs-error': A.medianAbsError, 'data-horizon-s': A.horizonS,
    text: `Forecast accuracy not yet measured. Replayed on the same simulated shoppers, it ends within ${A.within.tolerance} people in ${A.within.count} of ${A.n} alerts.`,
  }) : null
  return h('div', { class: 'ev-aiflow' },
    h('ol', { class: 'ev-steps' },
      step('Analyses', 'measured', 'People per zone from camera video, tested on one public clip'),
      step('Predicts', 'sim', f ? `${pick.alert}: ${counted} ${mmss(f.spanS)} min ahead` : 'Where each alert’s count is heading',
        f ? h('div', { class: 'ev-bars', role: 'list', id: 'ev-ai-forecast', 'data-alert': pick.alert, 'data-span-s': f.spanS, 'data-predicted-end': f.predictedEnd, 'data-no-action-end': f.noActionEnd }, fbar('With the action', f.predictedEnd, ''), fbar('With none', f.noActionEnd, 'is-base')) : null, scored),
      // The actions alone: which alert each answered is the list beside the chart.
      step('Recommends', 'sim', 'An action per alert, charted run',
        acts.length ? h('ul', { class: 'ev-recs' }, acts.map((a) => h('li', { 'aria-label': `${a.alert}: ${a.actionName}` }, h('span', { class: 'ev-recs__act', text: a.actionName })))) : null)))
}

function cardAi(d) {
  const c = d.camera
  const zones = cameraZones(c)
  const sense = d.inputs.sensing
  const pct = (v) => `${Math.round(v * 100)}%`
  // The bar is the share of frames counted exactly; the weak zone also prints its mean error, the rest is in the tip.
  const rows = zones.map((z) => rowTip(h('div', {
    class: `ev-bar${z.weak ? ' is-weak' : ''}`, role: 'listitem', tabindex: '0',
    'aria-label': `${z.name}: ${z.exactFrames} of ${c.frames} frames counted exactly, mean error ${z.meanError.toFixed(2)} people`,
  },
  h('span', { class: 'ev-bar__name', text: z.name }),
  bar(z.exactFrames / c.frames, z.weak ? 'is-uncertain' : ''),
  h('span', { class: 'ev-bar__val', text: `${z.exactFrames} of ${c.frames}` }),
  z.weak ? h('span', { class: 'ev-bar__note', text: overUnder(z, c.frames) }) : null),
  [`${z.name}: ${oneDp(z.inView)} people in view on average`,
    `Counted exactly in ${z.exactFrames} of ${c.frames} frames`,
    `Mean error ${z.meanError.toFixed(2)} people a frame`,
    `Counted ${z.predictedPersonFrames.toLocaleString('en')} person-frames, labelled ${z.labelledPersonFrames.toLocaleString('en')}`]))
  // The crossings the test matched (2 of 2 on this clip) are not printed here: two people is too few to head a card.
  // The frame counts under the picture are the evidence; the crossings stay on the camera evidence page.
  // The picture is the test's own annotated frame: the camera's view beside the same view with the model's boxes.
  const boxKey = (classes, text) => h('span', { class: 'ev-shot__key' },
    classes.map((cls) => h('span', { class: `ev-shot__box ev-shot__box--${cls}`, 'aria-hidden': 'true' })), text)
  const shot = h('figure', { class: 'ev-shot' },
    h('img', {
      class: 'ev-shot__img', src: './camera-frame-243.png', width: 768, height: 288, decoding: 'async',
      alt: 'A corridor camera frame, and the same frame with a box round each person the model found.',
    }),
    // What the three colours of this frame are: four labelled people the model also boxed, and two it found beyond them.
    h('figcaption', { class: 'ev-shot__cap' },
      boxKey(['label'], 'Hand label'), boxKey(['near'], 'the model, same person'), boxKey(['far'], 'the model, no label')))
  const rerun = errorRerun(d, zones)
  fill($('ev-ai-body'),
    aiSteps(d),
    shot,
    h('div', { class: 'ev-facts' },
      h('p', { class: 'ev-spec', text: `${detectorName(c)} ${c.detector.version}, ${trackerName(c)} ${c.tracker.version}` }),
      h('div', { class: 'ev-bars', role: 'list', 'aria-label': 'Frames with the exact count, each zone' },
        h('p', { class: 'ev-bars__head', 'aria-hidden': 'true', text: 'Frames with the exact count, each zone' }),
        rows),
      h('p', { class: 'ev-say' },
        h('span', { class: 'ev-say__mark', 'aria-hidden': 'true' }),
        'Marked uncertain: check by eye before sending staff.'),
      // The walkway alert's two guards, the engine's own settings (surge.json `inputs`): design values, not validated ones.
      [d.inputs.walkwayAlertAfterS, d.inputs.staleAfterS].every(Number.isFinite)
        ? h('p', { class: 'ev-note', id: 'ev-ai-guards', 'data-alert-after-s': d.inputs.walkwayAlertAfterS, 'data-stale-after-s': d.inputs.staleAfterS,
          text: `Design values: alert at ${Number.isFinite(d.inputs.spillThreshold) ? `${Math.max(1, d.inputs.spillThreshold)}+` : 'people'} queuing in the walkway for ${d.inputs.walkwayAlertAfterS} s; counts over ${d.inputs.staleAfterS} s old hold advice back.` }) : null,
      // Without the re-run: how the simulation's own cameras count (src/sim/sense.ts), an assumed error on zone head
      // counts, not this model's measured one. With it, the re-run block says what the measured error does.
      rerun ? null : h('p', { class: 'ev-note', text: `In a store these counts raise the alerts.${sense ? ` The simulation assumes its own error: zone counts off by one in up to ${pct(sense.miscountCap)} of readings; queue and walkway readings exact.` : ''}` })),
    rerun,
    h('footer', { class: 'ev-foot' },
      h('span', { class: 'ev-credit', text: `Public footage: ${c.credit}` }),
      h('a', { class: 'ev-go', href: 'https://omniflow.m-naim.workers.dev/concourse/benchmark', text: 'Camera evidence' })))
}

function cardLink(d) {
  const L = d.links
  const main = linkMain(d)
  const o = L.outage
  // The name is all a row prints; where each profile's settings come from (the engine's own provenance words) is in
  // its tooltip and in one line under the table. The outage row keeps its note: it is what happened.
  const rows = L.profiles.map((p) => ({ name: p.label, note: null, p }))
  // The outage row gives way to the outage sweep under the table, which holds the same 10 s outage among longer ones.
  if (o && !L.outageSweep) {
    const delay = o.walkwayAlert && main.walkwayAlert ? Math.round(o.walkwayAlert.raisedS - main.walkwayAlert.raisedS) : null
    const alert = !o.walkwayAlert ? 'no walkway alert' : o.walkwayAlert.withheld ? 'alert withheld'
      : delay > 0 ? `walkway alert came ${delay} s later` : delay < 0 ? `walkway alert came ${-delay} s sooner` : 'walkway alert on time'
    rows.push({ name: `${main.label}, ${o.forS} s outage`, note: alert, p: o, outage: true })
  }
  const top = Math.max(5, Math.ceil(Math.max(...rows.map((r) => r.p.ageS.worst)) / 5) * 5)
  const ref = main.metrics.walkwayBlockedS
  const cams = L.cameras
  const hasVideo = Number.isFinite(cams) && L.profiles.every((p) => Number.isFinite(p.videoCameras))
  const age = (v) => v.toFixed(2)
  const body = rows.map((r) => {
    const v = r.p.metrics.walkwayBlockedS
    const verdict = verdictOf(ref, v, true)
    // Live video the uplink could carry, in cameras: none during the outage, by definition.
    const video = r.outage ? 0 : r.p.videoCameras
    const tr = h('tr', {
      class: r.outage ? 'is-outage' : null, tabindex: '0',
      'aria-label': `${r.name}${r.note ? ` (${r.note})` : ''}: counts at most ${secs(r.p.ageS.worst)} seconds old${hasVideo ? `, live video from ${video} of ${cams} cameras` : ''}, walkway blocked ${mmss(v)}`,
    },
    h('th', { scope: 'row' }, h('span', { class: 'ev-links__name', text: r.name }), r.note ? h('span', { class: 'ev-links__note', text: r.note }) : null),
    h('td', { class: 'ev-links__age' }, h('span', { class: 'ev-bar' }, bar(r.p.ageS.worst / top, r.outage ? 'is-uncertain' : ''), h('span', { class: 'ev-bar__val', text: age(r.p.ageS.worst) }))),
    hasVideo ? h('td', { class: `ev-links__video${video === 0 ? ' is-none' : ''}`, text: video === 0 ? 'none' : `${video} of ${cams}` }) : null,
    h('td', { class: `ev-links__walk is-${r.outage || verdict === 'worse' ? 'worse' : 'same'}` },
      verdict === 'worse' ? pipMark('worse') : null, mmss(v)))
    return rowTip(tr, [
      r.outage ? `${r.name}, from ${intoRun(r.p.fromS)} into the run, back-fill ${secs(r.p.backfillS)} s` : `${r.name} (${r.p.provenance}): ${r.p.rttMs} ms round trip, ${r.p.jitterMs} ms jitter, ${r.p.lossPct}% loss, ${r.p.upMbps} Mbps up`,
      `Oldest count: typically ${secs(r.p.ageS.typical)} s, at worst ${secs(r.p.ageS.worst)} s`,
      `${r.p.messagesLost.toLocaleString('en')} of ${r.p.messagesSent.toLocaleString('en')} count messages lost`,
      r.p.floorChecks > 0 ? `Staff sent to look at the checkout ${r.p.floorChecks} time${r.p.floorChecks === 1 ? '' : 's'} (no room for live video)` : null,
      r.p.walkwayAlert ? `Walkway alert at ${intoRun(r.p.walkwayAlert.raisedS)}` : 'No walkway alert',
    ].filter(Boolean))
  })
  // Says plainly whether the link changes the run: either walkway results match within 1 s, or links without live
  // video (0 of 5 cameras) force a physical staff floor check before acting and add real blocked walkway time.
  const spread = Math.max(...L.profiles.map((p) => Math.abs(Math.round(p.metrics.walkwayBlockedS) - Math.round(ref))))
  const across = spread === 0 ? 'Same walkway result on every link' : spread <= 1 ? `Walkway within ${spread} s across links` : `Model's assumption: with no room for live video (0 of ${cams} cameras), staff walk over to check before anyone acts, which adds up to ${spread} s of blocked walkway`
  const cost = o && !L.outageSweep ? Math.round(o.metrics.walkwayBlockedS) - Math.round(ref) : null
  // Where the links do differ: the counts fit all of them, live video for a look at an uncertain zone does not.
  const short = hasVideo && L.profiles.some((p) => p.videoCameras < cams)
  // What the fastest link is for, in the engine's own terms: an uncertain count is checked by eye on live video, or
  // someone is sent to look (the twin's "Verify on floor").
  const all = hasVideo ? L.profiles.filter((p) => p.videoCameras >= cams).map((p) => p.label) : []
  // Said outright, so nobody has to find it in the table: here the faster link buys live video, not a shorter
  // blockage. Only when the table bears it out (the walkway figures within a second of each other).
  const adds = short && all.length && spread <= 1 ? ` What ${all.join(' and ')} ${all.length === 1 ? 'adds' : 'add'} is live video.` : ''
  const say = cost === null ? `${across}.${adds}` : cost > 0 ? `${across}; the ${o.forS} s outage cost ${cost} s.${adds}` : `${across}, the ${o.forS} s outage included.${adds}`
  // With the flow above the table carrying the video figures, the line is needed only when no link has room for all.
  const videoSay = !short || all.length ? null : 'The alerts work on every link; none carries live video from every camera.'
  const sub = (prov, word, text) => h('p', { class: 'ev-sub' }, h('span', { class: `ev-tag ev-tag--${prov}`, text: word }), text)
  const both = (long, short) => [h('span', { class: 'ev-long', text: long }), h('span', { class: 'ev-short', 'aria-hidden': 'true', text: short })]
  const simulated = h('div', { class: 'ev-block' },
    // Every link's delay, loss and uplink is an assumption or a throttling preset (its `provenance`, in the row's
    // tip): none was measured, said beside the tag.
    sub('sim', 'Simulated', 'Same run, each link, settings not measured'),
    h('table', { class: 'ev-links' },
      h('thead', null, h('tr', null,
        h('td'),
        // A phone has room for one or two words a column (dashboard.css swaps the spans).
        h('th', { scope: 'col', class: 'ev-links__age' }, both('Slowest count, seconds late', 'Slowest count, s')),
        hasVideo ? h('th', { scope: 'col', class: 'ev-links__video' }, both('Live video, cameras', 'Live video')) : null,
        h('th', { scope: 'col', class: 'ev-links__walk' }, both('Walkway blocked', 'Blocked')))),
      h('tbody', null, body)),
    h('p', { class: 'ev-say' }, videoSay ? `${videoSay} ${say}` : say))
  const body2 = $('ev-link-body')
  body2.classList.toggle('is-solo', !d.trial)
  // Said on this card whatever else loaded, until a run in trial.json was sent from a phone that reported 5G: neither
  // the published datasets nor the simulated link is that test.
  const onFiveG = d.trial?.runs.some((r) => r.network === '5g-reported')
  fill(body2,
    linkFlow(d),
    d.fiveG ? measuredFiveG(d) : null,
    d.fiveG ? traceReplayStrip(d.fiveG) : null,
    d.trial ? measuredRelay(d.trial, d.inputs.walkwayAlertAfterS) : null,
    simulated,
    outageSweep(d),
    onFiveG ? null : h('p', { class: 'ev-pending ev-span', id: 'ev-link-pending', text: 'A phone on a 5G network: not yet tested.' }),
    h('footer', { class: 'ev-foot' },
      h('a', { class: 'ev-go', href: 'https://omniflow.m-naim.workers.dev/trial/', text: 'Mobile trial' })))
}

/**
 * Three published 5G measurements (public/dashboard/5g-dataset.json, scripts/analyze-5g-dataset.mjs): the Ookla
 * H1 2026 medians for U Mobile 5G in Malaysia, the IFIP Networking 2024 year-long uplink study, and the ACM SIGCOMM
 * 2022 mmWave walking traces. Other people's measurements, on other networks: the tag and the heading say so, each
 * card says where its figures were taken, and the simulated link's own figures stay an assumption beside them.
 */
function measuredFiveG(d) {
  const g = d.fiveG
  const my = g.malaysiaOoklaH12026
  const ifip = g.ifip2024UplinkStudy
  const sig = g.sigcomm2022Walking
  const main = linkMain(d)
  const card = (title, big, detail, cite, url, attrs) => h('div', { class: 'ev-5g__item', role: 'listitem', ...attrs },
    h('p', { class: 'ev-5g__head', text: title }),
    h('p', { class: 'ev-5g__big', text: big }),
    h('p', { class: 'ev-5g__detail', text: detail }),
    h('a', { class: 'ev-5g__cite', href: url, target: '_blank', rel: 'noopener noreferrer', text: cite }))
  return h('div', { class: 'ev-rerun ev-span ev-5g', id: 'ev-link-5g' },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--plain', text: 'Measured by others' }), 'Published 5G measurements, not taken on this prototype'),
    h('div', { class: 'ev-5g__grid', role: 'list', 'aria-label': 'Published 5G measurements by others' },
      card(
        my.operator,
        `${my.latencyMs} ms · ${oneDp(my.uploadMbps)} Mbps up`,
        // The simulated link beside it: its settings are the engine's assumption, and this is how close they sit.
        `${my.basis}, ${my.period}. Our simulated link assumes ${main.rttMs} ms, ${main.upMbps} Mbps up.`,
        `${my.source}, via ${my.reportedBy}`, my.url,
        { 'data-ookla-rtt-ms': my.latencyMs, 'data-ookla-up-mbps': my.uploadMbps },
      ),
      card(
        `Commercial 5G uplink, ${ifip.countries} countries`,
        `${ifip.fiveG.uplinkMbps.median} vs ${ifip.lte4G.uplinkMbps.median} Mbps 4G`,
        `Medians, ${ifip.fiveG.uplinkMbps.n.toLocaleString('en')} 5G records. ${ifip.fiveG.meets5Cam10MbpsPct}% reached ${ifip.allCamerasMbps} Mbps up; ${ifip.lte4G.meets5Cam10MbpsPct}% on 4G.`,
        'IFIP Networking 2024', ifip.url,
        { 'data-ifip-5g-up': ifip.fiveG.uplinkMbps.median, 'data-ifip-5g-5cam-pct': ifip.fiveG.meets5Cam10MbpsPct },
      ),
      card(
        `Walking toward a ${sig.band} 5G cell`,
        `${sig.fiveG.rttMs.median} vs ${sig.lte4G.rttMs.median} ms 4G`,
        `Median of ${sig.fiveG.rttMs.n.toLocaleString('en')} pings. ${sig.band}, not mid-band.`,
        'ACM SIGCOMM 5G-MeMU 2022', sig.url,
        { 'data-sigcomm-5g-rtt': sig.fiveG.rttMs.median, 'data-sigcomm-5g-p90': sig.fiveG.rttMs.p90 },
      )))
}

/**
 * The SIGCOMM 2022 walking 5G and 4G LTE traces (measured by others, mmWave) replayed second by second inside the
 * store twin engine (30 min, seed 7; 5g-dataset.json `engineTraceReplay`). The strip says whose data it is, that the
 * traces are looped to fill the run, and that the result is simulated. No relay trial was run on these traces, so
 * none is shown.
 */
function traceReplayStrip(g) {
  const e = g.engineTraceReplay
  if (!e?.fiveG || !e?.lte4G) return null
  return h('div', { class: 'ev-rerun ev-span ev-trace', id: 'ev-link-trace', 'data-5g-blocked-s': e.fiveG.walkwayBlockedS },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--plain', text: 'Trace replay' }), 'Simulated store on the mmWave walking traces above, looped to 30 min'),
    h('p', {
      class: 'ev-say',
      text: `5G trace: ${e.fiveG.rttMs.median} ms round trip (p90 ${e.fiveG.rttMs.p90} ms), ${e.fiveG.uplinkMbps.median} Mbps up, walkway blocked ${mmss(e.fiveG.walkwayBlockedS)}. 4G trace: ${e.lte4G.rttMs.median} ms (p90 ${e.lte4G.rttMs.p90} ms), ${e.lte4G.uplinkMbps.median} Mbps up, blocked ${mmss(e.lte4G.walkwayBlockedS)}. Video from 5 cameras fits ${e.fiveG.all5CamsFitPct}% and ${e.lte4G.all5CamsFitPct}% of the time.`,
    }))
}

/**
 * How the counts travel, from camera to staff phone, with the link model's own figures under the arrows: what the
 * counts weighed, how old they got at worst, and the live video the uplink has room for.
 */
function linkFlow(d) {
  const L = d.links
  const main = linkMain(d)
  const min = Math.round(d.durationS / 60)
  const cams = L.cameras
  const video = [cams, L.videoMbpsPerCamera, main.upMbps].every(Number.isFinite)
  const weighed = Number.isFinite(main.bytesSent) ? [`${bytes(main.bytesSent)} of counts`] : []
  const nodes = [
    { name: Number.isFinite(cams) ? `${cams} cameras` : 'Cameras' },
    { name: 'Model on site', sub: 'counts only' },
    { name: `${main.label} uplink` },
    { name: 'Supervisor', sub: 'rules, forecast' },
    { name: 'Manager’s screen' },
    { name: 'Staff phones' },
  ]
  const edges = [
    [],
    weighed,
    [`counts at most ${secs(main.ageS.worst)} s old`, ...(video ? [`video ${cams} × ${L.videoMbpsPerCamera} Mbps`, `= ${cams * L.videoMbpsPerCamera} of ${main.upMbps} Mbps up`] : [])],
    [],
    [],
  ]
  const label = `${nodes.map((n) => n.name).join(', then ')}. ${weighed.join(' ')}; counts at most ${secs(main.ageS.worst)} seconds old${video ? `; live video ${cams * L.videoMbpsPerCamera} of ${main.upMbps} Mbps up` : ''}.`
  // Why mobile, why this link: both said of the simulation. The video is the link model's arithmetic (uplink over
  // the video one camera would send); what the other links have room for is the table's own column, below.
  const why = `Why mobile: alerts reach staff phones anywhere on the floor.${video && Number.isFinite(main.videoCameras)
    ? ` Why ${main.label}: its simulated uplink has room for live video from ${main.videoCameras} of ${cams} cameras, to check an uncertain count.` : ''}`
  return h('div', {
    class: 'ev-facts ev-span', id: 'ev-link-flow', 'data-cameras': cams, 'data-bytes-sent': main.bytesSent, 'data-worst-age-s': main.ageS.worst,
    'data-video-mbps': video ? cams * L.videoMbpsPerCamera : null, 'data-up-mbps': main.upMbps,
  },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--sim', text: 'Simulated' }), 'How the counts travel'),
    flowStrip(label, nodes, edges),
    h('p', { class: 'ev-say', id: 'ev-link-why', text: why }))
}

/**
 * Why timely: the charted run again with the link down for longer and longer, from just before the queue reaches
 * the walkway (surge.json `links.outageSweep`). One bar an outage, the walkway figure; the alert's time beside it.
 */
function outageSweep(d) {
  const S = d.links.outageSweep
  if (!S) return null
  const rows = [{ name: 'No outage', ...S.none, withheld: false }, ...S.levels.map((l) => ({ name: `Down ${l.forS} s`, ...l }))]
  const top = Math.max(1, ...rows.map((r) => r.walkwayBlockedS))
  // Beside each bar, when the action on the walkway alert took effect: the time that sets the bar. Not the alert's
  // own time: an alert raised from the last counts before the outage reads early, yet its advice is held back until
  // fresh counts return (`withheld`).
  // And why a longer outage is not always worse (`floorChecks`): on stale counts the only advice is to send someone
  // to look, and while that person is looking nobody is free to tidy the queue.
  const looks = (r) => (r.floorChecks > 0 ? `sent to look ${r.floorChecks} ${r.floorChecks === 1 ? 'time' : 'times'}` : null)
  const note = (r) => (!Number.isFinite(r.walkwayAlertS) ? ['no walkway alert', looks(r)]
    : [r.withheld ? 'advice held back' : null, looks(r), Number.isFinite(r.actionedS) ? `acted ${intoRun(r.actionedS)}` : 'never acted']).filter(Boolean).join(', ')
  return h('div', { class: 'ev-rerun', id: 'ev-link-sweep', 'data-from-s': S.fromS },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--sim', text: 'Simulated' }), `Link down from ${intoRun(S.fromS)}, just before the walkway alert`),
    h('div', { class: 'ev-bars ev-bars--wide', role: 'list', 'aria-label': 'Walkway blocked in the charted run, by how long the link is down' },
      h('p', { class: 'ev-bars__head', 'aria-hidden': 'true', text: 'Walkway blocked, charted run, min:sec' }),
      rows.map((r) => h('div', {
        class: 'ev-bar', role: 'listitem', 'aria-label': `${r.name}: walkway blocked ${mmss(r.walkwayBlockedS)}, ${note(r)}`,
        'data-for-s': r.forS ?? 0, 'data-blocked-s': r.walkwayBlockedS, 'data-alert-s': r.walkwayAlertS ?? '', 'data-actioned-s': r.actionedS ?? '', 'data-withheld': r.withheld ? 'true' : 'false', 'data-floor-checks': r.floorChecks ?? '',
      },
        h('span', { class: 'ev-bar__name', text: r.name }), bar(r.walkwayBlockedS / top, r === rows[0] ? '' : 'is-worse'),
        h('span', { class: 'ev-bar__val', text: mmss(r.walkwayBlockedS) }), h('span', { class: 'ev-bar__note', text: note(r) })))))
}

/** The measured block of the link card: each run of the live relay that scripts/measure-trial.mjs recorded. */
function measuredRelay(trial, storeAlertAfterS) {
  const ms = (v) => String(Number(v.toFixed(1)))
  const when = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const stat = (big, label) => h('div', { class: 'ev-stat', 'aria-hidden': 'true' },
    h('span', { class: 'ev-stat__big', text: big }), h('span', { class: 'ev-stat__label', text: label }))
  const runs = trial.runs.map((r) => {
    const fiveG = r.network === '5g-reported'
    const delivered = Number.isFinite(r.sent) ? `${r.acknowledged} of ${r.sent}` : String(r.acknowledged)
    // What the figure is: the relay raising the alert, which it does after its own set wait (measure-trial.mjs). Not
    // a display time. The store model's walkway rule waits longer: both said, or they read as one system with two rules.
    const store = Number.isFinite(storeAlertAfterS) ? `; the store model waits ${secs(storeAlertAfterS)} s` : ''
    const hold = Number.isFinite(r.alert?.holdS) ? `, its set wait${store}` : ''
    const alert = r.alert?.shownToViewer ? `Relay raised the alert after ${secs(r.alert.afterS)} s${hold}.` : null
    return h('div', {
      class: 'ev-run', role: 'listitem',
      'aria-label': `${r.label}${fiveG ? ', operator reports 5G' : ''}, ${when(r.date)}: ${delivered} counts delivered, median round trip ${ms(r.rttMs.median)} milliseconds, ${ms(r.rttMs.min)} to ${ms(r.rttMs.max)}. ${alert ?? ''}`,
    },
    h('p', { class: 'ev-run__name', 'aria-hidden': 'true' }, `${r.label}${fiveG ? ', operator reports 5G' : ''}`, h('span', { class: 'ev-run__when', text: when(r.date) })),
    stat(delivered, 'counts delivered'),
    stat(`${ms(r.rttMs.median)} ms`, `median round trip, ${ms(r.rttMs.min)} to ${ms(r.rttMs.max)} ms`),
    alert ? h('p', { class: 'ev-say', 'aria-hidden': 'true', text: alert }) : null)
  })
  // No run in the file was declared as 5G by its sender: the same counts through the twin's own 5G link model stand
  // in (trial.json `simulated`), under their own Simulated tag. The card's last line says what is still missing.
  const onFiveG = trial.runs.some((r) => r.network === '5g-reported')
  const sim = onFiveG ? null : (trial.simulated ?? []).find((r) => Number.isFinite(r.oneWayMs?.median) && Number.isFinite(r.sent) && Number.isFinite(r.delivered))
  const simBlock = sim ? [
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--sim', text: 'Simulated' }), `Same counts, ${sim.label.replace(/^Simulated /, '')} link model`),
    h('div', {
      class: 'ev-run', role: 'group', id: 'ev-link-simrun', 'data-sent': sim.sent, 'data-delivered': sim.delivered, 'data-one-way-ms': sim.oneWayMs.median,
      'aria-label': `Simulated, not measured: ${sim.delivered} of ${sim.sent} counts delivered, median one-way delay ${ms(sim.oneWayMs.median)} milliseconds.`,
    },
    // One figure, and its direction said: the measured figure above is a round trip, this is one way. That a link
    // model with no loss delivers every count is in the spoken label and the data attributes, not a figure of its own.
    stat(`${ms(sim.oneWayMs.median)} ms`, `median one-way delay, ${ms(sim.oneWayMs.min)} to ${ms(sim.oneWayMs.max)} ms`)),
  ] : []
  return h('div', { class: 'ev-block' },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--measured', text: 'Measured' }), 'Live relay'),
    h('div', { class: 'ev-runs', role: 'list' }, runs),
    ...simBlock)
}

/**
 * What the early warning is worth: the repeat runs again with the manager deciding on each alert a set time late.
 * One bar a delay, from acting on the alert down to never (the run without OmniFlow), which is the full track.
 */
function lateRerun(d) {
  const L = d.late
  const never = d.days?.baseline?.walkwayBlockedS?.median
  const prompt = d.days?.omniflow?.walkwayBlockedS?.median
  if (!L?.levels?.length || !(never > 0) || !Number.isFinite(prompt)) return null
  const less = (v) => Math.round((1 - Math.round(v) / Math.round(never)) * 100)
  const row = (name, v, lines) => rowTip(h('div', {
    class: 'ev-bar', role: 'listitem', tabindex: '0', 'aria-label': `${name}: walkway blocked ${mmss(v)}, ${less(v)}% less than without OmniFlow`,
  },
  h('span', { class: 'ev-bar__name', text: name }), bar(v / never), h('span', { class: 'ev-bar__val', text: mmss(v) })),
  [name, `Walkway blocked ${mmss(v)}, median of ${L.seeds} runs: ${less(v)}% less than without`, ...lines])
  const rows = [
    row('Acts on the alert', prompt, [`Shoppers served, median: ${Math.round(d.days.omniflow.served.median)}`]),
    ...L.levels.map((l) => row(`Acts ${lateBy(l.delayS)}`, l.median.walkwayBlockedS,
      [`Better than without OmniFlow in ${l.walkwayBetter} of ${L.seeds} runs`, `Shoppers served, median: ${Math.round(l.median.served)}`])),
    h('div', { class: 'ev-bar is-base', role: 'listitem', 'aria-label': `Never acts, without OmniFlow: walkway blocked ${mmss(never)}` },
      h('span', { class: 'ev-bar__name', text: 'Never: without OmniFlow' }), bar(1, 'is-base'), h('span', { class: 'ev-bar__val', text: mmss(never) })),
  ]
  // The cost of a minute, worked from the longest delay recorded. Said only when every later delay blocks longer.
  const steps = [prompt, ...L.levels.map((l) => l.median.walkwayBlockedS)]
  const rising = steps.every((v, i) => i === 0 || v > steps[i - 1])
  const last = L.levels[L.levels.length - 1]
  const perMin = (last.median.walkwayBlockedS - prompt) / (last.delayS / 60)
  const say = rising ? `Each minute late costs about ${mmss(perMin)} of blocked walkway.` : 'Same staff, same actions, started later.'
  return h('div', { class: 'ev-rerun ev-rerun--side', id: 'ev-problem-late' },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--sim', text: 'Simulated' }), 'Why noticing late falls short'),
    h('div', { class: 'ev-bars ev-bars--rerun', role: 'list', 'aria-label': `Walkway blocked, median of ${L.seeds} runs, by how late the manager acts` },
      h('p', { class: 'ev-bars__head', 'aria-hidden': 'true', text: `Walkway blocked, median of ${L.seeds} runs, min:sec` }),
      rows),
    h('p', { class: 'ev-say', text: say }))
}

/** A camera count scale in words: "counts half", "counts double", "counts 27% low". */
const countsBy = (k) => (k === 1 ? 'no added error' : k === 0.5 ? 'counts half' : k === 2 ? 'counts double' : `counts ${Math.round(Math.abs(k - 1) * 100)}% ${k < 1 ? 'low' : 'high'}`)

/**
 * The working prototype: the user flow with the time each step took across every alert of the repeat runs
 * (surge.json `ledger`), the engine's own verdicts on the actions, and the three re-runs where conditions change.
 */
function cardDemo(d) {
  const L = d.ledger
  const step = (id) => L?.steps.find((x) => x.id === id)
  const after = L ? (L.checkAfterS % 60 === 0 ? `${L.checkAfterS / 60} min` : `${L.checkAfterS} s`) : null
  const figs = (x) => (x ? [dur(x.medianS), dur(x.p90S)] : [])
  // The manager of the recorded runs is the engine's stand-in, who decides after a set few seconds: an input of the
  // simulation, said on the box so its arrow is not read as a measured reaction time.
  const nodes = [{ name: 'Problem starts' }, { name: 'Alert' }, { name: 'Manager decides', sub: 'stand-in' }, { name: 'Action in effect' }, { name: 'Checked' }]
  const edges = [figs(step('notice')), figs(step('decide')), figs(step('effect')), after ? [`${after} later`] : []]
  const total = step('total')
  const label = `${nodes.map((n) => n.name).join(', then ')}.${L ? ` Medians: ${['notice', 'decide', 'effect'].map((id) => dur(step(id).medianS)).join(', ')}; checked ${after} later.` : ''}`
  const stat = (big, text) => h('div', { class: 'ev-stat' }, h('span', { class: 'ev-stat__big', text: big }), h('span', { class: 'ev-stat__label', text }))
  // Each step's figures ride on the flow as data, for a probe to hold the page to surge.json.
  const flow = h('div', {
    class: 'ev-block ev-span', id: 'ev-demo-flow', 'data-alerts': L?.alerts, 'data-seeds': L?.seeds, 'data-check-after-s': L?.checkAfterS,
    ...Object.fromEntries(L ? L.steps.flatMap((x) => [[`data-${x.id}-median-s`, x.medianS], [`data-${x.id}-p90-s`, x.p90S]]) : []),
  },
    h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--sim', text: 'Simulated' }),
      L ? `User flow, ${L.alerts} alerts in ${L.seeds} runs: median, then slowest tenth` : 'User flow'),
    flowStrip(label, nodes, edges),
    // Alerts that cleared before anyone acted have no action to time: the count says so where it differs.
    // The step medians above are each taken on their own, so they need not add up to this one: said where they do
    // not, or it reads as a slip.
    total ? stat(dur(total.medianS), `problem to action, median${total.n === L.alerts ? '' : ` of the ${total.n} acted on`}; slowest tenth ${dur(total.p90S)}.${
      ['notice', 'decide', 'effect'].reduce((sum, id) => sum + Math.round(step(id).medianS), 0) === Math.round(total.medianS) ? '' : ' Step medians do not add up.'}`) : null)
  // The engine's own check of each action, two minutes on: worked or no change, by action.
  const V = L?.verdicts
  const verdicts = V && V.checked > 0 ? h('div', { class: 'ev-block', id: 'ev-demo-verdicts', 'data-checked': V.checked, 'data-worked': V.worked },
    stat(`${V.worked} of ${V.checked}`, 'checked alerts worked'),
    h('div', { class: 'ev-bars ev-bars--wide', role: 'list', 'aria-label': 'Worked, by action' },
      L.byAction.filter((a) => a.checked > 0).map((a) => h('div', { class: 'ev-bar', role: 'listitem', 'aria-label': `${a.action}: worked ${a.worked} of ${a.checked}`, 'data-action': a.action, 'data-checked': a.checked, 'data-worked': a.worked },
        h('span', { class: 'ev-bar__name', text: a.action }), bar(a.worked / a.checked), h('span', { class: 'ev-bar__val', text: `${a.worked} of ${a.checked}` }))))) : null
  // When conditions change: the worst case each re-run recorded, a link to its card.
  const jumps = []
  const E = d.cameraError
  if (d.camera && E?.levels?.length) {
    const w = E.levels.reduce((a, b) => (b.median.walkwayBlockedS > a.median.walkwayBlockedS ? b : a))
    jumps.push(['Camera counts wrong', '#ev-ai', w.median.walkwayBlockedS, `${countsBy(w.scale)}, median`])
  }
  if (d.links) {
    const sw = d.links.outageSweep?.levels
    const o = sw ? sw.reduce((a, b) => (b.walkwayBlockedS > a.walkwayBlockedS ? b : a)) : d.links.outage
    if (o) jumps.push(['Link drops', '#ev-link', o.walkwayBlockedS ?? o.metrics.walkwayBlockedS, `down ${o.forS} s, charted run`])
  }
  const late = d.late?.levels?.at(-1)
  if (late) jumps.push(['Manager late', '#ev-problem', late.median.walkwayBlockedS, `${lateBy(late.delayS)}, median`])
  const change = jumps.length ? h('div', { class: 'ev-block', id: 'ev-demo-change' },
    h('p', { class: 'ev-sub', text: 'When conditions change' }),
    h('p', { class: 'ev-bars__head', text: 'Walkway blocked under stress, min:sec' }),
    h('ul', { class: 'ev-jumps' }, jumps.map(([name, href, v, how]) => h('li', null,
      h('a', { class: 'ev-jump', href, 'data-blocked-s': v },
        h('span', { class: 'ev-jump__name' }, name, h('span', { class: 'ev-jump__how', text: how })),
        h('span', { class: 'ev-jump__val', text: mmss(v) }), DOWN()))))) : null
  fill($('ev-demo-body'), flow, verdicts, change)
}

function cardBenefit(d) {
  const base = d.run.baseline
  const omni = d.run.omniflow
  const main = d.links ? linkMain(d) : null
  const min = Math.round(d.durationS / 60)
  const hours = (v) => String(Number(v.toFixed(2)))
  // Three figures, each one number and its unit in words, named by what it is for: people, resource use, the
  // environment. No bars: the two runs are already drawn above.
  const stat = (cat, big, label, aria, tipLines) => {
    const el = h('div', { class: 'ev-stat', role: 'listitem', tabindex: tipLines ? '0' : null, 'aria-label': `${cat}: ${aria}` },
      h('span', { class: 'ev-stat__cat', 'aria-hidden': 'true', text: cat }),
      h('span', { class: 'ev-stat__big', 'aria-hidden': 'true', text: big }),
      h('span', { class: 'ev-stat__label', 'aria-hidden': 'true', text: label }))
    return tipLines ? rowTip(el, tipLines) : el
  }
  // The same figures as the cards: the medians of the repeat runs, or this run when there are none.
  const mid = (arm) => d.days?.[arm]?.served?.median
  const typical = Number.isFinite(mid('omniflow')) && Number.isFinite(mid('baseline'))
  const [so, sb] = typical ? [mid('omniflow'), mid('baseline')] : [omni.metrics.served, base.metrics.served]
  const more = Math.round(so) - Math.round(sb)
  const sameStaff = base.staffHours === omni.staffHours
  const kids = [
    stat('People', `${more > 0 ? '+' : ''}${more}`, `shoppers served in ${min} minutes${typical ? ', between simulated medians' : ', simulated'}`,
      `${Math.round(so)} shoppers served with OmniFlow, ${Math.round(sb)} without, in ${min} minutes${typical ? `, medians of ${d.days.perSeed.length} runs` : ''}`),
    stat('Resource use', String(d.inputs.staff), sameStaff ? `staff in both runs${Number.isFinite(d.links?.cameras) ? `; adds ${d.links.cameras} cameras, a computer and a mobile link` : ', same hours'}` : `staff: ${hours(omni.staffHours)} staff-hours with OmniFlow, ${hours(base.staffHours)} without`,
      `${d.inputs.staff} staff: ${hours(omni.staffHours)} staff-hours with OmniFlow, ${hours(base.staffHours)} without`,
      [`${hours(omni.staffHours)} staff-hours with OmniFlow`, `${hours(base.staffHours)} staff-hours without`]),
  ]
  if (main) {
    const counts = main.bytesSent
    const video = main.bytesVideoEquivalent
    const cams = Math.round((video * 8) / (d.durationS * d.links.videoMbpsPerCamera * 1e6))
    // The workings beside the figure: what the counts weighed, and what the same half hour of video would.
    kids.push(stat('Environment', `${Math.round(video / counts).toLocaleString('en')}×`, 'less data than video (estimate); energy not measured',
      `Counts sent ${bytes(counts)}, against ${bytes(video)} of video, an estimate: ${Math.round(video / counts)} times less`,
      [`${bytes(counts)} of counts: ${main.messagesSent.toLocaleString('en')} messages in ${min} minutes`,
        `${bytes(video)} of video, estimated: ${cams} cameras at ${d.links.videoMbpsPerCamera} Mbps each`]))
  }
  fill($('ev-benefit-body'),
    h('div', { class: 'ev-stats', role: 'list' }, kids),
    // A method, not a result: no store has run it.
    h('div', { class: 'ev-rerun ev-benefit-foot', id: 'ev-benefit-check' },
      h('div', { class: 'ev-benefit-col' },
        h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--plain', text: 'Not yet run' }), 'One way to check it'),
        h('p', { class: 'ev-say', text: 'Time walkway blockage on CCTV, forecast error and staff-hours over one festive weekend, alerts on against off.' })),
      // An idea, said as one. No figure: the survey behind it covers the whole wholesale and retail trade, not malls.
      h('div', { class: 'ev-benefit-col' },
        h('p', { class: 'ev-sub' }, h('span', { class: 'ev-tag ev-tag--plain', text: 'Untested idea' }), 'Building energy'),
        h('p', { class: 'ev-say', text: 'Space cooling is the largest electricity use in Peninsular Malaysia’s wholesale and retail trade (Energy Commission, 2016 data). The same zone counts could guide it.' }))))
}

function evidence(d) {
  $('ev-ai').hidden = !d.camera
  $('ev-link').hidden = !d.links
  cardProblem(d)
  if (d.camera) cardAi(d)
  if (d.links) cardLink(d)
  cardDemo(d)
  cardBenefit(d)
}

/** The button opens the twin 30 seconds before the walkway alert (the recorder's openAtS), and says where. */
function watch(d) {
  const at = d.run.openAtS
  if (!Number.isFinite(at)) return
  const url = new URL($('watch').href)
  url.searchParams.set('at', String(Math.round(at)))
  $('watch').href = url.href
  // The moment is an alert of the list, so the label names it by the title the twin shows for it (the twin does not
  // number its alerts, and the list above the button does); without a match it names the minute.
  const a = d.run.actions.find((x) => Math.abs(x.raisedS - at) <= 60 && x.raisedS >= at)
  $('watch-label').textContent = a ? `Watch “${a.alert}”` : `Watch this run from minute ${Math.floor(at / 60)}`
  if (a) $('watch').setAttribute('aria-label', `Watch the alert “${a.alert}” happen in the store twin`)
}

/* ---------------------------------------------------------------- the four cards, which are the measure switch */

const VERDICT_WORD = { better: 'better', level: 'tied', worse: 'worse' }
const pipMark = (v) => h('span', { class: `db-pipmark is-${v}`, 'aria-hidden': 'true' })

function card(d, m, k, onChoose) {
  const min = Math.round(d.durationS / 60)
  // The card's own figures are the medians of the repeat runs, the same set the sentence above uses; the run the
  // chart and the store twin play is one line under them. Without the repeat runs the card falls back to that run.
  const run = { base: d.run.baseline.metrics[m.key], omni: d.run.omniflow.metrics[m.key] }
  const mid = (arm) => d.days[arm]?.[m.key]?.median
  const typical = Number.isFinite(mid('omniflow')) && Number.isFinite(mid('baseline'))
  const base = typical ? mid('baseline') : run.base
  const omni = typical ? mid('omniflow') : run.omni
  const verdict = verdictOf(base, omni, m.less)
  const change = changeWords(m, base, omni)
  const meaning = m.time ? `${m.meaning(min, d)}, min:sec` : m.meaning(min, d)

  // The 30 other runs, one pip each, sorted: better, level, worse.
  const i = d.days.measures.indexOf(m.key)
  const n = d.days.perSeed.length
  const order = { better: 0, level: 1, worse: 2 }
  const runs = d.days.perSeed
    .map((r, j) => ({ run: j + 1, base: r.baseline[i], omni: r.omniflow[i], v: verdictOf(r.baseline[i], r.omniflow[i], m.less) }))
    .sort((a, b) => order[a.v] - order[b.v] || a.run - b.run)
  const count = { better: 0, level: 0, worse: 0 }
  for (const r of runs) count[r.v]++
  // Every card says it the same way: one pip a run.
  const head = count.better === n ? `Better in all ${n}` : `Better in ${count.better} of ${n}`
  const part = (v, text, cls) => h('span', { class: `db-count__part${cls ? ` ${cls}` : ''}` }, pipMark(v), text)
  const countParts = [
    part('better', `${head} runs`),
    count.level ? [', ', part('level', `${count.level} tied`)] : null,
    count.worse ? [', ', part('worse', `${count.worse} worse`, 'db-count__worse')] : null,
  ]
  // The run the chart and the twin play, so its figures can be found here and seen to be an ordinary run.
  const runLine = typical ? `Charted run: ${fmt(run.omni, m.time)} with, ${fmt(run.base, m.time)} without` : null
  const countText = `Better in ${count.better} of ${n} runs${count.level ? `, ${count.level} tied` : ''}${count.worse ? `, ${count.worse} worse` : ''}${runLine ? `. ${runLine}` : ''}`

  const pips = runs.map((r, j) => {
    const pip = h('span', {
      class: `db-pip is-${r.v}`, role: 'img', tabindex: j === 0 ? '0' : '-1', 'data-j': String(j),
      'aria-label': `Run ${r.run} of ${n}, ${VERDICT_WORD[r.v]}: ${fmt(r.omni, m.time)} with OmniFlow, ${fmt(r.base, m.time)} without`,
    }, h('span', { class: 'db-pip__mark' }))
    return pip
  })
  const pipRow = h('div', { class: 'db-pips', role: 'group', 'aria-label': `${n} repeat runs, one pip each. ${countText}` }, pips)
  const showPip = (j, how) => {
    const r = runs[j]
    const el = pips[j]
    for (const p of pips) p.classList.toggle('is-on', p === el)
    const rect = el.getBoundingClientRect()
    showTip(pipRow, [
      h('div', { class: 'db-tip__head' }, h('span', { text: `Run ${r.run} of ${n}` }), h('span', { class: `db-tip__verdict is-${r.v}`, text: VERDICT_WORD[r.v] })),
      tipRow('omni', fmt(r.omni, m.time), 'with OmniFlow'),
      tipRow('base', fmt(r.base, m.time), 'without'),
    ], { x: rect.left + rect.width / 2, y: rect.bottom, below: true })
    if (how === 'focus') for (const p of pips) p.tabIndex = p === el ? 0 : -1
  }
  const clearPip = () => { for (const p of pips) p.classList.remove('is-on'); hideTip(pipRow) }
  pipRow.addEventListener('pointermove', (e) => {
    const el = e.target.closest('.db-pip')
    if (el) showPip(Number(el.dataset.j), 'hover')
  })
  pipRow.addEventListener('pointerleave', () => { if (!pipRow.contains(document.activeElement)) clearPip() })
  pipRow.addEventListener('focusin', (e) => { const el = e.target.closest('.db-pip'); if (el) showPip(Number(el.dataset.j), 'focus') })
  pipRow.addEventListener('focusout', (e) => { if (!pipRow.contains(e.relatedTarget)) clearPip() })
  pipRow.addEventListener('keydown', (e) => {
    const j = Number(document.activeElement?.dataset?.j ?? 0)
    const half = Math.ceil(n / 2)
    const to = { ArrowLeft: j - 1, ArrowRight: j + 1, ArrowUp: j - half, ArrowDown: j + half, Home: 0, End: n - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    pips[Math.max(0, Math.min(n - 1, to))].focus()
  })

  const radio = h('button', {
    type: 'button', role: 'radio', class: 'db-fig__hit', 'aria-checked': 'false', tabindex: '-1', 'data-key': m.key,
    'aria-label': `${m.name}, ${meaning}${typical ? `, median of ${n} runs` : ''}: ${fmt(omni, m.time)} with OmniFlow, ${fmt(base, m.time)} without, ${change}. Show in the chart`,
    onclick: () => onChoose(m.key, false),
  })
  const el = h('article', { class: 'db-fig of-card', 'data-key': m.key },
    radio,
    h('header', { class: 'db-fig__head' },
      h('span', { class: 'db-fig__name', text: m.name }),
      h('span', { class: 'db-fig__meaning', text: meaning })),
    h('span', { class: `db-fig__chg is-${verdict}`, text: change }),
    h('div', { class: 'db-fig__vals' },
      h('span', { class: 'db-fig__arm db-fig__arm--omni' },
        h('span', { class: 'db-fig__big', text: fmt(omni, m.time) }),
        h('span', { class: 'db-fig__armname', text: 'with OmniFlow' })),
      h('span', { class: 'db-fig__arm db-fig__arm--base' },
        h('span', { class: 'db-fig__small', text: fmt(base, m.time) }),
        h('span', { class: 'db-fig__armname', text: 'without' }))),
    h('div', { class: 'db-fig__runs' },
      pipRow,
      h('p', { class: 'db-count', 'aria-hidden': 'true' }, countParts),
      runLine ? h('p', { class: 'db-median', 'aria-hidden': 'true', text: runLine }) : null))
  el.style.animationDelay = `${k * 60}ms`
  return { el, radio, m }
}

/* ---------------------------------------------------------------- the chart of the chosen measure */

/** A top of scale with room for the end labels, halved once for the middle line. */
function niceTop(v, time) {
  const tops = time ? [60, 90, 120, 180, 240, 300, 360, 480, 600, 720, 900, 1200, 1800] : [10, 20, 40, 60, 80, 100, 120, 160, 200, 240, 300, 400, 600, 800, 1000]
  return tops.find((t) => t >= v * 1.12) ?? Math.ceil((v * 1.12) / 100) * 100
}

function chart(d, onMark) {
  const plot = $('plot')
  const t = d.run.t
  const dur = d.durationS
  const actions = d.run.actions.filter((a) => a.action && a.actionedS !== null)
  let m = MEASURES[0]
  let geo = null
  let cross = null
  let intro = !still()
  const svgHost = h('div', { class: 'db-plot__svg' })
  const markHost = h('div', { class: 'db-plot__marks' })
  const live = h('div', { class: 'db-sr', 'aria-live': 'polite' })
  plot.replaceChildren(svgHost, markHost, live)
  plot.setAttribute('tabindex', '0')
  plot.setAttribute('role', 'group')
  plot.setAttribute('aria-roledescription', 'chart')

  // The action marks are made once and only moved on a redraw, so a resize never replays their entrance.
  const marks = actions.map((a, k) => {
    const b = h('button', { type: 'button', class: 'db-mark', 'data-k': String(k), 'aria-label': `Action ${k + 1}, ${intoRun(a.actionedS)} into the run: ${a.alert}, ${a.actionName}` },
      h('span', { class: 'db-mark__num', 'aria-hidden': 'true', text: String(k + 1) }))
    b.style.animationDelay = `${900 + k * 120}ms`
    b.addEventListener('pointerenter', () => onMark(k, 'hover'))
    b.addEventListener('pointerleave', () => onMark(null, 'hover'))
    b.addEventListener('focus', () => onMark(k, 'focus'))
    b.addEventListener('blur', () => onMark(null, 'focus'))
    b.addEventListener('click', () => onMark(k, 'tap'))
    b.addEventListener('pointermove', (e) => e.stopPropagation())
    return b
  })
  markHost.replaceChildren(...marks)
  if (intro) {
    plot.classList.add('is-intro')
    setTimeout(() => plot.classList.remove('is-intro'), 1800)
  }

  const at = (arr, time) => {
    const f = time / d.sampleS
    const i = Math.min(arr.length - 1, Math.floor(f))
    const j = Math.min(arr.length - 1, i + 1)
    return arr[i] + (arr[j] - arr[i]) * (f - i)
  }

  function draw(animate) {
    const W = plot.clientWidth
    const H = plot.clientHeight
    if (W < 10 || H < 10) return
    const base = d.run.baseline.series[m.key]
    const omni = d.run.omniflow.series[m.key]
    const max = niceTop(Math.max(...base, ...omni, 1), m.time)
    const narrow = W < 520
    const mg = { l: m.time ? (narrow ? 40 : 46) : (narrow ? 34 : 40), r: 6, t: 10, b: 50 }
    const pw = W - mg.l - mg.r
    const ph = H - mg.t - mg.b
    const x = (v) => mg.l + (v / dur) * pw
    const y = (v) => mg.t + ph - (v / max) * ph
    geo = { x, y, mg, pw, ph, W, H }
    const pts = (arr) => arr.map((v, i) => `${x(t[i]).toFixed(1)} ${y(v).toFixed(1)}`)
    const line = (arr) => `M${pts(arr).join('L')}`
    const under = (arr) => `${line(arr)}L${x(dur).toFixed(1)} ${y(0)}L${x(0)} ${y(0)}Z`
    const above = (arr) => `${line(arr)}L${x(dur).toFixed(1)} ${mg.t - 40}L${x(0)} ${mg.t - 40}Z`
    const g = []
    // Grid: 0, the middle, the top, each line labelled in the measure's own unit (the title names it).
    for (const v of [0, max / 2, max]) {
      g.push(s('line', { class: v === 0 ? 'db-ax__base' : 'db-ax__grid', x1: mg.l, x2: W - mg.r, y1: y(v), y2: y(v) }))
      g.push(s('text', { class: 'db-ax__label', x: mg.l - 8, y: y(v), 'text-anchor': 'end', 'dominant-baseline': 'central', text: fmt(v, m.time) }))
    }
    for (const mn of [0, 10, 20, 30]) {
      const xs = mn * 60
      if (xs > dur) continue
      g.push(s('text', { class: 'db-ax__label', x: x(xs), y: y(0) + 26, 'text-anchor': mn === 0 ? 'start' : xs === dur ? 'end' : 'middle', text: String(mn) }))
    }
    g.push(s('text', { class: 'db-ax__title', x: mg.l + pw / 2, y: H - 4, 'text-anchor': 'middle', text: 'minutes into the run' }))

    // The gap between the lines: blue where OmniFlow is ahead (the saving), red where it is behind.
    const better = m.less ? { hi: base, lo: omni } : { hi: omni, lo: base }
    g.push(s('defs', null,
      s('clipPath', { id: 'db-clip-good' }, s('path', { d: above(better.lo) })),
      s('clipPath', { id: 'db-clip-bad' }, s('path', { d: above(better.hi) }))))
    g.push(s('path', { class: 'db-gap db-gap--good', d: under(better.hi), 'clip-path': 'url(#db-clip-good)' }))
    g.push(s('path', { class: 'db-gap db-gap--bad', d: under(better.lo), 'clip-path': 'url(#db-clip-bad)' }))

    const baseLine = s('path', { class: 'db-line db-line--base', d: line(base) })
    const omniLine = s('path', { class: 'db-line db-line--omni', d: line(omni) })
    const xLine = s('line', { class: 'db-cross__line', y1: mg.t, y2: mg.t + ph })
    const dotBase = s('circle', { class: 'db-cross__dot db-cross__dot--base', r: 4.5 })
    const dotOmni = s('circle', { class: 'db-cross__dot db-cross__dot--omni', r: 4.5 })
    const crossG = s('g', { class: 'db-cross' }, xLine, dotBase, dotOmni)
    g.push(baseLine, crossG, omniLine)

    // Each line named at its right end with its end value: the card's own number.
    const ends = [
      { arm: 'base', name: 'Without OmniFlow', v: base[base.length - 1] },
      { arm: 'omni', name: 'With OmniFlow', v: omni[omni.length - 1] },
    ].map((e) => ({ ...e, y: y(e.v) }))
    const [hi, lo] = ends[0].y <= ends[1].y ? [ends[0], ends[1]] : [ends[1], ends[0]]
    hi.side = -1
    lo.side = 1
    hi.ly = hi.y - 9
    lo.ly = lo.y + 19
    if (lo.ly > y(0) - 4) { lo.side = -1; lo.ly = lo.y - 9; hi.ly = Math.min(hi.y - 9, lo.ly - 19) }
    for (const e of ends) {
      e.el = s('text', { class: `db-end db-end--${e.arm}`, x: W - mg.r, y: e.ly, 'text-anchor': 'end' },
        s('tspan', { class: 'db-end__name', text: `${e.name} ` }),
        s('tspan', { class: 'db-end__val', text: fmt(e.v, m.time) }))
      g.push(e.el)
    }

    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' }, g)
    svgHost.replaceChildren(svg)
    geo.cross = { g: crossG, xLine, dotBase, dotOmni }
    crossG.style.display = 'none'

    const spots = actions.map((a) => ({ x: x(a.actionedS), y: y(at(omni, a.actionedS)) }))
    marks.forEach((b, k) => {
      b.style.left = `${spots[k].x}px`
      b.style.top = `${spots[k].y}px`
    })
    // Each label sits beside its line's end and touches no line, no numbered mark and no other label: the first
    // place that is clear, of beside its own side of the line, the other side, then just above or below a mark.
    const R = 17
    const placed = []
    const clear = (bb) => {
      if (bb.y < mg.t - 4 || bb.y + bb.height > y(0) - 2) return false
      const from = Math.max(0, Math.floor(((bb.x - 4 - mg.l) / pw) * (t.length - 1)))
      for (const arr of [base, omni]) {
        for (let i = from; i < arr.length; i++) { const yy = y(arr[i]); if (yy > bb.y - 3 && yy < bb.y + bb.height + 3) return false }
      }
      if (spots.some((p) => p.x + R > bb.x && p.x - R < bb.x + bb.width && p.y + R > bb.y && p.y - R < bb.y + bb.height)) return false
      return !placed.some((o) => o.x < bb.x + bb.width && o.x + o.width > bb.x && o.y < bb.y + bb.height + 2 && o.y + o.height + 2 > bb.y)
    }
    const tryPlace = (e) => {
      e.el.setAttribute('y', 0)
      const b0 = e.el.getBBox()
      const from = Math.max(0, Math.floor(((b0.x - 4 - mg.l) / pw) * (t.length - 1)))
      const own = (e.arm === 'base' ? base : omni).slice(from)
      const above = (yl) => yl - 5 - (b0.y + b0.height)
      const below = (yl) => yl + 5 - b0.y
      const a = above(y(Math.max(...own)))
      const b = below(y(Math.min(...own)))
      const tries = [e.side < 0 ? a : b, e.side < 0 ? b : a, ...spots.flatMap((p) => [above(p.y - R), below(p.y + R)])]
      for (const ly of tries) {
        e.el.setAttribute('y', ly)
        if (clear(e.el.getBBox())) return true
      }
      e.el.setAttribute('y', tries[0])
      return false
    }
    for (const e of [hi, lo]) {
      // Where one line is too long to fit anywhere, the value goes under the name.
      if (!tryPlace(e)) {
        const [name, val] = e.el.children
        name.textContent = e.name
        val.setAttribute('x', W - mg.r)
        val.setAttribute('dy', '1.15em')
        tryPlace(e)
      }
      placed.push(e.el.getBBox())
    }

    if (animate && !still()) {
      for (const p of [baseLine, omniLine]) {
        const len = p.getTotalLength()
        p.style.strokeDasharray = `${len} ${len}`
        p.style.strokeDashoffset = String(len)
        p.getBoundingClientRect()
        p.classList.add('is-drawing')
        p.style.strokeDashoffset = '0'
      }
      svg.classList.add('is-fresh')
    }
    plot.setAttribute('aria-label', `${m.chart}, ${m.time ? 'min:sec, ' : ''}over ${Math.round(dur / 60)} minutes of this run, with and without OmniFlow. Arrow keys read each ${d.sampleS} seconds.`)
    if (cross !== null) showCross(cross, false)
  }

  function showCross(i, announce) {
    cross = Math.max(0, Math.min(t.length - 1, i))
    if (!geo) return
    const { x, y, cross: c } = geo
    const base = d.run.baseline.series[m.key][cross]
    const omni = d.run.omniflow.series[m.key][cross]
    const xs = x(t[cross])
    c.g.style.display = ''
    c.xLine.setAttribute('x1', xs); c.xLine.setAttribute('x2', xs)
    c.dotBase.setAttribute('cx', xs); c.dotBase.setAttribute('cy', y(base))
    c.dotOmni.setAttribute('cx', xs); c.dotOmni.setAttribute('cy', y(omni))
    const r = plot.getBoundingClientRect()
    showTip(plot, [
      h('div', { class: 'db-tip__head', text: `${intoRun(t[cross])} into the run` }),
      tipRow('omni', fmt(omni, m.time), 'with OmniFlow'),
      tipRow('base', fmt(base, m.time), 'without'),
    ], { x: r.left + xs, y: r.top + Math.min(y(base), y(omni)) })
    if (announce) live.textContent = `${intoRun(t[cross])} into the run: ${fmt(omni, m.time)} with OmniFlow, ${fmt(base, m.time)} without`
  }
  function hideCross() {
    cross = null
    if (geo) geo.cross.g.style.display = 'none'
    hideTip(plot)
  }

  plot.addEventListener('pointermove', (e) => {
    if (!geo) return
    const r = plot.getBoundingClientRect()
    const px = e.clientX - r.left
    if (px < geo.mg.l - 6 || px > geo.W - geo.mg.r + 6) { hideCross(); return }
    showCross(Math.round(((px - geo.mg.l) / geo.pw) * dur / d.sampleS), false)
  })
  plot.addEventListener('pointerleave', hideCross)
  plot.addEventListener('keydown', (e) => {
    if (e.target !== plot) return
    const n = t.length
    const step = { ArrowLeft: -1, ArrowRight: 1, PageDown: -6, PageUp: 6 }[e.key]
    if (step !== undefined) showCross((cross ?? n - 1) + step, true)
    else if (e.key === 'Home') showCross(0, true)
    else if (e.key === 'End') showCross(n - 1, true)
    else if (e.key === 'Escape') hideCross()
    else return
    e.preventDefault()
  })
  plot.addEventListener('focus', (e) => { if (e.target === plot) showCross(cross ?? t.length - 1, true) })
  plot.addEventListener('blur', (e) => { if (e.target === plot) hideCross() })

  let lastW = 0
  let lastH = 0
  new ResizeObserver(() => {
    if (plot.clientWidth === lastW && plot.clientHeight === lastH) return
    lastW = plot.clientWidth
    lastH = plot.clientHeight
    draw(false)
  }).observe(plot)
  return {
    set(key, animate) {
      m = MEASURES.find((x) => x.key === key) || MEASURES[0]
      $('chart-h').replaceChildren(...[h('span', { text: m.chart }), m.time ? h('span', { class: 'db-run__unit', text: ', min:sec' }) : null].filter(Boolean))
      draw(animate && !intro)
      intro = false
    },
    markRect(k) { return marks[k] ? marks[k].getBoundingClientRect() : null },
  }
}

/* ---------------------------------------------------------------- what OmniFlow did, as marks and as a list */

function actionTip(a, k) {
  return [
    h('div', { class: 'db-tip__head' }, h('span', { class: 'db-tip__num', text: String(k + 1) }), h('span', { text: `${intoRun(a.actionedS)} into the run` })),
    h('div', { class: 'db-tip__alert', text: a.alert }),
    // The rule that raised it, in the twin's own words for the alert card (surge.json `run.actions[i].ruleWords`).
    a.ruleWords ? h('div', { class: 'db-tip__line', text: a.ruleWords }) : null,
    h('div', { class: 'db-tip__act', text: a.actionName }),
  ].filter(Boolean)
}

function actionsList(d, onMark) {
  const actions = d.run.actions.filter((a) => a.action && a.actionedS !== null)
  $('acts').replaceChildren(...actions.map((a, k) => h('li', null,
    h('button', {
      type: 'button', class: 'db-act', 'data-k': String(k),
      'aria-label': `Action ${k + 1}, alert ${intoRun(a.raisedS)} into the run, in effect ${intoRun(a.actionedS)}: ${a.alert}, ${a.actionName}`,
      onpointerenter: () => onMark(k, 'hover'), onpointerleave: () => onMark(null, 'hover'),
      onfocus: () => onMark(k, 'focus'), onblur: () => onMark(null, 'focus'), onclick: () => onMark(k, 'tap'),
    },
    h('span', { class: 'db-act__num', 'aria-hidden': 'true', text: String(k + 1) }),
    h('span', { class: 'db-act__body' },
      // Both moments, as the twin's timeline marks both: when the alert was raised and when the action took effect.
      // A short screen has room for the two times only, in the same minutes and seconds (dashboard.css swaps the
      // spans); the list's title carries their key there, "alert → acted".
      h('span', { class: 'db-act__time' },
        h('span', { class: 'db-act__long', text: `Alert ${intoRun(a.raisedS)}, acted ${intoRun(a.actionedS)}` }),
        h('span', { class: 'db-act__short', 'aria-hidden': 'true', text: `${intoRun(a.raisedS)} → ${intoRun(a.actionedS)}` })),
      h('span', { class: 'db-act__alert', text: a.alert }),
      h('span', { class: 'db-act__name' }, h('span', { class: 'db-act__arrow', 'aria-hidden': 'true' }), a.actionName,
        // The engine's own check of the action, two minutes before against two after. When the arrival surge is still
        // climbing (peakAfter > peakBefore), say "Surge rising" so a pre-peak action is not misread as a failed one.
        a.outcome?.word ? h('span', {
          class: `db-act__result${a.outcome.improved ? ' is-worked' : ''}`,
          text: !a.outcome.improved && a.outcome.peakAfter > a.outcome.peakBefore ? 'Surge rising' : a.outcome.word,
        }) : null))))))
  return actions
}

/* ---------------------------------------------------------------- start */

function valid(d) {
  const n = d?.run?.t?.length
  const arm = (a) => a && a.metrics && MEASURES.every((m) => a.series?.[m.key]?.length === n && Number.isFinite(a.metrics[m.key]))
  // The evidence blocks are optional: a file without them loses their chip and card, not the page.
  if (d?.links && !(d.links.profiles?.some((l) => l.id === d.links.main) && d.links.profiles.every((l) => Number.isFinite(l.ageS?.worst)))) delete d.links
  if (d?.camera && !(d.camera.zones && Number.isFinite(d.camera.frames) && d.camera.detector && d.camera.tracker)) delete d.camera
  // The rubric blocks (docs/plans/2026-12-10-rubric-coverage.md, data contract): each goes whole when a figure it
  // cannot do without is missing, so a partial file loses a block and never prints a hole. What a block can do
  // without (one action's row, a zone's floor area, the walkway head count) drops out alone where it is drawn.
  const num = Number.isFinite
  const nums = (o, keys) => !!o && keys.every((k) => num(o[k]))
  const L = d?.ledger
  if (L && !(nums(L, ['seeds', 'alerts', 'checkAfterS']) && Array.isArray(L.steps)
    && ['notice', 'decide', 'effect', 'total'].every((id) => nums(L.steps.find((x) => x?.id === id), ['n', 'medianS', 'p90S']))
    && nums(L.verdicts, ['checked', 'worked']) && Array.isArray(L.byAction))) delete d.ledger
  else if (L) L.byAction = L.byAction.filter((a) => typeof a?.action === 'string' && nums(a, ['checked', 'worked']))
  const S = d?.space
  const arms = (o, keys) => nums(o?.baseline, keys) && nums(o?.omniflow, keys)
  if (S && !(Array.isArray(S.zones) && S.zones.length > 0 && S.zones.every((z) => typeof z?.name === 'string' && z.capacity > 0 && arms(z, ['peak']))
    && arms(S.checkoutQueue, ['people', 'metres']))) delete d.space
  const O = d?.links?.outageSweep
  const sweepRow = (r) => nums(r, ['walkwayBlockedS']) && (r.walkwayAlertS === null || num(r.walkwayAlertS))
  if (O && !(num(O.fromS) && sweepRow(O.none) && Array.isArray(O.levels) && O.levels.length > 0 && O.levels.every((l) => num(l?.forS) && sweepRow(l)))) delete d.links.outageSweep
  for (const a of Array.isArray(d?.run?.actions) ? d.run.actions : []) {
    if (a?.forecast && !nums(a.forecast, ['spanS', 'predictedEnd', 'noActionEnd'])) delete a.forecast
  }
  // The late-manager re-runs feed the first screen's line and the problem card's rows: a level without its median
  // would print a broken time, so the block goes whole.
  if (d?.late && !(Array.isArray(d.late.levels) && d.late.levels.length > 0 && d.late.levels.every((l) => num(l?.delayS) && num(l?.median?.walkwayBlockedS)))) delete d.late
  // The forecast scored against the runs (surge.json `forecast`): the line goes whole without its four figures.
  const F = d?.forecast
  if (F && !(nums(F, ['n', 'horizonS', 'medianAbsError']) && nums(F.within, ['tolerance', 'count']) && F.n > 0)) delete d.forecast
  return n > 1 && arm(d.run.baseline) && arm(d.run.omniflow) && Array.isArray(d.run.actions)
    && d.days?.perSeed?.length > 0 && MEASURES.every((m) => d.days.measures?.includes(m.key)) && d.inputs?.arrivals?.perMin?.length > 1
    && Number.isFinite(d.run.baseline.staffHours) && Number.isFinite(d.run.omniflow.staffHours)
}

/** The measured runs of the live relay (scripts/measure-trial.mjs). Optional: without them the link card is simulation only. */
function validTrial(t) {
  const num = Number.isFinite
  return Array.isArray(t?.runs) && t.runs.length > 0 && t.runs.every((r) => typeof r.label === 'string' && typeof r.date === 'string'
    && num(r.acknowledged) && num(r.rttMs?.median) && num(r.rttMs?.min) && num(r.rttMs?.max))
}

/**
 * The published 5G measurements (scripts/analyze-5g-dataset.mjs). Optional: without them the link card keeps the
 * relay and the simulation. Every field the block prints is checked, so a partial file loses the block, not the page.
 */
function validFiveG(g) {
  const num = Number.isFinite
  const str = (v) => typeof v === 'string' && v.length > 0
  const my = g?.malaysiaOoklaH12026
  const ifip = g?.ifip2024UplinkStudy
  const sig = g?.sigcomm2022Walking
  const tech = (o, key, fields) => ['fiveG', 'lte4G'].every((t) => fields.every((f) => num(o?.[t]?.[key]?.[f])))
  return !!(my && num(my.latencyMs) && num(my.uploadMbps) && [my.operator, my.basis, my.period, my.source, my.reportedBy, my.url].every(str)
    && ifip && num(ifip.countries) && num(ifip.allCamerasMbps) && str(ifip.url) && tech(ifip, 'uplinkMbps', ['median', 'n'])
    && num(ifip.fiveG.meets5Cam10MbpsPct) && num(ifip.lte4G.meets5Cam10MbpsPct)
    && sig && str(sig.band) && str(sig.url) && tech(sig, 'rttMs', ['median', 'p90']) && num(sig.fiveG.rttMs.n))
}

async function load() {
  const [res, trial, fiveG] = await Promise.all([
    fetch('./surge.json', { cache: 'no-cache' }),
    fetch('./trial.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('./5g-dataset.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ])
  if (!res.ok) throw new Error(String(res.status))
  const d = await res.json()
  if (!valid(d)) throw new Error('shape')
  return { ...d, trial: validTrial(trial) ? trial : null, fiveG: validFiveG(fiveG) ? fiveG : null }
}

function setState(state) {
  document.body.dataset.state = state
  const app = $('app')
  if (state === 'loading') app.setAttribute('aria-busy', 'true')
  else app.removeAttribute('aria-busy')
  $('fail').hidden = state !== 'failed'
}

function render(d) {
  answer(d)
  proofChips(d)
  evidence(d)
  watch(d)

  /* One action is lit at a time, by pointer, focus or tap; its mark and its row light together. */
  let pinned = null
  let lit = null
  let actions = []
  let view = null
  const light = (k) => {
    lit = k
    for (const el of document.querySelectorAll('.db-act, .db-mark')) el.classList.toggle('is-on', el.dataset.k === String(k))
    if (k === null) { hideTip('act'); return }
    const r = view.markRect(k)
    if (r && r.width) showTip('act', actionTip(actions[k], k), { x: r.left + r.width / 2, y: r.top })
  }
  const onMark = (k, how) => {
    if (how === 'tap') { pinned = pinned === k ? null : k; light(pinned); return }
    light(k === null ? pinned : k)
  }

  /* The cards are a radio group: arrow keys move and choose, as a segmented control does. */
  const cards = MEASURES.map((m, k) => card(d, m, k, (key, focus) => choose(key, focus, true)))
  const choose = (key, focus, animate) => {
    for (const c of cards) {
      const on = c.m.key === key
      c.radio.setAttribute('aria-checked', on ? 'true' : 'false')
      c.radio.tabIndex = on ? 0 : -1
      c.el.classList.toggle('is-on', on)
      if (on && focus) c.radio.focus()
    }
    view.set(key, animate)
    if (lit !== null) light(lit)
  }
  $('figs').replaceChildren(...cards.map((c) => c.el))
  $('figs').addEventListener('keydown', (e) => {
    if (e.target.getAttribute('role') !== 'radio') return
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const k = cards.findIndex((c) => c.radio === e.target)
    choose(cards[(k + step + cards.length) % cards.length].m.key, true, true)
  })

  view = chart(d, onMark)
  actions = actionsList(d, onMark)
  document.addEventListener('pointerdown', (e) => {
    if (pinned !== null && !e.target.closest('.db-mark, .db-act')) { pinned = null; light(null) }
  })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lit !== null) { pinned = null; light(null) } })
  window.addEventListener('scroll', () => { if (lit !== null) light(lit); else hideTip() }, { passive: true })
  choose(MEASURES[0].key, false, false)
}

async function start() {
  document.body.append(tip)
  setState('loading')
  let d
  try {
    d = await load()
  } catch {
    setState('failed')
    return
  }
  render(d)
  setState('ready')
}

$('retry').addEventListener('click', () => { start() })
start()
