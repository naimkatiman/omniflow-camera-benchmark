/*
 * OmniFlow interface parts as plain DOM, for the pages that are not the React twin.
 * The store twin is the master: every shape, size and word here is copied from the twin repo
 * (src/ui/widgets/glyphs.tsx, src/scene/live/gaugeParts.tsx and gaugeWrite.ts, src/ui/chrome/Timeline.tsx,
 * Headline.tsx, Rail.tsx and Brand.tsx, src/ui/incident/OptionList.tsx, src/ui/devices/PayDevice.tsx).
 * The styles are in omniflow.css under "Interface parts". Contract: cook/briefs/ui-parts-contract.md in the twin repo.
 *
 * Every function returns an ordinary element; the ones that change carry an update() method.
 * No style attribute is ever written as text and no style element is added, so the parts run under
 * a policy of style-src 'self'. This file is kept byte-identical in three places (scripts/check-shell.mjs).
 */

const SVG_NS = 'http://www.w3.org/2000/svg'
const T = {
  ink: '#14171C', inkSoft: '#5B6472', inkFaint: '#9AA2AE', line: '#DDE1E6', card: '#FFFFFF', system: '#2F5BEA',
  clear: '#1E9E6A', building: '#F2A900', spilling: '#F26A1B', blocked: '#E5352B', uncertain: '#8A93A0',
}

/** The five states, mildest first, and the one word for each. */
export const STATES = ['clear', 'building', 'spilling', 'blocked', 'uncertain']
export const STATE_WORD = { clear: 'Clear', building: 'Building', spilling: 'Spilling', blocked: 'Blocked', uncertain: 'Uncertain' }
/** Shown in place of a number that is not known. */
export const DASH = '–'

/** Durations are m:ss, so a unit word is never needed. */
export function mmss(seconds) {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const stateOf = (state) => (STATES.includes(state) ? state : 'uncertain')

function setAll(node, attrs) {
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue
    if (key === 'text') node.textContent = String(value)
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value)
    else node.setAttribute(key, value === true ? '' : String(value))
  }
  return node
}
function add(node, children) {
  for (const child of children.flat()) if (child !== null && child !== undefined && child !== false) node.append(child)
  return node
}
const h = (tag, attrs, ...children) => add(setAll(document.createElement(tag), attrs), children)
const s = (tag, attrs, ...children) => add(setAll(document.createElementNS(SVG_NS, tag), attrs), children)

