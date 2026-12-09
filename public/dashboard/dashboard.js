/*
 * OmniFlow dashboard: the store twin's runs, recorded, as figures and charts.
 * Every number is read from surge.json (scripts/record-surge.mjs records it from the twin's own engine); none is
 * typed here. The page draws with the shared shell (../shell/omniflow.css, omniflow-ui.js) and its own SVG.
 * No innerHTML and no style attribute written as text: sizes go through element.style.
 */
import { icon, mmss, stateMark } from '../shell/omniflow-ui.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const MINUS = '−'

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
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) node.append(c)
  return node
}
const h = (tag, attrs, ...kids) => add(setAll(document.createElement(tag), attrs), kids)
const s = (tag, attrs, ...kids) => add(setAll(document.createElementNS(SVG_NS, tag), attrs), kids)
const $ = (id) => document.getElementById(id)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/* The four figures: the twin's three headline measures (Scoreboard.tsx) and shoppers served. */
const FIGS = [
  { key: 'walkwayBlockedS', label: 'Walkway blocked', icon: 'footprints', time: true, less: true, tip: 'Time the checkout line left too little of the walkway clear to pass' },
  { key: 'avgPayWaitS', label: 'Checkout wait', icon: 'hourglass', time: true, less: true, tip: 'Average wait in the checkout line' },
  { key: 'avgFitWaitS', label: 'Fitting wait', icon: 'shirt', time: true, less: true, tip: 'Average wait for a fitting room' },
  { key: 'served', label: 'Shoppers served', icon: 'shopping-bag', time: false, less: false, tip: 'Shoppers who paid at a counter' },
]

/* The measures of the time chart, each a series the engine samples every 10 simulated seconds. */
const MEASURES = [
  { id: 'walkway', name: 'Walkway', series: 'walkwayBlockedS', time: true, unit: 'blocked', tip: 'Walkway blocked so far' },
  { id: 'pay', name: 'Checkout', series: 'payQueue', time: false, unit: 'people', tip: 'Checkout line' },
  { id: 'fit', name: 'Fitting', series: 'fitQueue', time: false, unit: 'people', tip: 'Fitting line' },
  { id: 'inside', name: 'In store', series: 'inside', time: false, unit: 'people', tip: 'People in the store' },
]

const fmt = (v, time) => (time ? mmss(v) : String(Math.round(v)))

/** The twin's verdict (Scoreboard.tsx): whole seconds or whole people, level when they round the same. */
function verdictOf(base, omni, less) {
  const b = Math.round(base)
  const o = Math.round(omni)
  if (b === o) return 'equal'
  return (less ? o < b : o > b) ? 'better' : 'worse'
}

/** The twin's change figure: a signed percentage, or the difference in time where a percentage means nothing. */
function changeText(base, omni, time) {
  const pct = base > 0 ? Math.round(((omni - base) / base) * 100) : null
  if (pct === null || pct === 0) {
    const d = omni - base
    return `${d < 0 ? MINUS : '+'}${time ? mmss(Math.abs(d)) : Math.abs(Math.round(d))}`
  }
  return pct > 0 ? `+${pct}%` : `${MINUS}${Math.abs(pct)}%`
}

/* One tooltip for the page, filled with textContent only. */
const tip = h('div', { class: 'db-tip', role: 'tooltip', id: 'db-tip' })
let tipOwner = null
function showTip(owner, rows, anchor) {
  tipOwner = owner
  tip.replaceChildren(...rows)
  tip.dataset.on = '1'
  const r = anchor
  const tw = tip.offsetWidth
  const th = tip.offsetHeight
  const vw = document.documentElement.clientWidth
  let left = r.x - tw / 2
  left = Math.max(8, Math.min(vw - tw - 8, left))
  let top = r.below ? r.y + 10 : r.y - th - 14
  if (top < 8) top = r.y + 18
  tip.style.left = `${Math.round(left + window.scrollX)}px`
  tip.style.top = `${Math.round(top + window.scrollY)}px`
}
function hideTip(owner) {
  if (owner && tipOwner !== owner) return
  tipOwner = null
  tip.dataset.on = '0'
}
const tipRow = (key, value, name) => h('div', { class: 'db-tip__row' }, key, h('span', { class: 'db-tip__val', text: value }), h('span', { class: 'db-tip__name', text: name }))
const keyEl = (arm) => h('span', { class: `db-key db-key--${arm}`, 'aria-hidden': 'true' })

