/* Checkout analysis: every number comes from results.json at load time. See scripts/retail_analysis/README.md. */
import { createStage } from './stage.js'
import { clock, glyph, h, icon, mark, radios, ring, setGlyph } from './parts.js'

const $ = (id) => document.getElementById(id)
const app = $('app')
const stageEl = $('stage')
const state = { results: null, caseIndex: 0, cashier: true, space: true, pick: null }
const ui = { options: new Map(), tiles: [], tags: {}, chain: {}, scale: null, stage: null, demand: null, optionRadios: null }

const STATE_WORD = { clear: 'Clear', spilling: 'Spilling' }
const aisleState = (row) => (row.corridor_queue_people > 0 ? 'spilling' : 'clear')
const setState = (node, name) => { node.classList.remove('is-clear', 'is-spilling', 'is-blocked'); node.classList.add(`is-${name}`) }

function available(id) {
  return id === 'baseline' || (id === 'extra_counter' && state.cashier) || (id === 'redirect' && state.space)
}

/** The case on show, the recommended option under the assumed resources, and the option the stage is showing. */
function current() {
  const entry = state.results.cases[state.caseIndex]
  const bestId = entry.ranking.find(available)
  const viewId = entry.scenarios.some((row) => row.id === state.pick) ? state.pick : bestId
  const byId = (id) => entry.scenarios.find((row) => row.id === id)
  return { entry, bestId, best: byId(bestId), viewId, row: byId(viewId) }
}

/** The tiles under the stage: one result each, the option on show as the numeral and all three as bars. */
const TILES = [
  { key: 'mean', label: 'Mean wait', icon: 'wait', value: (row) => row.mean_wait_s, text: clock, unit: () => '', max: (row, scale) => scale.mean },
  { key: 'clear', label: 'Clear width', icon: 'width', value: (row) => row.corridor.clear_width_m, text: (v) => v.toFixed(2), unit: () => ' m', max: (row) => row.corridor.measurement_bounds_m[3], hatch: true },
  { key: 'speed', label: 'Walking speed', icon: 'speed', value: (row) => row.corridor.mean_speed_m_s, text: (v) => v.toFixed(2), unit: () => ' m/s', max: (row, scale) => scale.speed, ref: (results) => results.min_speed_share },
  { key: 'density', label: 'Density', icon: 'density', value: (row) => row.corridor.mean_density_p_m2, text: (v) => v.toFixed(2), unit: () => ' /m²', max: (row, scale) => scale.density },
  { key: 'served', label: (entry) => `Served in ${entry.assumptions.arrival_window_s / 60} min`, icon: 'served', value: (row) => row.served_within_surge, text: String, unit: (row) => ` /${row.arrivals}`, max: (row) => Math.max(1, row.arrivals) },
]

// ---- build once ----------------------------------------------------------------------------------------------------

function buildDemand(results) {
  const group = $('demand')
  results.cases.forEach((entry, index) => {
    const on = index === state.caseIndex
    group.append(h('button', { type: 'button', role: 'radio', 'aria-checked': String(on), tabindex: on ? '0' : '-1', 'data-case': index }, entry.label))
  })
  ui.demand = radios(group, (button) => {
    state.caseIndex = Number(button.dataset.case)
    state.pick = null
    update()
  })
}

