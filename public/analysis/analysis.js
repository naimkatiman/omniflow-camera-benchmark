const el = (id) => document.getElementById(id)
const demand = el('demand')
const cashier = el('cashier')
const space = el('space')

function available(id) {
  return id === 'baseline' || (id === 'extra_counter' && cashier.checked) || (id === 'redirect' && space.checked)
}

function drawCase(results) {
  const current = results.cases[Number(demand.value)]
  const bestId = current.ranking.find(available)
  const best = current.scenarios.find((row) => row.id === bestId)
  el('recommendation').textContent = best.label
  el('outcome').textContent = best.target_ratio > 1
    ? 'Targets unmet. This option comes closest with the assumed resources.'
    : 'Both targets met in this simulation.'
  el('condition').textContent = best.requirement
  el('queue-method').textContent = current.assumptions.method
  const fragment = document.createDocumentFragment()
  for (const row of current.scenarios) {
    const tr = document.createElement('tr')
    const title = document.createElement('th')
    title.scope = 'row'
    title.textContent = row.label
    const status = document.createElement('small')
    if (!available(row.id)) {
      status.textContent = row.id === 'extra_counter' ? 'Cashier unavailable' : 'Space unavailable'
    } else if (row.id === bestId) {
      tr.className = 'selected'
      status.textContent = 'Recommended'
    }
    title.append(status)
    tr.append(title)
    const values = [row.p95_wait_s.toFixed(1), row.corridor_queue_people.toFixed(2), row.corridor.clear_width_m.toFixed(2),
      row.corridor.mean_speed_m_s.toFixed(2), row.corridor.mean_density_p_m2.toFixed(2)]
    for (const value of values) {
      const cell = document.createElement('td')
      cell.textContent = value
      tr.append(cell)
    }
    fragment.append(tr)
  }
  el('scenario-rows').replaceChildren(fragment)
}

async function load() {
  const response = await fetch('./results.json')
  if (!response.ok) throw new Error('Missing results')
  const results = await response.json()
  results.cases.forEach((entry, index) => {
    const option = new Option(entry.label, String(index))
    demand.add(option)
    if (entry.demand_multiplier === 1) demand.value = option.value
  })
  const threshold = results.reference_speed_m_s * results.min_speed_share
  el('targets').textContent = 'Target a 95th percentile wait of ' + results.wait_target_s +
    ' seconds or less and mean walking speed of at least ' + (100 * results.min_speed_share).toFixed(0) +
    '% of the unobstructed reference (' + threshold.toFixed(3) + ' m/s minimum).'
  const cam = results.camera
  el('camera-sample').textContent = 'The shopping-centre clip contains ' + cam.frames +
    ' labelled frames over ' + cam.exposure_s.toFixed(2) + ' seconds. The tracker counted ' +
    cam.observed_entries + ' right-to-left and ' + cam.observed_exits + ' left-to-right crossings.'
  el('matched').textContent = cam.matched_crossings + ' of ' + cam.labelled_crossings
  el('left-mae').textContent = cam.occupancy.left.mae.toFixed(2) + ' people'
  el('right-mae').textContent = cam.occupancy.right.mae.toFixed(2) + ' people'
  el('camera-limits').textContent = cam.identity_caveat +
    ' CAVIAR labels moving people. A count difference can include stationary bystanders.'
  el('camera-source').textContent = 'The clip is ' + cam.clip + '. Crossing matches use the same direction within ' +
    cam.match_tolerance_frames + ' frames.'
  drawCase(results)
  for (const control of [demand, cashier, space]) control.addEventListener('change', () => drawCase(results))
  el('load-status').hidden = true
  el('report').hidden = false
}

load().catch(() => {
  el('load-status').textContent = 'Could not load the recorded comparison. Open Results JSON to check the data, then reload this page.'
})