/* ---------------------------------------------------------------- figures and the 30 runs */

/** In how many of the runs OmniFlow did better, and, with the same weight, in how many it did worse. */
function tallyParts(t, n) {
  const parts = [t.better === n ? `All ${n} runs better` : `${t.better} of ${n} runs better`]
  if (t.worse > 0) parts.push(`${t.worse} worse`)
  return parts
}
const tallyText = (t, n) => tallyParts(t, n).join(', ')

function figure(d, f, k) {
  const base = d.run.baseline.metrics[f.key]
  const omni = d.run.omniflow.metrics[f.key]
  const verdict = verdictOf(base, omni, f.less)
  const t = d.days.tally[f.key]
  const n = d.days.seeds.length
  const change = verdict === 'equal'
    ? h('span', { class: 'db-fig__chg of-num is-equal', role: 'img', 'aria-label': 'No difference', text: '=' })
    : h('span', { class: `db-fig__chg of-num is-${verdict}`, text: changeText(base, omni, f.time) })
  const strip = h('div', { class: 'db-strip', tabindex: '0', role: 'img' })
  const stripRow = h('div', { class: 'db-strip__wrap' }, h('span', { class: 'db-strip__keys', 'aria-hidden': 'true' }, keyEl('omni'), keyEl('base')), strip)
  const card = h('article', { class: 'db-fig of-card of-in', 'aria-label': `${f.label}: with OmniFlow ${fmt(omni, f.time)}, without ${fmt(base, f.time)}` },
    h('header', { class: 'db-fig__head' },
      h('span', { class: 'of-label db-fig__label', 'data-tip': f.tip, 'data-tip-pos': k === 3 ? 'above-end' : 'above' }, icon(f.icon, 14), f.label),
      change),
    h('div', { class: 'db-fig__vals' },
      h('span', { class: 'db-fig__omni' }, keyEl('omni'), h('span', { class: 'db-fig__big', text: fmt(omni, f.time) })),
      h('span', { class: 'db-fig__base' }, keyEl('base'), h('span', { class: 'db-fig__small', text: fmt(base, f.time) }))),
    h('div', { class: `db-fig__runs${t.worse > 0 ? ' has-worse' : ''}` },
      h('span', { class: 'of-label db-fig__tally' }, ...tallyParts(t, n).map((p, k, all) => h('span', { text: k < all.length - 1 ? `${p}, ` : p }))),
      stripRow))
  card.style.animationDelay = `${k * 60}ms`
  const i = d.days.measures.indexOf(f.key)
  const runs = d.days.perSeed.map((r) => ({ seed: r.seed, base: r.baseline[i], omni: r.omniflow[i] }))
  const spread = { base: d.days.baseline[f.key], omni: d.days.omniflow[f.key] }
  strip.setAttribute('aria-label', `${tallyText(t, n)}${t.equal ? `, ${t.equal} level` : ''}. Median with OmniFlow ${fmt(spread.omni.median, f.time)}, without ${fmt(spread.base.median, f.time)}`)
  return { card, strip, runs, spread, f, n, t }
}