function buildOptions(entry) {
  const list = $('options')
  list.replaceChildren()
  ui.options.clear()
  for (const row of entry.scenarios) {
    const parts = {
      badge: h('span', { class: 'an-opt__badge' }),
      verdict: h('span', { class: 'an-opt__verdict of-state' }),
      name: h('span', { class: 'an-opt__name' }, row.label),
      value: h('span', { class: 'an-opt__value of-pred' }),
      bar: h('span', { class: 'an-opt__bar' }),
      ref: h('span', { class: 'an-opt__ref' }),
      aisleGlyph: glyph('clear'),
      aisleWord: h('span', {}),
      aisle: h('span', { class: 'an-opt__aisle of-state' }),
    }
    parts.aisle.append(parts.aisleGlyph, parts.aisleWord)
    parts.button = h('button', { type: 'button', role: 'radio', class: 'an-opt', 'data-id': row.id, 'aria-checked': 'false', tabindex: '-1' },
      parts.badge, parts.verdict, h('span', { class: 'an-opt__icon' }, icon(row.id)), parts.name, parts.value,
      h('span', { class: 'an-opt__track' }, parts.bar, parts.ref), parts.aisle)
    link(parts.button, row.id)
    ui.options.set(row.id, parts)
    list.append(parts.button)
  }
  ui.optionRadios = radios(list, (button) => {
    state.pick = button.dataset.id
    update()
  })
}

function buildTiles(entry) {
  const list = $('tiles')
  list.replaceChildren()
  ui.tiles = TILES.map((spec) => {
    const label = h('span', {})
    const num = h('span', {})
    const unit = h('span', { class: 'of-tile__unit' })
    const rows = entry.scenarios.map((row) => {
      const bar = h('span', { class: 'an-mini__bar' })
      const node = h('span', { class: 'an-mini__row', 'data-id': row.id }, icon(row.id, 'sm'), h('span', { class: 'an-mini__track' }, bar))
      link(node, row.id)
      return { id: row.id, node, bar }
    })
    const ref = spec.ref ? h('span', { class: 'an-mini__ref' }) : null
    const mini = h('dd', { class: `an-mini${spec.hatch ? ' an-mini--hatch' : ''}`, 'aria-hidden': 'true' }, ...rows.map((r) => r.node), ref ? h('span', { class: 'an-mini__scale' }, ref) : null)
    list.append(h('div', { class: 'of-tile an-tile' },
      h('dt', { class: 'of-tile__label' }, icon(spec.icon, 'sm'), label, mark('simulated')),
      h('dd', { class: 'of-tile__num' }, num, unit), mini))
    return { spec, label, num, unit, rows, ref }
  })
}

function buildChain() {
  const cell = (key, iconName, label, kind) => {
    const num = h('span', { class: 'an-step__num of-num' })
    const node = h('li', { class: 'an-step' }, h('span', { class: 'an-step__icon' }, icon(iconName, 'sm')), num, h('span', { class: 'an-step__label' }, label, kind ? mark(kind) : null))
    ui.chain[key] = { node, num }
    return node
  }
  $('chain').replaceChildren(
    cell('seen', 'camera', 'per min', 'measured'), cell('peak', 'peak', 'peak'), cell('share', 'share', 'checkout'),
    cell('demand', 'demand', 'demand'), cell('arrivals', 'people', 'arrivals', 'simulated'))
}

function buildTags() {
  const queueRing = ring(40)
  const queue = { num: h('b', { class: 'of-num' }), cap: h('span', { class: 'an-tag__cap' }) }
  queue.node = h('div', { class: 'an-tag an-tag--ring of-card', 'data-tag': 'queue' }, queueRing.node,
    h('span', { class: 'an-tag__text' }, h('span', { class: 'an-tag__figure' }, queue.num, queue.cap), h('span', { class: 'of-label' }, 'Queue')))
  const aisle = { num: h('b', { class: 'of-num' }), glyph: glyph('clear'), word: h('span', {}), state: h('span', { class: 'of-state' }) }
  aisle.glyph.classList.add('an-tag__glyph')
  aisle.state.append(aisle.word)
  aisle.node = h('div', { class: 'an-tag of-card', 'data-tag': 'aisle' }, aisle.glyph,
    h('span', { class: 'an-tag__text' }, h('span', { class: 'an-tag__figure' }, aisle.num), aisle.state))
  const clear = { num: h('b', {}) }
  clear.node = h('div', { class: 'an-tag an-tag--dim of-card', 'data-tag': 'clear' }, clear.num, ' m')
  Object.assign(ui.tags, { queue, queueRing, aisle, clear })
  $('tags').replaceChildren(aisle.node, queue.node, clear.node)
}