/* Icons: the Lucide set the twin uses, read from its own lucide-react copy. */
const ICONS = {
  'play': [['path',{d:'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z'}]],
  'pause': [['rect',{x:'14',y:'3',width:'5',height:'18',rx:'1'}],['rect',{x:'5',y:'3',width:'5',height:'18',rx:'1'}]],
  'rotate-ccw': [['path',{d:'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8'}],['path',{d:'M3 3v5h5'}]],
  'minus': [['path',{d:'M5 12h14'}]],
  'plus': [['path',{d:'M5 12h14'}],['path',{d:'M12 5v14'}]],
  'check': [['path',{d:'M20 6 9 17l-5-5'}]],
  'x': [['path',{d:'M18 6 6 18'}],['path',{d:'m6 6 12 12'}]],
  'info': [['circle',{cx:'12',cy:'12',r:'10'}],['path',{d:'M12 16v-4'}],['path',{d:'M12 8h.01'}]],
  'chevron-left': [['path',{d:'m15 18-6-6 6-6'}]],
  'chevron-right': [['path',{d:'m9 18 6-6-6-6'}]],
  'download': [['path',{d:'M12 15V3'}],['path',{d:'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'}],['path',{d:'m7 10 5 5 5-5'}]],
  'footprints': [['path',{d:'M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0'}],['path',{d:'M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0'}],['path',{d:'M16 17h4'}],['path',{d:'M4 13h4'}]],
  'hourglass': [['path',{d:'M5 22h14'}],['path',{d:'M5 2h14'}],['path',{d:'M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22'}],['path',{d:'M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2'}]],
  'shopping-bag': [['path',{d:'M16 10a4 4 0 0 1-8 0'}],['path',{d:'M3.103 6.034h17.794'}],['path',{d:'M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z'}]],
  'users': [['path',{d:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2'}],['path',{d:'M16 3.128a4 4 0 0 1 0 7.744'}],['path',{d:'M22 21v-2a4 4 0 0 0-3-3.87'}],['circle',{cx:'9',cy:'7',r:'4'}]],
  'timer': [['line',{x1:'10',x2:'14',y1:'2',y2:'2'}],['line',{x1:'12',x2:'15',y1:'14',y2:'11'}],['circle',{cx:'12',cy:'14',r:'8'}]],
  'door-open': [['path',{d:'M10 21H2'}],['path',{d:'M10 3H7a2 2 0 0 0-2 2v16'}],['path',{d:'M14 12h.01'}],['path',{d:'M19 21V5a2 2 0 0 0-1.675-1.974l-6.163-1.013A1 1 0 0 0 10 3v18a1 1 0 0 0 1.124.992z'}],['path',{d:'M22 21h-3'}]],
  'tag': [['path',{d:'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z'}],['circle',{cx:'7.5',cy:'7.5',r:'.5',fill:'currentColor'}]],
  'shirt': [['path',{d:'M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23'}]],
  'credit-card': [['rect',{width:'20',height:'14',x:'2',y:'5',rx:'2'}],['line',{x1:'2',x2:'22',y1:'10',y2:'10'}],['path',{d:'M6 14h2'}]],
  'store': [['path',{d:'M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5'}],['path',{d:'M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244'}],['path',{d:'M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05'}]],
  'landmark': [['path',{d:'M10 18v-7'}],['path',{d:'M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z'}],['path',{d:'M14 18v-7'}],['path',{d:'M18 18v-7'}],['path',{d:'M3 22h18'}],['path',{d:'M6 18v-7'}]],
  'camera': [['path',{d:'M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z'}],['circle',{cx:'12',cy:'13',r:'3'}]],
  'smartphone': [['rect',{x:'6',y:'2',width:'12',height:'20',rx:'2',ry:'2'}],['path',{d:'M12 18h.01'}]],
  'monitor': [['rect',{width:'20',height:'14',x:'2',y:'3',rx:'2'}],['line',{x1:'8',x2:'16',y1:'21',y2:'21'}],['line',{x1:'12',x2:'12',y1:'17',y2:'21'}]],
  'chart-column': [['path',{d:'M3 3v16a2 2 0 0 0 2 2h16'}],['path',{d:'M18 17V9'}],['path',{d:'M13 17V5'}],['path',{d:'M8 17v-3'}]],
  'box': [['path',{d:'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z'}],['path',{d:'m3.3 7 8.7 5 8.7-5'}],['path',{d:'M12 22V12'}]],
  'map': [['path',{d:'M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z'}],['path',{d:'M15 5.764v15'}],['path',{d:'M9 3.236v15'}]],
  'layers': [['path',{d:'M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z'}],['path',{d:'M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12'}],['path',{d:'M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17'}]],
  'zoom-in': [['circle',{cx:'11',cy:'11',r:'8'}],['line',{x1:'21',x2:'16.65',y1:'21',y2:'16.65'}],['line',{x1:'11',x2:'11',y1:'8',y2:'14'}],['line',{x1:'8',x2:'14',y1:'11',y2:'11'}]],
  'maximize': [['path',{d:'M8 3H5a2 2 0 0 0-2 2v3'}],['path',{d:'M21 8V5a2 2 0 0 0-2-2h-3'}],['path',{d:'M3 16v3a2 2 0 0 0 2 2h3'}],['path',{d:'M16 21h3a2 2 0 0 0 2-2v-3'}]],
  'eye': [['path',{d:'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0'}],['circle',{cx:'12',cy:'12',r:'3'}]],
  'scan-line': [['path',{d:'M3 7V5a2 2 0 0 1 2-2h2'}],['path',{d:'M17 3h2a2 2 0 0 1 2 2v2'}],['path',{d:'M21 17v2a2 2 0 0 1-2 2h-2'}],['path',{d:'M7 21H5a2 2 0 0 1-2-2v-2'}],['path',{d:'M7 12h10'}]],
  'route': [['path',{d:'M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15'}],['circle',{cx:'18',cy:'19',r:'3'}],['circle',{cx:'6',cy:'5',r:'3'}]],
  'user-round': [['circle',{cx:'12',cy:'8',r:'5'}],['path',{d:'M20 21a8 8 0 0 0-16 0'}]],
  'square-plus': [['rect',{width:'18',height:'18',x:'3',y:'3',rx:'2'}],['path',{d:'M8 12h8'}],['path',{d:'M12 8v8'}]],
  'circle-slash': [['circle',{cx:'12',cy:'12',r:'10'}],['line',{x1:'9',x2:'15',y1:'15',y2:'9'}]],
  'send': [['path',{d:'M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z'}],['path',{d:'M20.7 3.3 9.34 14.66'}]],
  'bell-ring': [['path',{d:'M10.268 21a2 2 0 0 0 3.464 0'}],['path',{d:'M22 8c0-2.3-.8-4.3-2-6'}],['path',{d:'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326'}],['path',{d:'M4 2C2.8 3.7 2 5.7 2 8'}]],
  'trending-up': [['path',{d:'M16 7h6v6'}],['path',{d:'m22 7-8.5 8.5-5-5L2 17'}]],
  'signpost': [['path',{d:'M12 13v8'}],['path',{d:'M12 3v3'}],['path',{d:'M2.354 10.354a1.207 1.207 0 0 1 0-1.708l2.06-2.06A2 2 0 0 1 5.828 6h12.344a2 2 0 0 1 1.414.586l2.06 2.06a1.207 1.207 0 0 1 0 1.708l-2.06 2.06a2 2 0 0 1-1.414.586H5.828a2 2 0 0 1-1.414-.586z'}]],
  'radio-tower': [['path',{d:'M4.9 16.1C1 12.2 1 5.8 4.9 1.9'}],['path',{d:'M7.8 4.7a6.14 6.14 0 0 0-.8 7.5'}],['circle',{cx:'12',cy:'9',r:'2'}],['path',{d:'M16.2 4.8c2 2 2.26 5.11.8 7.47'}],['path',{d:'M19.1 1.9a9.96 9.96 0 0 1 0 14.1'}],['path',{d:'M9.5 18h5'}],['path',{d:'m8 22 4-11 4 11'}]],
  'columns-2': [['rect',{width:'18',height:'18',x:'3',y:'3',rx:'2'}],['path',{d:'M12 3v18'}]],
  'code': [['path',{d:'m16 18 6-6-6-6'}],['path',{d:'m8 6-6 6 6 6'}]],
  'database': [['ellipse',{cx:'12',cy:'5',rx:'9',ry:'3'}],['path',{d:'M3 5v14a9 3 0 0 0 18 0V5'}],['path',{d:'M3 12a9 3 0 0 0 18 0'}]],
}
export const ICON_NAMES = Object.keys(ICONS)

function iconShapes(source) {
  const shapes = Array.isArray(source) ? source : ICONS[source]
  if (!shapes) throw new Error(`omniflow-ui: no icon named "${source}". Known: ${ICON_NAMES.join(', ')}`)
  return shapes.map(([tag, attrs]) => s(tag, attrs))
}

/**
 * A Lucide icon at the house weight (the of-ico class sets the stroke). name is one of ICON_NAMES, or a Lucide
 * icon node (an array of [tag, attributes]). Decorative: the control around it carries the name.
 */
export function icon(name, size = 18) {
  const svg = s('svg', { class: 'of-ico', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, iconShapes(name))
  if (size !== 18) {
    svg.style.width = `${size}px`
    svg.style.height = `${size}px`
  }
  return svg
}

/* The two hatch patterns the uncertain look fills with, mounted once per page. */
function ensureDefs() {
  if (document.getElementById('of-ring-hatch')) return
  const defs = s('defs')
  if (!document.getElementById('of-hatch')) {
    defs.append(s('pattern', { id: 'of-hatch', width: 4, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
      s('rect', { width: 4, height: 4, fill: T.uncertain, opacity: 0.28 }), s('rect', { width: 1.6, height: 4, fill: T.uncertain })))
  }
  defs.append(s('pattern', { id: 'of-ring-hatch', width: 4, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
    s('rect', { width: 4, height: 4, fill: T.line }), s('rect', { width: 1.7, height: 4, fill: T.uncertain })))
  ;(document.body || document.documentElement).append(s('svg', { class: 'of-defs', width: 0, height: 0, 'aria-hidden': 'true', focusable: 'false' }, defs))
}

/* One shape per state, so state never rests on colour alone. active and idle belong to timeline pins only. */
const round = { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
const GLYPHS = {
  clear: [['circle', { cx: 8, cy: 8, r: 7, fill: T.clear }], ['path', { d: 'M4.7 8.2l2.3 2.2 4.3-4.7', fill: 'none', stroke: T.card, 'stroke-width': 1.8, ...round }]],
  building: [
    ['path', { d: 'M8 2.2l6.2 10.9H1.8z', fill: T.building, stroke: T.building, 'stroke-width': 2, 'stroke-linejoin': 'round' }],
    ['path', { d: 'M8 6v3.4', stroke: T.ink, 'stroke-width': 1.7, 'stroke-linecap': 'round' }],
    ['circle', { cx: 8, cy: 11.6, r: 0.95, fill: T.ink }],
  ],
  spilling: [
    ['path', { d: 'M8 1.6L14.4 8 8 14.4 1.6 8z', fill: T.spilling, stroke: T.spilling, 'stroke-width': 1.6, 'stroke-linejoin': 'round' }],
    ['path', { d: 'M5.4 8h5.2M8.4 5.8L10.6 8l-2.2 2.2', fill: 'none', stroke: T.card, 'stroke-width': 1.6, ...round }],
  ],
  blocked: [['path', { d: 'M5.1 1h5.8L15 5.1v5.8L10.9 15H5.1L1 10.9V5.1z', fill: T.blocked }], ['rect', { x: 4.2, y: 6.7, width: 7.6, height: 2.6, rx: 1, fill: T.card }]],
  uncertain: [
    ['circle', { cx: 8, cy: 8, r: 7, fill: T.card }],
    ['circle', { cx: 8, cy: 8, r: 6.4, fill: 'url(#of-hatch)', stroke: T.uncertain, 'stroke-width': 1.2 }],
    ['path', { d: 'M6.1 6.3a2 2 0 113.1 1.6c-.7.5-1.2.9-1.2 1.7', fill: 'none', stroke: T.ink, 'stroke-width': 1.6, 'stroke-linecap': 'round' }],
    ['circle', { cx: 8, cy: 11.9, r: 0.95, fill: T.ink }],
  ],
  active: [['circle', { cx: 8, cy: 8, r: 7, fill: T.system }], ['path', { d: 'M5 8h5.6M8.4 5.6L10.8 8l-2.4 2.4', fill: 'none', stroke: T.card, 'stroke-width': 1.7, ...round }]],
  idle: [['circle', { cx: 8, cy: 8, r: 5.2, fill: T.card, stroke: T.inkFaint, 'stroke-width': 1.8 }]],
}
const glyphShapes = (kind) => (GLYPHS[kind] || GLYPHS.uncertain).map(([tag, attrs]) => s(tag, attrs))

function sized(svg, size) {
  svg.style.width = `${size}px`
  svg.style.height = `${size}px`
  return svg
}
function glyph(kind, size, name) {
  ensureDefs()
  const naming = name ? { role: 'img', 'aria-label': name } : { 'aria-hidden': 'true' }
  return sized(s('svg', { class: 'of-glyph', viewBox: '0 0 16 16', focusable: 'false', ...naming }, glyphShapes(kind)), size)
}

/* Ring geometry in viewBox units, as in the twin's gauge (the ring is 52 px in the full marker). */
const RING = { box: 52, c: 26, r: 18, width: 5, overR: 24, overWidth: 2.5 }
const RING_LEN = 2 * Math.PI * RING.r
const OVER_LEN = 2 * Math.PI * RING.overR
const SPIN = `rotate(-90 ${RING.c} ${RING.c})`
const MARK_ICON = 18

/**
 * The mark of one state, in the two forms the twin draws and no other.
 *   stateMark('blocked')                  the 16 px shape: rail badges, card headers, timeline pins
 *   stateMark('blocked', 14, { word: true })   the shape with its word, as in a card header
 *   stateMark('blocked', 52, { ring: true })   the marker's ring in the state colour with the shape in its middle
 * Alone it is an image named by its word; pass { decorative: true } where the word is already beside it.
 * The two timeline pin shapes, 'active' (an action taken) and 'idle' (a note), have no word: they come
 * unnamed, for the caller to label.
 */
export function stateMark(state, size = 16, options = {}) {
  if (state === 'active' || state === 'idle') return glyph(state, size, null)
  const kind = stateOf(state)
  const word = STATE_WORD[kind]
  if (options.word) return h('span', { class: `of-state is-${kind}` }, glyph(kind, size, null), word)
  if (!options.ring) return glyph(kind, size, options.decorative ? null : word)
  ensureDefs()
  const naming = options.decorative ? { 'aria-hidden': 'true' } : { role: 'img', 'aria-label': word }
  const scale = MARK_ICON / 16
  return sized(s('svg', { class: 'of-statering', viewBox: `0 0 ${RING.box} ${RING.box}`, focusable: 'false', ...naming },
    s('circle', { cx: RING.c, cy: RING.c, r: RING.r, fill: 'none', stroke: kind === 'uncertain' ? 'url(#of-ring-hatch)' : T[kind], 'stroke-width': RING.width }),
    s('g', { transform: `translate(${RING.c - MARK_ICON / 2} ${RING.c - MARK_ICON / 2}) scale(${scale})` }, glyphShapes(kind))), size)
}

/** Arc of a ring between two fractions of a turn, clockwise from the top. */
function arcPath(r, from, to) {
  const a0 = from * Math.PI * 2
  const a1 = to * Math.PI * 2
  const point = (a) => `${(RING.c + r * Math.sin(a)).toFixed(2)} ${(RING.c - r * Math.cos(a)).toFixed(2)}`
  return `M ${point(a0)} A ${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${point(a1)}`
}
const AHEAD_GAP = 0.03

function forecastTick(from, to) {
  const line = { x1: RING.c, y1: RING.c - to, x2: RING.c, y2: RING.c - from }
  return s('g', { class: 'of-marker__tick' },
    s('line', { ...line, stroke: T.card, 'stroke-width': 4.6, 'stroke-linecap': 'round' }),
    s('line', { ...line, stroke: T.system, 'stroke-width': 2.2, 'stroke-dasharray': '2.5 1.5' }))
}

/**
 * The marker pill, one form for every place on every page: a ring that fills with the count and carries the
 * place's mark in its middle, the count over its limit, and the state as its shape and word.
 *   marker({ count: 5, limit: 5, state: 'spilling', label: 'Tills', icon: 'credit-card' })
 * Options: count, limit, unit (after the limit, for a measure that is not people), state, label (the place, for the
 * accessible name), icon (an ICON_NAMES name) or letter for the middle of the ring, compact (the 32 px ring for a
 * phone, the word kept), word (false drops the word, as the twin does with two stores side by side),
 * forecast (a predicted count, drawn as a dashed blue arc and tick), digits, alert (the place the open alert is
 * about), dim, hide, onSelect (makes the pill a button).
 * update(changes) takes any of them again. The world module's pin() places the element and draws its leader;
 * the state colour for the leader's end is the custom property --state on the element.
 */
export function marker(options = {}) {
  ensureDefs()
  let o = { count: 0, limit: 0, unit: '', state: 'clear', label: '', icon: null, letter: null, compact: false, word: true, forecast: null, digits: 0, alert: false, dim: false, hide: false, onSelect: null, ...options }
  const track = s('circle', { class: 'of-marker__track', cx: RING.c, cy: RING.c, r: RING.r, fill: 'none', stroke: T.line, 'stroke-width': RING.width })
  const arc = s('circle', { class: 'of-marker__arc of-marker__track', cx: RING.c, cy: RING.c, r: RING.r, fill: 'none', 'stroke-width': RING.width, 'stroke-linecap': 'round', 'stroke-dasharray': `0 ${RING_LEN}`, transform: SPIN })
  const over = s('circle', { class: 'of-marker__arc', cx: RING.c, cy: RING.c, r: RING.overR, fill: 'none', 'stroke-width': RING.overWidth, 'stroke-linecap': 'round', 'stroke-dasharray': `0 ${OVER_LEN}`, transform: SPIN })
  const aheadIn = s('path', { class: 'of-marker__ahead', fill: 'none', stroke: T.system, 'stroke-width': 2.4, 'stroke-dasharray': '2.6 2.4' })
  const aheadOut = s('path', { class: 'of-marker__ahead', fill: 'none', stroke: T.system, 'stroke-width': RING.overWidth, 'stroke-dasharray': '2.6 2.4' })
  const tickIn = forecastTick(RING.r - 4.2, RING.r + 4.2)
  const tickOut = forecastTick(RING.overR - 3, RING.overR + 3)
  const mark = s('g', { class: 'of-marker__mark' })
  const ring = s('svg', { class: 'of-marker__ring', viewBox: `0 0 ${RING.box} ${RING.box}`, 'aria-hidden': 'true', focusable: 'false' }, track, arc, over, aheadIn, aheadOut, tickIn, tickOut, mark)
  const num = h('span', { class: 'of-marker__num' })
  const cap = h('span', { class: 'of-marker__cap' })
  const glyphs = h('span', { class: 'of-marker__glyph' })
  const word = h('span', { class: 'of-marker__word' })
  const root = h(o.onSelect ? 'button' : 'div', { class: 'of-marker', type: o.onSelect ? 'button' : null, role: o.onSelect ? null : 'img' },
    ring, h('span', { class: 'of-marker__body' }, h('span', { class: 'of-marker__row' }, num, cap), h('span', { class: 'of-marker__state' }, glyphs, word)))
  if (o.onSelect) root.addEventListener('click', () => o.onSelect(o))

  const memo = { state: '', mark: '', shown: null, frame: 0, pulse: false }
  const showCount = (value) => { num.textContent = value === null ? DASH : value.toFixed(o.digits) }

  /* The number ticks toward its target, as in the twin; with reduced motion, or with decimals, it is set at once. */
  function tickTo(target) {
    cancelAnimationFrame(memo.frame)
    if (target === null || memo.shown === null || o.digits > 0 || still()) { memo.shown = target; showCount(target); return }
    let last = performance.now()
    const step = (now) => {
      // A frame's timestamp is when the frame began, which can be before the call that started this tick.
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
      last = now
      memo.shown += (target - memo.shown) * (1 - Math.exp(-9 * dt))
      if (Math.abs(target - memo.shown) < 0.5) { memo.shown = target; showCount(target); return }
      showCount(Math.round(memo.shown))
      memo.frame = requestAnimationFrame(step)
    }
    memo.frame = requestAnimationFrame(step)
  }

  function write() {
    const kind = stateOf(o.state)
    const blind = kind === 'uncertain'
    root.className = `of-marker is-${kind}`
    root.dataset.compact = o.compact ? '1' : '0'
    root.dataset.word = o.word ? '1' : '0'
    root.dataset.blind = blind ? '1' : '0'
    root.dataset.alert = o.alert ? '1' : '0'
    root.dataset.dim = o.dim ? '1' : '0'
    root.dataset.hide = o.hide ? '1' : '0'
    if (kind !== memo.state) {
      if (memo.state) { memo.pulse = !memo.pulse; root.dataset.pulse = memo.pulse ? 'a' : 'b' }
      memo.state = kind
      track.setAttribute('stroke', blind ? 'url(#of-ring-hatch)' : T.line)
      arc.setAttribute('stroke', T[kind])
      over.setAttribute('stroke', T[kind])
      glyphs.replaceChildren(glyph(kind, 13, null))
      word.textContent = STATE_WORD[kind]
    }
    const markKey = o.icon ? `i:${Array.isArray(o.icon) ? 'node' : o.icon}` : `l:${o.letter ?? o.label.charAt(0).toUpperCase()}`
    if (markKey !== memo.mark) {
      memo.mark = markKey
      mark.replaceChildren(o.icon
        ? s('svg', { x: RING.c - MARK_ICON / 2, y: RING.c - MARK_ICON / 2, width: MARK_ICON, height: MARK_ICON, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.1, ...round }, iconShapes(o.icon))
        : s('text', { x: RING.c, y: RING.c, 'text-anchor': 'middle', 'dominant-baseline': 'central', text: markKey.slice(2) }))
    }
    tickTo(blind ? null : Number(o.count))
    cap.textContent = `/${o.limit}${o.unit ? ` ${o.unit}` : ''}`

    const f = blind || o.limit <= 0 ? 0 : o.count / o.limit
    const inner = Math.min(f, 1)
    const outer = clamp(f - 1, 0, 1)
    arc.style.strokeDasharray = `${(inner * RING_LEN).toFixed(2)} ${RING_LEN.toFixed(2)}`
    arc.style.opacity = inner > 0.004 ? '1' : '0'
    over.style.strokeDasharray = `${(outer * OVER_LEN).toFixed(2)} ${OVER_LEN.toFixed(2)}`
    over.style.opacity = outer > 0.004 ? '1' : '0'

    /* The forecast: a dashed arc running on from the count, ending in a tick. Past the limit it runs on the outer lap. */
    const known = !blind && o.limit > 0 && o.forecast !== null && o.forecast !== undefined
    const now = known ? Math.min(f, 1.98) : 0
    const ahead = known ? Math.min(Math.round(o.forecast) / o.limit, 1.98) : -1
    const lapTwo = ahead > 1
    const shown = lapTwo ? tickOut : tickIn
    const hidden = lapTwo ? tickIn : tickOut
    shown.style.transform = `rotate(${((lapTwo ? ahead - 1 : Math.max(ahead, 0)) * 360).toFixed(1)}deg)`
    shown.style.opacity = ahead < 0 ? '0' : '1'
    hidden.style.opacity = '0'
    const innerFrom = now + AHEAD_GAP
    const innerTo = Math.min(ahead, 1)
    const drawIn = ahead >= 0 && innerTo - innerFrom > 0.02
    if (drawIn) aheadIn.setAttribute('d', arcPath(RING.r, innerFrom, innerTo))
    aheadIn.style.opacity = drawIn ? '1' : '0'
    const outerFrom = Math.max(now - 1 + AHEAD_GAP, 0)
    const outerTo = ahead - 1
    const drawOut = outerTo - outerFrom > 0.02
    if (drawOut) aheadOut.setAttribute('d', arcPath(RING.overR, outerFrom, outerTo))
    aheadOut.style.opacity = drawOut ? '1' : '0'

    const reading = blind ? 'not known' : `${Number(o.count).toFixed(o.digits)} of ${o.limit}${o.unit ? ` ${o.unit}` : ''}`
    root.setAttribute('aria-label', `${o.label ? `${o.label}: ` : ''}${reading}, ${STATE_WORD[kind]}`)
  }

  root.update = (changes = {}) => { o = { ...o, ...changes }; write(); return root }
  write()
  return root
}

/**
 * The scenario clock of the brand card: elapsed in ink, the length faint, both m:ss.
 *   brand.append(h('span', { class: 'of-divider' }), clock(95, 180))   reads 1:35 / 3:00
 * update(elapsedS, totalS) writes only when the text changes.
 */
export function clock(elapsedS = 0, totalS = 0, options = {}) {
  const now = h('span', { class: 'of-strong' })
  const total = h('span', { class: 'of-faint' })
  const root = h('span', { class: 'of-brand__clock', role: 'timer', 'aria-label': options.label || 'Scenario time' }, now, total)
  root.update = (elapsed, length = totalS) => {
    const a = mmss(elapsed)
    const b = ` / ${mmss(length)}`
    if (now.textContent !== a) now.textContent = a
    if (total.textContent !== b) total.textContent = b
    return root
  }
  return root.update(elapsedS, totalS)
}

/* Timeline geometry in viewBox units, as in the twin. */
const TL = { w: 1000, h: 64 }
const TICK_STEPS = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600]
const MARK_PX = 14
const MARK_LANES = 3
let playBarCount = 0

const asLines = (value) => (!value || !value.length ? [] : Array.isArray(value[0][0]) ? value : [value])
const asPoints = (line) => line.map((p, i) => (Array.isArray(p) ? p : [i, p]))

/**
 * The play bar: play or pause, speed chips where there is more than one speed, reset, and a track with the record
 * drawn solid up to the playhead, what lies ahead as grey dashes, blocked spans, event pins and the axis with its unit.
 *   playBar({ duration: 180, time: 120, speeds: [1, 2, 4], series: waitingPerSecond, forecast: [[120, 9], [180, 3]],
 *     bands: [[85, 120]], events: [{ t: 85, kind: 'blocked', label: 'Walkway blocked' }], unit: 'm:ss',
 *     onPlay: (playing) => {}, onSeek: (t) => {}, onSpeed: (v) => {}, onReset: () => {} })
 * series is the record: values one per second, or [t, value] pairs. forecast is one such line or several, always
 * dashed. unit is 's', 'min' or 'm:ss'. stepped draws counts as steps. The bar keeps its own playing, speed and
 * time and tells the page through the callbacks; the page moves the clock with update({ time }).
 * The axis label under the playhead steps aside, so the knob never sits on a number.
 */
export function playBar(options = {}) {
  let o = { duration: 60, time: 0, playing: false, speeds: [], speed: null, series: [], forecast: [], bands: [], events: [], unit: 's', ticks: null, stepped: false, max: null, keyStep: null, label: 'Timeline', playLabel: 'Play', onPlay: null, onSeek: null, onSpeed: null, onReset: null, ...options }
  if (o.speed === null && o.speeds.length) o = { ...o, speed: o.speeds[0] }
  const id = `of-tl-${++playBarCount}`
  let dragS = null
  let width = 0
  let drawn = {}

  const play = h('button', { type: 'button', class: 'of-tl__play' })
  const seg = h('div', { class: 'of-seg', role: 'radiogroup', 'aria-label': 'Speed' })
  const reset = h('button', { type: 'button', class: 'of-iconbtn', 'aria-label': 'Reset', 'data-tip': 'Reset', 'data-tip-pos': 'above' }, icon('rotate-ccw'))
  const transport = h('div', { class: 'of-tl__transport' }, play)

  const pastRect = s('rect', { x: 0, y: 0, width: 0, height: TL.h })
  const aheadRect = s('rect', { x: 0, y: 0, width: TL.w, height: TL.h })
  const area = s('path', { class: 'of-tl__arrival', 'clip-path': `url(#${id}-past)` })
  const planFill = s('path', { class: 'of-tl__plan-fill' })
  const plan = s('path', { class: 'of-tl__plan' })
  const bands = s('g')
  const forecast = s('path', { class: 'of-tl__plan' })
  const observed = s('path', { class: 'of-tl__observed', 'clip-path': `url(#${id}-past)` })
  const svg = s('svg', { class: 'of-tl__svg', viewBox: `0 0 ${TL.w} ${TL.h}`, preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' },
    s('defs', null, s('clipPath', { id: `${id}-past` }, pastRect), s('clipPath', { id: `${id}-ahead` }, aheadRect)),
    area, s('g', { class: 'of-tl__ahead', 'clip-path': `url(#${id}-ahead)` }, planFill, plan), bands, forecast, observed)
  const marks = h('span', { class: 'of-tl__marks' })
  const bubble = h('span', { class: 'of-tl__bubble', hidden: true })
  const head = h('span', { class: 'of-tl__head' }, h('span', { class: 'of-tl__knob' }), bubble)
  const axis = h('span', { class: 'of-tl__axis', 'aria-hidden': 'true' })
  const chart = h('div', { class: 'of-tl__chart', role: 'slider', tabindex: 0, 'aria-valuemin': 0 }, svg, marks, head, axis)
  const root = h('section', { class: 'of-timeline of-card' }, transport, chart)

  const x = (t) => (o.duration > 0 ? (t / o.duration) * TL.w : 0)
  const pct = (t) => `${clamp(o.duration > 0 ? t / o.duration : 0, 0, 1) * 100}%`
  const tickLabel = (t, last) => (o.unit === 'm:ss' ? mmss(t) : `${o.unit === 'min' ? t / 60 : t}${last ? ` ${o.unit}` : ''}`)

  function linePath(points, y) {
    let d = ''
    points.forEach(([t, v], i) => {
      const px = x(t).toFixed(1)
      const py = y(v).toFixed(1)
      d += i === 0 ? `M${px} ${py}` : o.stepped ? `H${px}V${py}` : `L${px} ${py}`
    })
    return d
  }

  function drawChart() {
    const record = asPoints(o.series)
    const lines = asLines(o.forecast).map(asPoints)
    const top = (o.max ?? Math.max(1, ...record.map((p) => p[1]), ...lines.flat().map((p) => p[1]))) * 1.08
    const y = (v) => TL.h - 2 - (v / top) * (TL.h - 8)
    const d = record.length ? linePath(record, y) : ''
    const closed = record.length ? `${d}L${x(record[record.length - 1][0]).toFixed(1)} ${TL.h}L${x(record[0][0]).toFixed(1)} ${TL.h}Z` : ''
    area.setAttribute('d', closed)
    planFill.setAttribute('d', closed)
    plan.setAttribute('d', d)
    observed.setAttribute('d', d)
    forecast.setAttribute('d', lines.map((line) => linePath(line, y)).join(''))
    bands.replaceChildren(...o.bands.map(([a, b]) => s('rect', { class: 'of-tl__band', x: x(a).toFixed(1), y: 0, width: Math.max(2, x(b) - x(a)).toFixed(1), height: TL.h })))

    const every = TICK_STEPS.find((step) => o.duration / step <= 4) || o.duration
    const ticks = o.ticks || Array.from({ length: Math.floor(o.duration / every) + 1 }, (_, i) => i * every)
    axis.replaceChildren(...ticks.map((t, i) => { const label = h('span', { text: tickLabel(t, i === ticks.length - 1) }); label.style.left = pct(t); label.dataset.t = String(t); return label }))
  }

  /* An event pin too close to the one before it drops a row, so none covers another. */
  function drawMarks() {
    const lastX = []
    const sorted = [...o.events].sort((a, b) => a.t - b.t)
    marks.replaceChildren(...sorted.map((event) => {
      const px = (event.t / o.duration) * (width || TL.w)
      let lane = 0
      while (lane < MARK_LANES - 1 && lastX[lane] !== undefined && px - lastX[lane] < MARK_PX) lane += 1
      lastX[lane] = px
      const action = event.kind === 'active'
      const pin = h('span', { class: `of-tl__mark${action ? ' of-tl__mark--action' : ''}`, 'data-lane': lane, title: event.label || null }, glyph(event.kind, 12, null))
      pin.style.left = pct(event.t)
      return pin
    }))
  }

  /* The label whose box the knob would touch is hidden until the playhead has moved on. */
  function clearAxis(headS) {
    if (!width) return
    const hx = clamp(headS / o.duration, 0, 1) * width
    const labels = [...axis.children]
    labels.forEach((label, i) => {
      const tx = (Number(label.dataset.t) / o.duration) * width
      const w = label.offsetWidth
      const left = i === 0 ? tx : i === labels.length - 1 ? tx - w : tx - w / 2
      label.dataset.away = hx + 13 > left && hx - 13 < left + w ? '1' : '0'
    })
  }

  function writeTime() {
    const headS = dragS ?? o.time
    head.style.left = pct(headS)
    const nowX = x(clamp(o.time, 0, o.duration))
    pastRect.setAttribute('width', nowX.toFixed(1))
    aheadRect.setAttribute('x', nowX.toFixed(1))
    aheadRect.setAttribute('width', (TL.w - nowX).toFixed(1))
    chart.setAttribute('aria-valuenow', String(Math.round(headS)))
    chart.setAttribute('aria-valuetext', mmss(headS))
    bubble.hidden = dragS === null
    if (dragS !== null) bubble.textContent = mmss(dragS)
    chart.classList.toggle('is-dragging', dragS !== null)
    clearAxis(headS)
  }

  function write() {
    root.setAttribute('aria-label', o.label)
    chart.setAttribute('aria-label', `${o.label}, time`)
    chart.setAttribute('aria-valuemax', String(o.duration))
    play.setAttribute('aria-label', o.playing ? 'Pause' : o.playLabel)
    if (drawn.playing !== o.playing) play.replaceChildren(icon(o.playing ? 'pause' : 'play', 20))
    if (drawn.speeds !== o.speeds) {
      seg.replaceChildren(...o.speeds.map((v) => h('button', { type: 'button', role: 'radio', 'data-speed': v, 'aria-label': `${v} times speed`, text: `${v}×`, onclick: () => { o = { ...o, speed: v }; write(); o.onSpeed?.(v) } })))
      transport.replaceChildren(...[play, o.speeds.length > 1 ? seg : null, o.onReset ? reset : null].filter(Boolean))
    }
    for (const button of seg.children) button.setAttribute('aria-checked', String(Number(button.dataset.speed) === o.speed))
    if (drawn.series !== o.series || drawn.forecast !== o.forecast || drawn.bands !== o.bands || drawn.duration !== o.duration || drawn.max !== o.max || drawn.ticks !== o.ticks || drawn.unit !== o.unit) drawChart()
    if (drawn.events !== o.events || drawn.duration !== o.duration || drawn.width !== width) drawMarks()
    drawn = { ...o, width }
    writeTime()
  }

  const seek = (t) => {
    const next = clamp(Math.round(t), 0, o.duration)
    o = { ...o, time: next }
    writeTime()
    o.onSeek?.(next)
  }
  const timeAt = (clientX) => {
    const box = chart.getBoundingClientRect()
    return box.width ? clamp((clientX - box.left) / box.width, 0, 1) * o.duration : 0
  }
  play.addEventListener('click', () => { o = { ...o, playing: !o.playing }; write(); o.onPlay?.(o.playing) })
  reset.addEventListener('click', () => o.onReset?.())
  chart.addEventListener('pointerdown', (e) => { chart.setPointerCapture(e.pointerId); dragS = timeAt(e.clientX); seek(dragS) })
  chart.addEventListener('pointermove', (e) => { if (dragS !== null) { dragS = timeAt(e.clientX); seek(dragS) } })
  const release = () => { if (dragS !== null) { dragS = null; writeTime() } }
  chart.addEventListener('pointerup', release)
  chart.addEventListener('pointercancel', release)
  chart.addEventListener('keydown', (e) => {
    const unit = o.keyStep ?? Math.max(1, Math.round(o.duration / 60))
    const step = { ArrowRight: unit, ArrowUp: unit, ArrowLeft: -unit, ArrowDown: -unit, PageUp: unit * 10, PageDown: -unit * 10, Home: -o.duration, End: o.duration }[e.key]
    if (!step) return
    e.preventDefault()
    seek(o.time + step)
  })
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => { width = chart.clientWidth; drawMarks(); drawn = { ...drawn, width }; clearAxis(dragS ?? o.time) }).observe(chart)
  }

  root.update = (changes = {}) => {
    const keys = Object.keys(changes)
    o = { ...o, ...changes }
    if (keys.length === 1 && keys[0] === 'time') writeTime()
    else write()
    return root
  }
  write()
  return root
}

const MARK_NAME = { sim: 'simulated', measured: 'measured' }
function provenanceMark(kind) {
  return s('svg', { class: kind === 'measured' ? 'of-measuredmark' : 'of-simmark', viewBox: '0 0 10 10', role: 'img', 'aria-label': MARK_NAME[kind] }, s('circle', { cx: 5, cy: 5, r: 3.6 }))
}

/**
 * The totals card of the bottom right corner: three figures at most. Order on every page: Blocked, Wait, then one
 * figure of the page's own.
 *   totals([
 *     { id: 'blocked', icon: 'footprints', label: 'Blocked', value: '0:35', info: 'Walkway blocked so far, min:sec', mark: 'sim' },
 *     { id: 'wait', icon: 'hourglass', label: 'Wait', value: '0:24', info: 'Average checkout wait, min:sec', mark: 'sim' },
 *     { id: 'lanes', icon: 'credit-card', label: 'Lanes', value: 1, unit: '/2', info: 'Lanes open', mark: 'sim' },
 *   ])
 * info is the tooltip (no page words); mark is 'sim' or 'measured', the provenance dot after the label.
 * update({ blocked: '1:15', lanes: { value: 2, unit: '/2' } }) writes values by id; update(null, { stale: true })
 * greys the card and stamps it Last known, as the twin does while the link is lost.
 */
export function totals(cells = [], options = {}) {
  const nums = new Map()
  const stamp = h('span', { class: 'of-pill of-pill--uncertain of-headline__stamp', hidden: true, text: 'Last known' })
  const root = h('section', { class: 'of-headline of-card', 'aria-label': options.label || 'Totals' }, stamp,
    h('div', { class: 'of-headline__cells' }, cells.map((cell, i) => {
      const num = h('span', { class: 'of-num of-headline__num' })
      nums.set(cell.id ?? i, num)
      return h('div', { class: 'of-headline__cell', 'data-tip': cell.info || null, 'data-tip-pos': cell.info ? (i === cells.length - 1 && cells.length > 1 ? 'above-end' : 'above') : null },
        h('span', { class: 'of-label of-headline__label' }, cell.icon ? icon(cell.icon, 14) : null, cell.label, cell.mark ? provenanceMark(cell.mark) : null), num)
    })))
  const writeCell = (num, cell) => {
    const next = cell !== null && typeof cell === 'object' ? cell : { value: cell }
    num.replaceChildren(String(next.value ?? DASH), next.unit ? h('span', { class: 'of-headline__unit', text: next.unit }) : '')
  }
  cells.forEach((cell, i) => writeCell(nums.get(cell.id ?? i), cell))
  root.update = (values, state = {}) => {
    for (const [key, value] of Object.entries(values || {})) {
      const num = nums.get(key) ?? nums.get(Number(key))
      if (num) writeCell(num, value)
    }
    if ('stale' in state) { root.classList.toggle('is-stale', Boolean(state.stale)); stamp.hidden = !state.stale }
    return root
  }
  return root.update(null, { stale: Boolean(options.stale) })
}

/**
 * The left rail: places with their state badge, then, under a divider, the view and layer switches.
 *   rail({
 *     label: 'Places',
 *     places: [{ id: 'tills', icon: 'credit-card', label: 'Tills', state: 'spilling', tip: 'Checkout' }],
 *     tools: [{ id: 'plan', icon: 'map', label: 'Plan', pressed: false }, { id: 'zoom', icon: 'zoom-in', label: 'Zoom' }],
 *     selected: null, onSelect: (id) => {}, onTool: (id, pressed) => {},
 *   })
 * Pressing the selected place again clears the selection (onSelect(null)), as in the twin. A tool with a pressed
 * value is a switch; without one it is a plain action. update({ states: { tills: 'clear' }, selected: 'tills',
 * tools: { plan: true } }) writes what changed.
 */
export function rail(options = {}) {
  let o = { label: 'Places', places: [], tools: [], selected: null, onSelect: null, onTool: null, ...options }
  let states = Object.fromEntries(o.places.map((p) => [p.id, p.state]))
  let pressed = Object.fromEntries(o.tools.filter((t) => typeof t.pressed === 'boolean').map((t) => [t.id, t.pressed]))
  const placeButtons = new Map()
  const toolButtons = new Map()

  const places = o.places.map((place) => {
    const dot = h('span', { class: 'of-rail__dot' })
    const button = h('button', { type: 'button', class: 'of-rail__btn', 'data-id': place.id, 'data-tip': place.tip || place.label, 'data-tip-pos': 'right' },
      h('span', { class: 'of-rail__disc' }, icon(place.icon, 20), dot), h('span', { class: 'of-rail__label', text: place.label }))
    button.addEventListener('click', () => { o = { ...o, selected: o.selected === place.id ? null : place.id }; write(); o.onSelect?.(o.selected) })
    placeButtons.set(place.id, { button, dot, place, shown: null })
    return button
  })
  const tools = o.tools.map((tool) => {
    const button = h('button', { type: 'button', class: 'of-rail__btn of-rail__btn--tool', 'data-id': tool.id, 'aria-label': tool.name || tool.label, 'data-tip': tool.tip || tool.name || tool.label, 'data-tip-pos': 'right' },
      h('span', { class: 'of-rail__disc' }, icon(tool.icon, 20)), h('span', { class: 'of-rail__label', text: tool.label }))
    button.addEventListener('click', () => {
      const isSwitch = tool.id in pressed
      if (isSwitch) { pressed = { ...pressed, [tool.id]: !pressed[tool.id] }; write() }
      o.onTool?.(tool.id, isSwitch ? pressed[tool.id] : undefined)
    })
    toolButtons.set(tool.id, button)
    return button
  })
  const root = h('nav', { class: 'of-rail of-card', 'aria-label': o.label }, places, tools.length ? h('span', { class: 'of-rail__rule', 'aria-hidden': 'true' }) : null, tools)

  function write() {
    for (const [id, entry] of placeButtons) {
      const kind = states[id] ? stateOf(states[id]) : null
      if (kind !== entry.shown) {
        entry.shown = kind
        entry.dot.replaceChildren(...(kind ? [glyph(kind, 16, null)] : []))
        entry.dot.hidden = !kind
      }
      entry.button.setAttribute('aria-pressed', String(o.selected === id))
      entry.button.setAttribute('aria-label', `${entry.place.name || entry.place.tip || entry.place.label}${kind ? `: ${STATE_WORD[kind]}` : ''}`)
    }
    for (const [id, button] of toolButtons) if (id in pressed) button.setAttribute('aria-pressed', String(pressed[id]))
  }
  root.update = (changes = {}) => {
    if (changes.states) states = { ...states, ...changes.states }
    if (changes.tools) pressed = { ...pressed, ...changes.tools }
    if ('selected' in changes) o = { ...o, selected: changes.selected }
    write()
    return root
  }
  write()
  return root
}

/**
 * A stepper: one live number with a button either side, as on the twin's checkout card.
 *   stepper({ label: 'Alert at', icon: 'bell-ring', value: 2, min: 1, max: 8, unit: 'people', onChange: (v) => {} })
 * As the twin has it, it is the footer of a padded card (it bleeds to the card's edges under a rule);
 * inline: true drops the bleed and the rule for use anywhere else. values: [3, 6, 12] steps through a fixed
 * list in place of min, max and step. update({ value, min, max }).
 */
export function stepper(options = {}) {
  let o = { label: '', icon: null, value: 0, min: 0, max: 10, step: 1, values: null, unit: '', tip: null, inline: false, fewer: 'Fewer', more: 'More', onChange: null, ...options }
  if (o.values) o = { ...o, min: o.values[0], max: o.values[o.values.length - 1] }
  const value = h('span', { class: 'of-num of-stepper__value', 'aria-live': 'polite' })
  const less = h('button', { type: 'button', class: 'of-iconbtn of-stepper__btn', 'aria-label': `${o.fewer}${o.unit ? ` ${o.unit}` : ''}` }, icon('minus', 16))
  const more = h('button', { type: 'button', class: 'of-iconbtn of-stepper__btn', 'aria-label': `${o.more}${o.unit ? ` ${o.unit}` : ''}` }, icon('plus', 16))
  const root = h('div', { class: `of-stepper${o.inline ? ' of-stepper--inline' : ''}`, role: 'group' },
    h('span', { class: 'of-label of-stepper__label', 'data-tip': o.tip, 'data-tip-pos': o.tip ? 'above' : null }, o.icon ? icon(o.icon, 16) : null, o.label),
    less, value, more, o.unit ? h('span', { class: 'of-label', text: o.unit }) : null)
  function write() {
    value.textContent = String(o.value)
    less.disabled = o.value <= o.min
    more.disabled = o.value >= o.max
    root.setAttribute('aria-label', `${o.label}: ${o.value}${o.unit ? ` ${o.unit}` : ''}`)
  }
  const move = (by) => {
    const at = o.values ? o.values.indexOf(o.value) : -1
    const next = o.values ? o.values[clamp(at + Math.sign(by), 0, o.values.length - 1)] : clamp(o.value + by, o.min, o.max)
    if (next === o.value) return
    o = { ...o, value: next }
    write()
    o.onChange?.(next)
  }
  less.addEventListener('click', () => move(-o.step))
  more.addEventListener('click', () => move(o.step))
  root.update = (changes = {}) => {
    o = { ...o, ...changes }
    if (o.values) o = { ...o, min: o.values[0], max: o.values[o.values.length - 1] }
    write()
    return root
  }
  write()
  return root
}

/**
 * One option of a decision, as a row of the twin's decision card: icon, name, the predicted figure, a segmented
 * bar drawn to scale with a tick where the baseline ends, the saving, and the word Recommended inside the row.
 *   optionRow({ id: 'two', icon: 'square-plus', name: 'Open lane 2', value: '0:40', share: 0.67, ref: 1,
 *     saved: ['saves', '0:20'], recommended: true, selected: true, onSelect: (id) => {} })
 * share and ref are fractions of the track. saved is [word, figure] in reading order with the figure second
 * ('saves' '0:20'), figure first for a count (['3', 'fewer'], figureFirst: true), or a plain string for a row that
 * gains nothing. disabled with reason greys the row and prints the reason in place of the figure.
 * Most pages want optionList, which works the bars out. update(changes).
 */
export function optionRow(options = {}) {
  let o = { id: '', icon: 'circle-slash', name: '', value: '', share: null, ref: null, saved: null, figureFirst: false, recommended: false, selected: false, disabled: false, reason: '', label: null, onSelect: null, ...options }
  const badge = h('span', { class: 'of-opt__badge', text: 'Recommended' })
  const iconBox = h('span', { class: 'of-opt__icon' })
  const name = h('span', { class: 'of-opt__name' })
  const value = h('span', { class: 'of-opt__value of-pred' })
  const reason = h('span', { class: 'of-opt__reason of-label' })
  const bar = h('span', { class: 'of-opt__bar' })
  const ref = h('span', { class: 'of-opt__ref' })
  const track = h('span', { class: 'of-opt__track' }, bar, ref)
  const saved = h('span', { class: 'of-opt__saved of-label' })
  const root = h('button', { type: 'button', role: 'radio', class: 'of-opt' }, badge, iconBox, name, value, reason, track, saved)
  root.addEventListener('click', () => { if (!o.disabled) o.onSelect?.(o.id) })
  let shownIcon = null

  function write() {
    const scored = o.share !== null && o.share !== undefined
    root.className = `of-opt${o.selected ? ' is-selected' : ''}${o.disabled ? ' is-blocked' : ''}${o.recommended && !o.disabled ? ' is-rec' : ''}${scored ? '' : ' is-plain'}`
    root.disabled = o.disabled
    root.setAttribute('aria-checked', String(o.selected))
    root.dataset.id = o.id
    badge.hidden = !(o.recommended && !o.disabled)
    if (shownIcon !== o.icon) { shownIcon = o.icon; iconBox.replaceChildren(icon(o.icon)) }
    name.textContent = o.name
    value.textContent = o.value
    value.hidden = o.disabled || !scored
    reason.textContent = o.reason
    reason.hidden = !o.disabled
    track.hidden = !scored
    bar.hidden = o.disabled
    bar.style.width = `${Math.max(1.5, clamp(o.share ?? 0, 0, 1) * 100)}%`
    ref.hidden = o.disabled || o.ref === null || o.ref === undefined
    ref.style.left = `${clamp(o.ref ?? 0, 0, 1) * 100}%`
    const parts = Array.isArray(o.saved) ? o.saved : o.saved ? [o.saved] : []
    const figure = Array.isArray(o.saved) ? (o.figureFirst ? 0 : 1) : -1
    saved.replaceChildren(...parts.map((part, i) => h('span', { class: i === figure ? 'of-strong' : null, text: part })))
    saved.hidden = !scored || o.disabled || !parts.length
    saved.classList.toggle('is-less', figure >= 0 && parts[0] !== 'adds' && parts[1] !== 'more')
    const said = o.disabled ? `Unavailable: ${o.reason}` : `${o.value}${parts.length ? `, ${parts.join(' ')}` : ''}`
    root.setAttribute('aria-label', o.label || `${o.name}${o.recommended ? ', recommended' : ''}. ${said}`)
  }
  root.update = (changes = {}) => { o = { ...o, ...changes }; write(); return root }
  write()
  return root
}

/**
 * The option comparison of a decision card: one heading over the figures (what they are, then the unit) and a
 * row for each option, bars on one scale.
 *   optionList({
 *     label: 'Lanes for the next minute', head: 'Walkway blocked', unit: 'min:sec', scale: 60,
 *     options: [
 *       { id: 'two', icon: 'square-plus', name: 'Open lane 2', value: 40, recommended: true },
 *       { id: 'one', icon: 'circle-slash', name: 'Keep one lane', value: 60, baseline: true },
 *     ],
 *     selected: 'two', onSelect: (id) => {},
 *   })
 * value is a number; format (default m:ss) prints it and the saving against the option marked baseline. scale is
 * the value the full track stands for (default: a little past the largest value). count: true is for a count of
 * people or things: the figure prints whole and the saving as '3 fewer' instead of 'saves 0:20'. lead is an
 * element for the start of the heading row.
 * update({ options, selected }) rewrites the rows in place.
 */
export function optionList(options = {}) {
  let o = { label: 'Options', head: '', unit: '', lead: null, options: [], selected: null, format: null, scale: null, count: false, onSelect: null, ...options }
  const whole = (value) => String(Math.round(value))
  const rows = new Map()
  const head = h('div', { class: 'of-opts__top' }, o.lead, h('span', { class: 'of-opts__head' }, o.head, o.unit ? h('span', { class: 'of-label of-opts__unit', text: o.unit }) : null))
  const root = h('div', { class: 'of-opts', role: 'radiogroup', 'aria-label': o.label }, o.head ? head : null)
  const pick = (id) => { o = { ...o, selected: id }; write(); o.onSelect?.(id) }

  function write() {
    const usable = o.options.filter((option) => !option.disabled)
    const base = usable.find((option) => option.baseline)
    const full = o.scale ?? Math.max(1, ...usable.map((option) => option.value)) * 1.15
    const format = o.format || (o.count ? whole : mmss)
    const seen = new Set()
    o.options.forEach((option) => {
      const gain = base && !option.disabled && !option.baseline ? base.value - option.value : 0
      const saved = option.note || (gain === 0 ? null : o.count ? [whole(Math.abs(gain)), gain > 0 ? 'fewer' : 'more'] : [gain > 0 ? 'saves' : 'adds', format(Math.abs(gain))])
      const row = { id: option.id, icon: option.icon, name: option.name, value: format(option.value), share: option.value / full, ref: base ? base.value / full : null, saved, figureFirst: o.count, recommended: Boolean(option.recommended), selected: option.id === o.selected, disabled: Boolean(option.disabled), reason: option.reason || '', onSelect: pick }
      if (rows.has(option.id)) rows.get(option.id).update(row)
      else rows.set(option.id, optionRow(row))
      root.append(rows.get(option.id))
      seen.add(option.id)
    })
    for (const [id, row] of rows) if (!seen.has(id)) { row.remove(); rows.delete(id) }
  }
  root.update = (changes = {}) => { o = { ...o, ...changes }; write(); return root }
  write()
  return root
}

/*
 * The one lane model, for the concourse and the console. A single waiting line feeds the staffed tills: people
 * join through the minute and each open lane calls one person every ten seconds. Durations use the state during
 * each second, before arrivals and service at the next second boundary. Moved here from public/model.js (the
 * concourse) and public/flow.js (the console), which held the same arithmetic twice; no number has changed.
 */
const QUEUE_ZONE = 5
const PASSAGE_ZONE = 3
const START_WAITING = 3
const CALM_ARRIVALS = 6
const RUSH_ARRIVALS = 12
const DEFAULT_ARRIVALS = 6
const ARRIVAL_CHOICES = [3, 6, 12]
const CALL_EVERY_S = 10
const MINUTE_S = 60

/** One minute, second by second. steps[i] is the state at the end of second i + 1. */
function runMinute(startWaiting, arrivals, lanes, seconds = MINUTE_S) {
  let waiting = startWaiting
  let passageSeconds = 0
  let entranceSeconds = 0
  let served = 0
  const steps = []
  for (let second = 1; second <= seconds; second++) {
    if (waiting > QUEUE_ZONE) passageSeconds++
    if (waiting > QUEUE_ZONE + PASSAGE_ZONE) entranceSeconds++
    const joined = Math.floor(second * arrivals / MINUTE_S) - Math.floor((second - 1) * arrivals / MINUTE_S)
    waiting += joined
    let called = 0
    if (second % CALL_EVERY_S === 0) {
      called = Math.min(waiting, lanes)
      served += called
      waiting -= called
    }
    steps.push({ waiting, joined, called, passageSeconds, entranceSeconds })
  }
  return { waiting, arrivals: Math.floor(seconds * arrivals / MINUTE_S), served, lanes, passageSeconds, entranceSeconds, steps }
}

/** The same minute without its record: what public/model.js returned. */
function simulateMinute(startWaiting, arrivals, lanes, seconds = MINUTE_S) {
  const { steps, ...summary } = runMinute(startWaiting, arrivals, lanes, seconds)
  return summary
}

/** The floor as a whole: blocked once anyone stands in the passage, building from three quarters of the queue zone. */
function floorState(waiting) {
  return waiting > QUEUE_ZONE ? 'blocked' : waiting >= QUEUE_ZONE * 0.75 ? 'building' : 'clear'
}

/**
 * The same count split across the three places, each with its own state: the first five people fit in the queue
 * zone, the next three stand in the passage and anyone after that reaches the entrance. A queue past its zone is
 * spilling, and anyone standing in a public route blocks it.
 */
function zoneReadings(waiting) {
  const passage = clamp(waiting - QUEUE_ZONE, 0, PASSAGE_ZONE)
  const entrance = Math.max(0, waiting - QUEUE_ZONE - PASSAGE_ZONE)
  const queue = Math.min(QUEUE_ZONE, waiting)
  return {
    checkout: { count: queue, capacity: QUEUE_ZONE, state: waiting > QUEUE_ZONE ? 'spilling' : queue >= QUEUE_ZONE * 0.75 ? 'building' : 'clear' },
    passage: { count: passage, capacity: PASSAGE_ZONE, state: passage ? 'blocked' : 'clear' },
    entrance: { count: entrance, capacity: PASSAGE_ZONE, state: entrance ? 'blocked' : 'clear' },
  }
}

const PLACES = [
  { id: 'checkout', label: 'Tills', icon: 'credit-card' },
  { id: 'passage', label: 'Walkway', icon: 'footprints' },
  { id: 'entrance', label: 'Entrance', icon: 'door-open' },
]

/** The three places as marker() options: count, limit, state, label and icon. known: false makes all three uncertain. */
function places(waiting, known = true) {
  const zones = zoneReadings(waiting)
  return PLACES.map((place) => ({ ...place, count: zones[place.id].count, limit: zones[place.id].capacity, state: known ? zones[place.id].state : 'uncertain' }))
}

/** The story so far: an ordinary minute, then the rush minute that ends with nine people waiting. */
function story() {
  const calm = simulateMinute(START_WAITING, CALM_ARRIVALS, 1)
  const rush = simulateMinute(calm.waiting, RUSH_ARRIVALS, 1)
  return { calm, rush }
}

/**
 * The lane decision after the rush, for a number of arrivals in the next minute: what one lane and what two lanes
 * leave, and the saving. Each arm carries its series, the people waiting at each second 0 to 60.
 */
function forecast(arrivals = DEFAULT_ARRIVALS) {
  const start = story().rush.waiting
  const arm = (lanes) => {
    const minute = runMinute(start, arrivals, lanes)
    const { steps, ...summary } = minute
    return { ...summary, state: floorState(summary.waiting), series: [start, ...steps.map((step) => step.waiting)] }
  }
  const one = arm(1)
  const two = arm(2)
  return { arrivals, start, one, two, saves: { passageSeconds: one.passageSeconds - two.passageSeconds, waiting: one.waiting - two.waiting } }
}

/**
 * The three minutes as one record: calm, rush, then the response minute with the chosen arrivals and lanes.
 * series is the people waiting at each second 0 to 180. people lists everyone who stands in the line: the second
 * they join (-1: already waiting at the start), the second they are called (Infinity: still waiting), the till
 * that calls them (0 or 1) and how many stood ahead of them when they joined.
 */
function track(arrivals = DEFAULT_ARRIVALS, responseLanes = 1) {
  const spec = [[CALM_ARRIVALS, 1], [RUSH_ARRIVALS, 1], [arrivals, responseLanes]]
  const minutes = []
  const series = [START_WAITING]
  const people = []
  const queue = []
  const join = (at) => { people.push({ id: people.length, joinS: at, calledS: Infinity, till: 0, ahead: queue.length }); queue.push(people.length - 1) }
  for (let i = 0; i < START_WAITING; i++) join(-1)
  let waiting = START_WAITING
  spec.forEach(([rate, lanes], m) => {
    const minute = runMinute(waiting, rate, lanes)
    minute.steps.forEach((step, i) => {
      const t = m * MINUTE_S + i + 1
      for (let j = 0; j < step.joined; j++) join(t)
      for (let j = 0; j < step.called; j++) {
        const person = people[queue.shift()]
        person.calledS = t
        person.till = j
      }
      series.push(step.waiting)
    })
    waiting = minute.waiting
    minutes.push(minute)
  })
  return { arrivals, responseLanes, minutes, series, people }
}

/** What the readings say at a whole second of a track: the count, its split across the places, and the totals so far. */
function readAt(record, t) {
  const end = record.minutes.length * MINUTE_S
  const second = clamp(Math.floor(t + 1e-6), 0, end)
  const chapter = second === 0 ? 0 : Math.min(record.minutes.length - 1, Math.floor((second - 1) / MINUTE_S))
  const k = second - chapter * MINUTE_S
  const step = k ? record.minutes[chapter].steps[k - 1] : null
  const before = record.minutes.slice(0, chapter)
  const waiting = record.series[second]
  return {
    second, chapter, waiting,
    lanes: record.minutes[chapter].lanes,
    state: floorState(waiting),
    places: places(waiting),
    passageSeconds: step ? step.passageSeconds : 0,
    entranceSeconds: step ? step.entranceSeconds : 0,
    blockedTotalS: before.reduce((sum, minute) => sum + minute.passageSeconds, 0) + (step ? step.passageSeconds : 0),
    served: before.reduce((sum, minute) => sum + minute.served, 0) + record.minutes[chapter].steps.slice(0, k).reduce((sum, s2) => sum + s2.called, 0),
  }
}

export const laneModel = Object.freeze({
  QUEUE_ZONE, PASSAGE_ZONE, START_WAITING, CALM_ARRIVALS, RUSH_ARRIVALS, DEFAULT_ARRIVALS, ARRIVAL_CHOICES: Object.freeze(ARRIVAL_CHOICES), CALL_EVERY_S, MINUTE_S,
  runMinute, simulateMinute, floorState, zoneReadings, places, story, forecast, track, readAt,
})