/** 30 runs of one measure on one axis: a row per arm, each run a dot, the middle half as a band, the median as a tick. */
function drawStrip(fig) {
  const { strip, runs, spread, f } = fig
  const W = Math.max(120, strip.clientWidth)
  const H = 50
  const pad = 7
  const max = Math.max(1, ...runs.map((r) => Math.max(r.base, r.omni)))
  const min = f.less ? 0 : Math.min(...runs.map((r) => Math.min(r.base, r.omni)))
  const lo = f.less ? 0 : Math.floor(min * 0.96)
  const x = (v) => pad + ((v - lo) / (max - lo)) * (W - 2 * pad)
  const rows = { omni: 13, base: 37 }
  const g = []
  for (const arm of ['omni', 'base']) {
    const sp = spread[arm]
    const y = rows[arm]
    g.push(s('rect', { class: `db-strip__iqr db-strip__iqr--${arm}`, x: x(sp.q1) - 6, y: y - 9, width: Math.max(12, x(sp.q3) - x(sp.q1) + 12), height: 18, rx: 9 }))
    for (const r of runs) {
      g.push(arm === 'omni'
        ? s('circle', { class: 'db-strip__dot db-strip__dot--omni', cx: x(r.omni), cy: y, r: 4 })
        : s('circle', { class: 'db-strip__dot db-strip__dot--base', cx: x(r.base), cy: y, r: 3.6 }))
    }
    g.push(s('line', { class: `db-strip__med db-strip__med--${arm}`, x1: x(sp.median), x2: x(sp.median), y1: y - 10, y2: y + 10 }))
  }
  const hl = s('g', { class: 'db-strip__hl' })
  g.push(hl)
  strip.replaceChildren(s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' }, g))
  fig.geom = { x, rows, hl, W }
}

function stripTip(fig, run) {
  const { f, spread, n } = fig
  if (run) {
    return [
      h('div', { class: 'db-tip__head', text: `Run ${run.seed}` }),
      tipRow(keyEl('omni'), fmt(run.omni, f.time), 'With OmniFlow'),
      tipRow(keyEl('base'), fmt(run.base, f.time), 'Without'),
    ]
  }
  const band = (sp) => `${fmt(sp.q1, f.time)} to ${fmt(sp.q3, f.time)}`
  return [
    h('div', { class: 'db-tip__head', text: `${f.label}, ${n} runs` }),
    tipRow(keyEl('omni'), fmt(spread.omni.median, f.time), `median, middle half ${band(spread.omni)}`),
    tipRow(keyEl('base'), fmt(spread.base.median, f.time), `median, middle half ${band(spread.base)}`),
    fig.t.equal ? h('div', { class: 'db-tip__foot', text: `${fig.t.equal} runs level` }) : null,
  ].filter(Boolean)
}

function wireStrip(fig) {
  const { strip } = fig
  const mark = (run) => {
    const { x, rows, hl } = fig.geom
    hl.replaceChildren(...(run ? [
      s('circle', { class: 'db-strip__pick db-strip__pick--omni', cx: x(run.omni), cy: rows.omni, r: 5 }),
      s('circle', { class: 'db-strip__pick db-strip__pick--base', cx: x(run.base), cy: rows.base, r: 5 }),
    ] : []))
  }
  strip.addEventListener('pointermove', (e) => {
    const r = strip.getBoundingClientRect()
    const px = e.clientX - r.left
    const py = e.clientY - r.top
    const arm = py < 25 ? 'omni' : 'base'
    const { x } = fig.geom
    let best = null
    for (const run of fig.runs) {
      const dx = Math.abs(x(run[arm]) - px)
      if (!best || dx < best.dx) best = { dx, run }
    }
    // Under the strip, so the figures above stay in sight.
    if (!best || best.dx > 14) { mark(null); showTip(fig, stripTip(fig, null), { x: r.left + r.width / 2, y: r.bottom, below: true }); return }
    mark(best.run)
    showTip(fig, stripTip(fig, best.run), { x: r.left + x(best.run[arm]), y: r.bottom, below: true })
  })
  strip.addEventListener('pointerleave', () => { mark(null); hideTip(fig) })
  strip.addEventListener('focus', () => {
    const r = strip.getBoundingClientRect()
    showTip(fig, stripTip(fig, null), { x: r.left + r.width / 2, y: r.bottom, below: true })
  })
  strip.addEventListener('blur', () => hideTip(fig))
}

/* ---------------------------------------------------------------- the time chart */

/** The lowest top of scale at two to four steps; of two equal tops, the one with fewer steps. */
function niceMax(v, time) {
  const steps = time ? [30, 60, 120, 180, 300, 600, 900] : [1, 2, 5, 10, 20, 25, 50, 100, 200]
  let best = null
  for (const step of steps) {
    const max = Math.max(step * 2, Math.ceil(v / step) * step)
    if (max / step > 4) continue
    if (!best || max < best.max || (max === best.max && step > best.step)) best = { max, step }
  }
  return best || { max: v, step: v }
}

function chart(d, onMark) {
  const plot = $('plot')
  const t = d.run.t
  const dur = d.durationS
  const actions = d.run.actions.filter((a) => a.action && a.decidedS !== null)
  let measure = MEASURES[0]
  let geo = null
  let cross = null
  let drawn = false
  const live = h('div', { class: 'db-sr', 'aria-live': 'polite' })
  const svgHost = h('div', { class: 'db-plot__svg' })
  const marks = h('div', { class: 'db-plot__marks' })
  plot.replaceChildren(svgHost, marks, live)
  plot.setAttribute('tabindex', '0')
  plot.setAttribute('role', 'group')
  plot.setAttribute('aria-roledescription', 'chart')

  const at = (arr, time) => {
    const f = time / d.sampleS
    const i = Math.min(arr.length - 1, Math.floor(f))
    const j = Math.min(arr.length - 1, i + 1)
    return arr[i] + (arr[j] - arr[i]) * (f - i)
  }

  function draw() {
    const W = plot.clientWidth
    const H = plot.clientHeight
    if (W < 10 || H < 10) return
    const base = d.run.baseline.series[measure.series]
    const omni = d.run.omniflow.series[measure.series]
    const top = Math.max(...base, ...omni)
    const { max, step } = niceMax(top, measure.time)
    const narrow = W < 520
    const m = { l: measure.time ? 44 : 34, r: narrow ? 12 : 20, t: 30, b: 36 }
    const pw = W - m.l - m.r
    const ph = H - m.t - m.b
    const x = (s0) => m.l + (s0 / dur) * pw
    const y = (v) => m.t + ph - (v / max) * ph
    geo = { x, y, m, pw, ph, W, H, max }
    const line = (arr) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(t[i]).toFixed(1)} ${y(v).toFixed(1)}`).join('')
    const area = (arr) => `${line(arr)}L${x(t[t.length - 1]).toFixed(1)} ${y(0)}L${x(0)} ${y(0)}Z`
    const g = []
    for (let v = 0; v <= max + 1e-9; v += step) {
      g.push(s('line', { class: v === 0 ? 'db-ax__base' : 'db-ax__grid', x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }))
      g.push(s('text', { class: 'db-ax__label', x: m.l - 8, y: y(v), 'text-anchor': 'end', 'dominant-baseline': 'central', text: measure.time ? mmss(v) : String(v) }))
    }
    // The unit, as the title of the value axis.
    g.push(s('text', { class: 'db-ax__label db-ax__unit', x: 0, y: 10, 'dominant-baseline': 'central', text: measure.unit }))
    for (const mn of [10, 20, 30]) {
      const xs = mn * 60
      if (xs > dur) continue
      g.push(s('text', { class: 'db-ax__label', x: x(xs), y: H - 8, 'text-anchor': mn === 0 ? 'start' : mn * 60 === dur ? 'end' : 'middle', text: mn * 60 === dur ? `${mn} min` : String(mn) }))
    }
    const baseLine = s('path', { class: 'db-line db-line--base', d: line(base) })
    const omniLine = s('path', { class: 'db-line db-line--omni', d: line(omni) })
    g.push(s('path', { class: 'db-area db-area--base', d: area(base) }), baseLine)
    const xLine = s('line', { class: 'db-cross__line', y1: m.t, y2: m.t + ph })
    const dotBase = s('circle', { class: 'db-cross__dot db-cross__dot--base', r: 4.5 })
    const dotOmni = s('circle', { class: 'db-cross__dot db-cross__dot--omni', r: 4.5 })
    const crossG = s('g', { class: 'db-cross' }, xLine, dotBase, dotOmni)
    g.push(crossG, omniLine)
    const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' }, g)
    svgHost.replaceChildren(svg)
    geo.cross = { g: crossG, xLine, dotBase, dotOmni }
    crossG.style.display = 'none'

    marks.replaceChildren(...actions.map((a, k) => {
      const b = h('button', { type: 'button', class: 'db-mark', 'data-k': String(k), 'aria-label': `${mmss(a.decidedS)}, ${a.alert}: ${a.actionName}` }, stateMark('active', 18))
      b.style.left = `${x(a.decidedS)}px`
      b.style.top = `${y(at(omni, a.decidedS))}px`
      b.addEventListener('pointerenter', () => onMark(k, 'hover'))
      b.addEventListener('pointerleave', () => onMark(null, 'hover'))
      b.addEventListener('focus', () => onMark(k, 'focus'))
      b.addEventListener('blur', () => onMark(null, 'focus'))
      b.addEventListener('click', () => onMark(k, 'tap'))
      b.addEventListener('pointermove', (e) => e.stopPropagation())
      return b
    }))

    if (!drawn && !still()) {
      for (const p of [baseLine, omniLine]) {
        const len = p.getTotalLength()
        p.style.strokeDasharray = `${len} ${len}`
        p.style.strokeDashoffset = String(len)
        p.getBoundingClientRect()
        p.classList.add('is-drawing')
        p.style.strokeDashoffset = '0'
      }
      marks.classList.add('is-late')
    }
    drawn = true
    plot.setAttribute('aria-label', `${measure.tip} over 30 minutes, with and without OmniFlow. Arrow keys read each 10 seconds.`)
    if (cross !== null) showCross(cross, false)
  }

  function showCross(i, announce) {
    cross = Math.max(0, Math.min(t.length - 1, i))
    if (!geo) return
    const { x, y, cross: c } = geo
    const base = d.run.baseline.series[measure.series][cross]
    const omni = d.run.omniflow.series[measure.series][cross]
    const xs = x(t[cross])
    c.g.style.display = ''
    c.xLine.setAttribute('x1', xs); c.xLine.setAttribute('x2', xs)
    c.dotBase.setAttribute('cx', xs); c.dotBase.setAttribute('cy', y(base))
    c.dotOmni.setAttribute('cx', xs); c.dotOmni.setAttribute('cy', y(omni))
    const r = plot.getBoundingClientRect()
    const rows = [
      h('div', { class: 'db-tip__head', text: `${mmss(t[cross])}  ${measure.tip}` }),
      tipRow(keyEl('omni'), fmt(omni, measure.time), 'With OmniFlow'),
      tipRow(keyEl('base'), fmt(base, measure.time), 'Without'),
    ]
    showTip(plot, rows, { x: r.left + xs, y: r.top + Math.min(y(base), y(omni)) })
    if (announce) live.textContent = `${mmss(t[cross])}: with OmniFlow ${fmt(omni, measure.time)}, without ${fmt(base, measure.time)}`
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
    if (px < geo.m.l - 6 || px > geo.W - geo.m.r + 6) { hideCross(); return }
    showCross(Math.round(((px - geo.m.l) / geo.pw) * dur / d.sampleS), false)
  })
  plot.addEventListener('pointerleave', hideCross)
  plot.addEventListener('keydown', (e) => {
    if (e.target !== plot) return
    const n = t.length
    const step = { ArrowLeft: -1, ArrowRight: 1, PageDown: -6, PageUp: 6 }[e.key]
    if (step !== undefined) showCross((cross ?? Math.floor(n / 2)) + step, true)
    else if (e.key === 'Home') showCross(0, true)
    else if (e.key === 'End') showCross(n - 1, true)
    else if (e.key === 'Escape') hideCross()
    else return
    e.preventDefault()
  })
  plot.addEventListener('focus', (e) => { if (e.target === plot) showCross(cross ?? Math.round((actions[0]?.decidedS ?? dur / 2) / d.sampleS), true) })
  plot.addEventListener('blur', (e) => { if (e.target === plot) hideCross() })

  new ResizeObserver(() => draw()).observe(plot)
  return {
    set(id) { measure = MEASURES.find((mm) => mm.id === id) || MEASURES[0]; drawn = false; draw() },
    markRect(k) { const b = marks.children[k]; return b ? b.getBoundingClientRect() : null },
    markEl(k) { return marks.children[k] || null },
    get measure() { return measure },
  }
}

/* ---------------------------------------------------------------- the actions, as marks and as a list */

function actionTip(a) {
  const when = [`In effect ${a.actionedS !== null ? mmss(a.actionedS) : '–'}`]
  if (a.outcome && a.outcome.word) when.push(a.outcome.word)
  else if (a.clearedS !== null) when.push(`cleared ${mmss(a.clearedS)}`)
  return [
    h('div', { class: 'db-tip__head' }, stateMark('active', 14), h('span', { text: mmss(a.decidedS) }), h('span', { class: 'db-tip__alert', text: a.alert })),
    h('div', { class: 'db-tip__act', text: a.actionName }),
    h('div', { class: 'db-tip__foot', text: when.join(', ') }),
  ]
}

function actionsList(d, focusMark) {
  const list = $('acts')
  const actions = d.run.actions.filter((a) => a.action && a.decidedS !== null)
  list.replaceChildren(...actions.map((a, k) => h('li', null,
    h('button', {
      type: 'button', class: 'db-act', 'data-k': String(k),
      onpointerenter: () => focusMark(k, 'hover'), onpointerleave: () => focusMark(null, 'hover'),
      onfocus: () => focusMark(k, 'focus'), onblur: () => focusMark(null, 'focus'), onclick: () => focusMark(k, 'tap'),
      'aria-label': `${mmss(a.decidedS)}, ${a.alert}: ${a.actionName}`,
    },
    stateMark('active', 18),
    h('span', { class: 'db-act__time of-num', text: mmss(a.decidedS) }),
    h('span', { class: 'db-act__alert', text: a.alert }),
    h('span', { class: 'db-act__name', text: a.actionName })))))
  return actions
}

/* ---------------------------------------------------------------- inputs */

function inputs(d) {
  const i = d.inputs
  const tile = (ic, label, value, unit, tipText, cls = '') => h('div', { class: `db-in ${cls}` },
    h('dt', { class: 'of-label db-in__label', 'data-tip': tipText || null, 'data-tip-pos': 'above' }, icon(ic, 14), label),
    h('dd', { class: 'db-in__num of-num' }, String(value), unit ? h('span', { class: 'db-in__unit', text: unit }) : null))
  const arr = i.arrivals.perMin
  const peak = Math.max(...arr)
  const W = 240
  const H = 40
  const x = (k) => (k / (arr.length - 1)) * W
  const y = (v) => H - 2 - (v / peak) * (H - 8)
  const pts = arr.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const kPeak = arr.indexOf(peak)
  const kMid = (kPeak + arr.lastIndexOf(peak)) / 2
  const curve = h('div', { class: 'db-in db-in--wide' },
    h('dt', { class: 'of-label db-in__label', 'data-tip': 'Planned arrivals per minute over the 30 minutes, the same in both runs', 'data-tip-pos': 'above' }, icon('users', 14), 'Arrivals /min'),
    h('dd', { class: 'db-in__curve' },
      s('svg', { viewBox: `0 -2 ${W} ${H + 2}`, preserveAspectRatio: 'none', role: 'img', focusable: 'false', 'aria-label': `From ${arr[0]} a minute up to ${Math.round(peak)} by minute ${Math.round((kPeak * i.arrivals.binS) / 60)}, then back to ${arr[arr.length - 1]}` },
        s('path', { class: 'db-in__area', d: `${pts}L${W} ${H}L0 ${H}Z` }),
        s('path', { class: 'db-in__line', d: pts, 'vector-effect': 'non-scaling-stroke' })),
      h('span', { class: 'db-in__peak of-num', 'aria-hidden': 'true', text: String(Math.round(peak)) })))
  curve.querySelector('.db-in__peak').style.left = `${(x(kMid) / W) * 100}%`
  $('ins').replaceChildren(
    tile('users', 'Staff', i.staff, null, 'The same people in both runs'),
    tile('credit-card', 'Counters', i.countersOpenAtStart, `/${i.counters}`, `${i.countersOpenAtStart} of ${i.counters} open at the start`),
    tile('shirt', 'Fitting rooms', i.fittingRooms, null, null),
    tile('footprints', 'Walkway limit', i.walkwayBlockedBelowClearM, 'm', `Blocked when less of the ${i.walkwayWidthM} m walkway is clear`),
    curve)
}

/* ---------------------------------------------------------------- start */

function valid(d) {
  const n = d?.run?.t?.length
  const arm = (a) => a && a.metrics && ['walkwayBlockedS', 'payQueue', 'fitQueue', 'inside'].every((k) => a.series?.[k]?.length === n)
  return n > 1 && arm(d.run.baseline) && arm(d.run.omniflow) && Array.isArray(d.run.actions) && d.days?.perSeed?.length > 0 && d.inputs?.arrivals?.perMin?.length > 1
}

function fail() {
  const app = $('app')
  app.dataset.state = 'failed'
  app.removeAttribute('aria-busy')
  $('fail').hidden = false
}

async function start() {
  document.body.append(tip)
  let d
  try {
    const res = await fetch('./surge.json', { cache: 'no-cache' })
    if (!res.ok) throw new Error(String(res.status))
    d = await res.json()
    if (!valid(d)) throw new Error('shape')
  } catch {
    fail()
    return
  }

  // The run's name in the brand card, from the file: its length and its seed.
  const runName = $('run-name')
  runName.replaceChildren(h('span', { class: 'of-strong', text: `${Math.round(d.durationS / 60)} min` }), h('span', { class: 'of-faint', text: `, seed ${d.seed}` }))
  runName.setAttribute('aria-label', `One ${Math.round(d.durationS / 60)}-minute run, seed ${d.seed}`)

  const figs = FIGS.map((f, k) => figure(d, f, k))
  $('figs').replaceChildren(...figs.map((f) => f.card))
  for (const f of figs) { drawStrip(f); wireStrip(f) }
  new ResizeObserver(() => figs.forEach(drawStrip)).observe($('figs'))

  /* One action can be lit at a time, by pointer, focus or tap; the mark and its row light together. */
  let pinned = null
  let lit = null
  let actions = []
  const light = (k) => {
    lit = k
    for (const el of document.querySelectorAll('.db-act, .db-mark')) el.classList.toggle('is-on', el.dataset.k === String(k))
    if (k === null) { hideTip('act'); return }
    const r = view.markRect(k)
    if (r) showTip('act', actionTip(actions[k]), { x: r.left + r.width / 2, y: r.top })
  }
  const onMark = (k, how) => {
    if (how === 'tap') { pinned = pinned === k ? null : k; light(pinned); return }
    if (k === null) light(pinned)
    else light(k)
  }
  const view = chart(d, onMark)
  actions = actionsList(d, onMark)
  document.addEventListener('pointerdown', (e) => {
    if (pinned !== null && !e.target.closest('.db-mark, .db-act')) { pinned = null; light(null) }
  })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lit !== null) { pinned = null; light(null) } })
  window.addEventListener('scroll', () => { if (lit !== null) light(lit); else hideTip() }, { passive: true })

  /* The measure switch: a radio group of buttons, arrow keys move and choose. */
  const seg = $('measure')
  const choose = (id, focus) => {
    for (const b of seg.children) {
      const on = b.dataset.id === id
      b.setAttribute('aria-checked', on ? 'true' : 'false')
      b.tabIndex = on ? 0 : -1
      if (on && focus) b.focus()
    }
    view.set(id)
    if (lit !== null) light(lit)
  }
  seg.replaceChildren(...MEASURES.map((mm) => h('button', { type: 'button', role: 'radio', 'data-id': mm.id, 'aria-checked': 'false', text: mm.name, onclick: () => choose(mm.id, false) })))
  seg.addEventListener('keydown', (e) => {
    const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!k) return
    const ids = MEASURES.map((mm) => mm.id)
    const next = ids[(ids.indexOf(view.measure.id) + k + ids.length) % ids.length]
    choose(next, true)
    e.preventDefault()
  })
  inputs(d)
  choose('walkway', false)
  const app = $('app')
  app.dataset.state = 'ready'
  app.removeAttribute('aria-busy')
}

start()