function buildCamera(cam) {
  const worst = Math.max(cam.occupancy.left.mae, cam.occupancy.right.mae, 1e-9)
  const tile = (iconName, label, value, unit, share, tip) => h('div', { class: 'of-tile an-tile', title: tip },
    h('dt', { class: 'of-tile__label' }, icon(iconName, 'sm'), h('span', {}, label), mark('measured')),
    h('dd', { class: 'of-tile__num' }, value, unit),
    h('dd', { class: 'an-mini an-mini--one', 'aria-hidden': 'true' }, h('span', { class: 'an-mini__row is-on' }, h('span', { class: 'an-mini__track' }, h('span', { class: 'an-mini__bar', style: `width:${(100 * share).toFixed(1)}%` })))))
  const people = () => { const node = icon('people', 'sm'); node.setAttribute('class', 'of-ico of-ico--sm an-unit'); node.removeAttribute('aria-hidden'); node.setAttribute('role', 'img'); node.setAttribute('aria-label', 'people'); return node }
  const exact = (side, zone) => `${side}-zone count error, people per frame. ${zone.exact_frames} of ${cam.frames} frames exact.`
  $('cam-tiles').replaceChildren(
    tile('crossing', 'Matched', String(cam.matched_crossings), h('span', { class: 'of-tile__unit' }, ` /${cam.labelled_crossings}`), cam.matched_crossings / Math.max(1, cam.labelled_crossings), `Matched crossings: ${cam.matched_crossings} of ${cam.labelled_crossings}`),
    tile('zone', 'Left error', cam.occupancy.left.mae.toFixed(2), people(), cam.occupancy.left.mae / worst, exact('Left', cam.occupancy.left)),
    tile('zone', 'Right error', cam.occupancy.right.mae.toFixed(2), people(), cam.occupancy.right.mae / worst, exact('Right', cam.occupancy.right)))
  $('src-dataset').href = cam.source_url
  $('src-scope').href = cam.annotation_url
  $('caveat').setAttribute('aria-label', `Identity caveat: ${cam.identity_caveat}`)

  $('camera-sample').textContent = 'The shopping-centre clip contains ' + cam.frames +
    ' labelled frames over ' + cam.exposure_s.toFixed(2) + ' seconds. The tracker counted ' +
    cam.observed_entries + ' right-to-left and ' + cam.observed_exits + ' left-to-right crossings.'
  $('camera-limits').textContent = cam.identity_caveat +
    ' CAVIAR labels moving people. A count difference can include stationary bystanders.'
  $('camera-source').textContent = 'The clip is ' + cam.clip + '. Crossing matches use the same direction within ' +
    cam.match_tolerance_frames + ' frames.'
}

/** Pointing at an option anywhere marks it everywhere: its row, and its bar in every tile. */
function link(node, id) {
  const flag = (on) => { for (const other of app.querySelectorAll(`[data-id="${id}"]`)) other.classList.toggle('is-hover', on) }
  node.addEventListener('pointerenter', () => flag(true))
  node.addEventListener('pointerleave', () => flag(false))
}

// ---- draw the current case -----------------------------------------------------------------------------------------

function update() {
  const { results } = state
  const { entry, bestId, best, viewId, row } = current()
  const scale = ui.scale

  const met = best.target_ratio <= 1
  const verdictText = met ? 'Both targets met in this simulation.' : 'Targets unmet. This option comes closest with the assumed resources.'

  // Options: the wait each one gives against the target, and whether its queue stays out of the aisle.
  for (const item of entry.scenarios) {
    const parts = ui.options.get(item.id)
    const open = available(item.id)
    const recommended = item.id === bestId
    const viewing = item.id === viewId
    const where = aisleState(item)
    parts.button.classList.toggle('is-rec', recommended)
    parts.button.classList.toggle('is-off', !open)
    parts.button.setAttribute('aria-checked', String(viewing))
    parts.button.tabIndex = viewing ? 0 : -1
    parts.badge.textContent = recommended ? 'Recommended' : open ? '' : item.id === 'extra_counter' ? 'Cashier unavailable' : 'Space unavailable'
    // The verdict rides on the recommended row: whether it meets both targets, or only comes closest.
    parts.verdict.hidden = !recommended
    if (recommended) {
      setState(parts.verdict, met ? 'clear' : 'blocked')
      parts.verdict.replaceChildren(glyph(met ? 'clear' : 'blocked'), met ? 'Targets met' : 'Targets unmet')
      parts.verdict.title = verdictText
    }
    parts.value.textContent = clock(item.p95_wait_s)
    parts.bar.style.width = `${Math.max(1.5, 100 * Math.min(1, item.p95_wait_s / scale.wait)).toFixed(2)}%`
    parts.ref.style.left = `${(100 * results.wait_target_s / scale.wait).toFixed(2)}%`
    setState(parts.aisle, where)
    setGlyph(parts.aisleGlyph, where)
    parts.aisleWord.textContent = where === 'clear' ? STATE_WORD.clear : `${STATE_WORD.spilling} ${item.corridor_queue_people.toFixed(1)}`
    parts.button.setAttribute('aria-label', `${item.label}${recommended ? `, recommended. ${verdictText}` : ''}${open ? '' : ', unavailable'}. 95th percentile wait ${clock(item.p95_wait_s)}. Aisle ${where}${where === 'clear' ? '' : `, ${item.corridor_queue_people.toFixed(1)} people`}. ${item.requirement}`)
  }

  $('axis').replaceChildren(h('i', { class: 'an-target__tick', 'aria-hidden': 'true' }), `${clock(results.wait_target_s)} target`)

  // Tiles: the option on show as the numeral, the three options as bars.
  $('res-h').replaceChildren(h('span', { class: 'an-viewing__icon' }, icon(row.id, 'sm')), row.label)
  for (const tile of ui.tiles) {
    const { spec } = tile
    tile.label.textContent = typeof spec.label === 'function' ? spec.label(entry) : spec.label
    tile.num.textContent = spec.text(spec.value(row))
    tile.unit.textContent = spec.unit(row)
    for (const bar of tile.rows) {
      const item = entry.scenarios.find((r) => r.id === bar.id)
      const share = spec.value(item) / spec.max(item, scale)
      bar.bar.style.width = `${(100 * Math.min(1, Math.max(0, share))).toFixed(2)}%`
      bar.node.classList.toggle('is-on', item.id === viewId)
      bar.node.dataset.tip = `${item.label}: ${spec.text(spec.value(item))}${spec.unit(item)}`
    }
    if (tile.ref) tile.ref.style.left = `${(100 * spec.ref(results)).toFixed(2)}%`
  }

  // Where the arrivals come from: one camera count, then three assumptions.
  const as = entry.assumptions
  const chain = (key, text, tip) => { const cell = ui.chain[key]; cell.num.textContent = text; cell.node.dataset.tip = tip; cell.node.setAttribute('aria-label', tip) }
  chain('seen', as.observed_passages_per_min.toFixed(1), `Camera: ${as.observed_directional_crossings} crossing in ${as.clip_exposure_s} s`)
  chain('peak', `×${as.peak_factor}`, `Hypothetical peak: ×${as.peak_factor}`)
  chain('share', `${Math.round(100 * as.checkout_share)}%`, `Checkout share: ${Math.round(100 * as.checkout_share)}%`)
  chain('demand', `×${as.demand_multiplier}`, `Demand: ×${as.demand_multiplier}`)
  chain('arrivals', String(as.arrivals), `${as.checkout_arrivals_per_min.toFixed(2)} arrivals per minute for ${as.arrival_window_s / 60} minutes`)

  // Call-outs in the scene.
  const where = aisleState(row)
  const { queue, queueRing, aisle, clear } = ui.tags
  queue.num.textContent = row.mean_queue_people.toFixed(1)
  queue.cap.textContent = `/${row.off_aisle_waiting_places}`
  setState(queue.node, where)
  queueRing.set(row.mean_queue_people, row.off_aisle_waiting_places)
  queue.node.setAttribute('aria-label', `Mean queue ${row.mean_queue_people.toFixed(1)} people, ${row.off_aisle_waiting_places} waiting places off the aisle`)
  aisle.num.textContent = row.corridor_queue_people > 0 ? row.corridor_queue_people.toFixed(1) : '0'
  aisle.word.textContent = STATE_WORD[where]
  setState(aisle.node, where)
  setGlyph(aisle.glyph, where)
  aisle.node.setAttribute('aria-label', `Mean aisle overflow ${row.corridor_queue_people.toFixed(2)} people: ${STATE_WORD[where]}`)
  clear.num.textContent = row.corridor.clear_width_m.toFixed(2)
  clear.node.setAttribute('aria-label', `Clear width ${row.corridor.clear_width_m.toFixed(2)} m of ${row.corridor.measurement_bounds_m[3]} m`)

  const bounds = row.corridor.measurement_bounds_m
  $('scene').setAttribute('aria-label', `Checkout scene: ${row.label}. ${row.counters} counters open, mean queue ${row.mean_queue_people.toFixed(1)}, clear width ${row.corridor.clear_width_m.toFixed(2)} m. Arrow keys rotate, Home resets.`)
  if (ui.stage) {
    ui.stage.setModel({
      counters: row.counters, cashier: state.cashier, places: row.off_aisle_waiting_places, space: state.space,
      queue: row.mean_queue_people, spill: row.corridor_queue_people, depth: bounds[1], foot: { x0: bounds[0], x1: bounds[2] },
      speed: row.corridor.mean_speed_m_s,
    })
  }
  fillSheets(entry, bestId)
}

function fillSheets(entry, bestId) {
  const { results } = state
  const threshold = results.reference_speed_m_s * results.min_speed_share
  $('targets').textContent = 'Target a 95th percentile wait of ' + results.wait_target_s +
    ' seconds or less and mean walking speed of at least ' + (100 * results.min_speed_share).toFixed(0) +
    '% of the unobstructed reference (' + threshold.toFixed(3) + ' m/s minimum).'
  $('queue-method').textContent = entry.assumptions.method
  $('queue-scope').textContent = `${entry.assumptions.scope} ${entry.assumptions.measurement}`
  $('needs').replaceChildren(...entry.scenarios.flatMap((row) => [h('dt', {}, row.label), h('dd', {}, row.requirement)]))

  $('table-h').textContent = `Intervention comparison, ${entry.label.toLowerCase()}`
  $('scenario-rows').replaceChildren(...entry.scenarios.map((row) => {
    const note = !available(row.id) ? (row.id === 'extra_counter' ? 'Cashier unavailable' : 'Space unavailable') : row.id === bestId ? 'Recommended' : ''
    const cells = [row.p95_wait_s.toFixed(1), row.mean_wait_s.toFixed(1), row.corridor_queue_people.toFixed(2), row.corridor.clear_width_m.toFixed(2),
      row.corridor.mean_speed_m_s.toFixed(2), row.corridor.mean_density_p_m2.toFixed(2), `${row.served_within_surge} of ${row.arrivals}`]
    return h('tr', { class: row.id === bestId ? 'is-rec' : null },
      h('th', { scope: 'row' }, row.label, note ? h('small', {}, note) : null), ...cells.map((text) => h('td', {}, text)))
  }))
}

// ---- layout --------------------------------------------------------------------------------------------------------

/** Tells the stage where it may draw: the whole area above the bottom cards, and the gap between the side cards. */
function layout() {
  if (!ui.stage) return
  const box = stageEl.getBoundingClientRect()
  const desk = getComputedStyle(app).getPropertyValue('--an-mode').trim() === 'desk'
  let full = { x: 0, y: 0, w: box.width, h: box.height }
  let hole = full
  let blocks = []
  if (desk && !$('bottom').hidden) {
    const left = $('inputs').getBoundingClientRect(), right = $('options-card').getBoundingClientRect(), bottom = $('bottom').getBoundingClientRect()
    const pad = left.left - box.left
    full = { x: pad, y: 0, w: box.width - 2 * pad, h: bottom.top - box.top - 8 }
    hole = { x: left.right - box.left + 10, y: 0, w: right.left - left.right - 20, h: full.h }
    blocks = [left, right].map((r) => ({ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }))
  }
  stageEl.style.setProperty('--hole-x', `${hole.x + hole.w / 2}px`)
  stageEl.style.setProperty('--full-b', `${box.height - full.h}px`)
  ui.stage.setFrame({ mode: desk ? 'desk' : 'flow', full, hole, blocks })
}

function placeTags(list) {
  for (const { id, x, y } of list) ui.tags[id].node.style.transform = `translate(calc(${x}px - 50%), calc(${y}px - 50%))`
}

// ---- start ---------------------------------------------------------------------------------------------------------

function fail() {
  app.dataset.state = 'error'
  const status = $('load-status')
  status.setAttribute('role', 'alert')
  status.replaceChildren(
    h('span', { class: 'an-status__icon' }, icon('alert', 'lg')),
    h('span', { id: 'load-text' }, 'Could not load the recorded comparison. Open Results JSON to check the data, then reload this page.'),
    h('span', { class: 'an-status__actions' },
      h('button', { type: 'button', class: 'of-btn of-btn--primary', id: 'reload' }, 'Reload'),
      h('a', { class: 'of-btn of-btn--secondary', href: './results.json' }, 'Results JSON')))
  $('reload').addEventListener('click', () => window.location.reload())
}

async function load() {
  const response = await fetch('./results.json')
  if (!response.ok) throw new Error('Missing results')
  const results = await response.json()
  if (!Array.isArray(results.cases) || !results.cases.length || !results.camera) throw new Error('Unexpected results')
  state.results = results
  state.caseIndex = Math.max(0, results.cases.findIndex((entry) => entry.demand_multiplier === 1))

  const rows = results.cases.flatMap((entry) => entry.scenarios)
  ui.scale = {
    wait: Math.ceil(Math.max(results.wait_target_s, ...rows.map((row) => row.p95_wait_s)) / 60) * 60,
    mean: Math.max(1, ...rows.map((row) => row.mean_wait_s)) * 1.1,
    speed: results.reference_speed_m_s,
    density: Math.max(1e-6, ...rows.map((row) => row.corridor.mean_density_p_m2)) * 1.1,
  }

  buildDemand(results)
  buildOptions(results.cases[state.caseIndex])
  buildTiles(results.cases[state.caseIndex])
  buildChain()
  buildTags()
  buildCamera(results.camera)

  for (const key of ['cashier', 'space']) {
    $(key).addEventListener('click', () => {
      state[key] = !state[key]
      state.pick = null
      $(key).setAttribute('aria-checked', String(state[key]))
      update()
    })
  }
  radios($('view').querySelector('[role="radiogroup"]'), (button) => ui.stage && ui.stage.setView(button.dataset.view))
  $('replay').addEventListener('click', () => ui.stage && ui.stage.replay())

  for (const id of ['inputs', 'options-card', 'bottom', 'view']) $(id).hidden = false
  $('load-status').hidden = true
  app.dataset.state = 'ready'

  ui.stage = createStage({ canvas: $('scene'), onTags: placeTags })
  if (!ui.stage) app.dataset.scene = 'none'
  layout()
  update()
  new ResizeObserver(layout).observe(app)
  for (const id of ['inputs', 'options-card', 'bottom']) new ResizeObserver(layout).observe($(id))
}

load().catch(fail)
